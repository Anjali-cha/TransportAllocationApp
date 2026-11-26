
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import sqlite3

app = FastAPI(title="TransitFlow API")

# ---------------- CORS CONFIGURATION ----------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------- DATABASE ----------------

DATABASE = "transport.db"

def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS routes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source TEXT NOT NULL,
            destination TEXT NOT NULL,
            distance REAL NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS vehicles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            number TEXT UNIQUE NOT NULL,
            capacity INTEGER NOT NULL
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS passengers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            route_id INTEGER NOT NULL,
            travel_date TEXT NOT NULL,
            departure_time TEXT NOT NULL,
            vehicle_id INTEGER,
            FOREIGN KEY (route_id) REFERENCES routes(id),
            FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
        )
    """)

    conn.commit()
    conn.close()

init_db()

# ---------------- INPUT MODELS ----------------

class VehicleInput(BaseModel):
    name: str
    number: str
    capacity: int

class RouteInput(BaseModel):
    source: str
    destination: str
    distance: float

class PassengerInput(BaseModel):
    name: str
    route_id: int
    travel_date: str
    departure_time: str

class AllocationInput(BaseModel):
    route_id: int
    travel_date: str
    departure_time: str

# ---------------- HOME ----------------

@app.get("/")
def home():
    return {"message": "TransitFlow API is running"}

# ---------------- DASHBOARD ----------------

@app.get("/dashboard")
def dashboard():
    conn = get_db()
    cursor = conn.cursor()

    vehicles = cursor.execute(
        "SELECT COUNT(*) FROM vehicles"
    ).fetchone()[0]

    routes = cursor.execute(
        "SELECT COUNT(*) FROM routes"
    ).fetchone()[0]

    passengers = cursor.execute(
        "SELECT COUNT(*) FROM passengers"
    ).fetchone()[0]

    allocated = cursor.execute(
        "SELECT COUNT(*) FROM passengers WHERE vehicle_id IS NOT NULL"
    ).fetchone()[0]

    pending = passengers - allocated

    conn.close()

    return {
        "vehicles": vehicles,
        "routes": routes,
        "passengers": passengers,
        "allocated": allocated,
        "pending": pending
    }

# ---------------- VEHICLES ----------------

@app.get("/vehicles")
def get_vehicles():
    conn = get_db()

    vehicles = conn.execute(
        "SELECT * FROM vehicles ORDER BY id DESC"
    ).fetchall()

    conn.close()

    return [dict(v) for v in vehicles]

@app.post("/vehicles")
def add_vehicle(vehicle: VehicleInput):
    if vehicle.capacity <= 0:
        raise HTTPException(
            status_code=400,
            detail="Vehicle capacity must be greater than zero"
        )

    conn = get_db()

    try:
        cursor = conn.execute(
            """
            INSERT INTO vehicles (name, number, capacity)
            VALUES (?, ?, ?)
            """,
            (vehicle.name, vehicle.number, vehicle.capacity)
        )

        conn.commit()

        return {
            "message": "Vehicle added successfully",
            "id": cursor.lastrowid
        }

    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=400,
            detail="Vehicle number already exists"
        )

    finally:
        conn.close()

# ---------------- ROUTES ----------------

@app.get("/routes")
def get_routes():
    conn = get_db()

    routes = conn.execute(
        "SELECT * FROM routes ORDER BY id DESC"
    ).fetchall()

    conn.close()

    return [dict(r) for r in routes]

@app.post("/routes")
def add_route(route: RouteInput):
    if route.distance <= 0:
        raise HTTPException(
            status_code=400,
            detail="Distance must be greater than zero"
        )

    conn = get_db()

    cursor = conn.execute(
        """
        INSERT INTO routes (source, destination, distance)
        VALUES (?, ?, ?)
        """,
        (route.source, route.destination, route.distance)
    )

    conn.commit()
    route_id = cursor.lastrowid
    conn.close()

    return {
        "message": "Route added successfully",
        "id": route_id
    }

# ---------------- PASSENGERS ----------------

@app.get("/passengers")
def get_passengers():
    conn = get_db()

    passengers = conn.execute("""
        SELECT
            p.*,
            r.source,
            r.destination,
            v.name AS vehicle_name,
            v.number AS vehicle_number
        FROM passengers p
        JOIN routes r ON p.route_id = r.id
        LEFT JOIN vehicles v ON p.vehicle_id = v.id
        ORDER BY p.id DESC
    """).fetchall()

    conn.close()

    return [dict(p) for p in passengers]

@app.post("/passengers")
def add_passenger(passenger: PassengerInput):
    conn = get_db()

    route = conn.execute(
        "SELECT id FROM routes WHERE id = ?",
        (passenger.route_id,)
    ).fetchone()

    if not route:
        conn.close()
        raise HTTPException(
            status_code=404,
            detail="Route not found"
        )

    cursor = conn.execute(
        """
        INSERT INTO passengers
        (name, route_id, travel_date, departure_time)
        VALUES (?, ?, ?, ?)
        """,
        (
            passenger.name,
            passenger.route_id,
            passenger.travel_date,
            passenger.departure_time
        )
    )

    conn.commit()
    passenger_id = cursor.lastrowid
    conn.close()

    return {
        "message": "Passenger added successfully",
        "id": passenger_id
    }

# ---------------- AUTOMATIC ALLOCATION ----------------

@app.post("/allocate")
def allocate_passengers(data: AllocationInput):
    conn = get_db()

    cursor = conn.cursor()

    passengers = cursor.execute(
        """
        SELECT id, name
        FROM passengers
        WHERE route_id = ?
        AND travel_date = ?
        AND departure_time = ?
        AND vehicle_id IS NULL
        ORDER BY id
        """,
        (
            data.route_id,
            data.travel_date,
            data.departure_time
        )
    ).fetchall()

    vehicles = cursor.execute(
        """
        SELECT * FROM vehicles
        ORDER BY capacity DESC
        """
    ).fetchall()

    assignments = []
    remaining = len(passengers)

    for vehicle in vehicles:
        if remaining == 0:
            break

        occupied = cursor.execute(
            """
            SELECT COUNT(*)
            FROM passengers
            WHERE vehicle_id = ?
            AND route_id = ?
            AND travel_date = ?
            AND departure_time = ?
            """,
            (
                vehicle["id"],
                data.route_id,
                data.travel_date,
                data.departure_time
            )
        ).fetchone()[0]

        available = vehicle["capacity"] - occupied

        if available <= 0:
            continue

        selected = passengers[:available]

        for passenger in selected:
            cursor.execute(
                """
                UPDATE passengers
                SET vehicle_id = ?
                WHERE id = ?
                """,
                (vehicle["id"], passenger["id"])
            )

            assignments.append({
                "passenger_id": passenger["id"],
                "passenger_name": passenger["name"],
                "vehicle_name": vehicle["name"],
                "vehicle_number": vehicle["number"]
            })

        passengers = passengers[len(selected):]
        remaining = len(passengers)

    conn.commit()
    conn.close()

    return {
        "message": "Allocation completed",
        "allocated": len(assignments),
        "unallocated": remaining,
        "assignments": assignments
    }

# ---------------- ALLOCATION RECORDS ----------------

@app.get("/allocations")
def get_allocations():
    conn = get_db()

    allocations = conn.execute("""
        SELECT
            p.id AS passenger_id,
            p.name AS passenger_name,
            p.travel_date,
            p.departure_time,
            r.source,
            r.destination,
            v.name AS vehicle_name,
            v.number AS vehicle_number
        FROM passengers p
        JOIN routes r ON p.route_id = r.id
        LEFT JOIN vehicles v ON p.vehicle_id = v.id
        WHERE p.vehicle_id IS NOT NULL
        ORDER BY p.id DESC
    """).fetchall()

    conn.close()

    return [dict(a) for a in allocations]