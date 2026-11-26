
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Bus, MapPin, Users, Settings,
  Plus, RefreshCw, Zap, ArrowRight, CheckCircle,
  Clock, Navigation
} from "lucide-react";
import API from "./api";
import "./App.css";

function App() {
  const [page, setPage] = useState("Overview");
  const [stats, setStats] = useState({});
  const [vehicles, setVehicles] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [passengers, setPassengers] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [vehicleForm, setVehicleForm] = useState({
    name: "", number: "", capacity: ""
  });

  const [routeForm, setRouteForm] = useState({
    source: "", destination: "", distance: ""
  });

  const [passengerForm, setPassengerForm] = useState({
    name: "", route_id: "", travel_date: "", departure_time: ""
  });

  const [allocationForm, setAllocationForm] = useState({
    route_id: "", travel_date: "", departure_time: ""
  });

  async function loadData() {
    try {
      setLoading(true);
      const [s, v, r, p, a] = await Promise.all([
        API.get("/dashboard"),
        API.get("/vehicles"),
        API.get("/routes"),
        API.get("/passengers"),
        API.get("/allocations")
      ]);

      setStats(s.data);
      setVehicles(v.data);
      setRoutes(r.data);
      setPassengers(p.data);
      setAllocations(a.data);
    } catch (error) {
      setMessage("Could not connect to backend. Check if FastAPI is running.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function submitForm(endpoint, data, reset) {
    try {
      await API.post(endpoint, data);
      setMessage("Successfully saved!");
      reset();
      await loadData();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Something went wrong");
    }
  }

  async function allocatePassengers(e) {
    e.preventDefault();

    try {
      const response = await API.post("/allocate", {
        ...allocationForm,
        route_id: Number(allocationForm.route_id)
      });

      const result = response.data;
      setMessage(
        `${result.allocated} passengers allocated. ${result.unallocated} still pending.`
      );

      await loadData();
    } catch (error) {
      setMessage(error.response?.data?.detail || "Allocation failed");
    }
  }

  const menu = [
    { name: "Overview", icon: LayoutDashboard },
    { name: "Vehicles", icon: Bus },
    { name: "Routes", icon: MapPin },
    { name: "Passengers", icon: Users },
    { name: "Allocations", icon: Navigation }
  ];

  const cards = [
    { title: "Total Vehicles", value: stats.vehicles || 0, icon: Bus },
    { title: "Total Routes", value: stats.routes || 0, icon: MapPin },
    { title: "Passengers", value: stats.passengers || 0, icon: Users },
    { title: "Allocated", value: stats.allocated || 0, icon: CheckCircle }
  ];

  function Table({ headers, children }) {
    return (
      <div className="table-wrap">
        <table>
          <thead>
            <tr>{headers.map(h => <th key={h}>{h}</th>)}</tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Bus size={23}/></div>
          <div>
            <h2>TransitFlow</h2>
            <span>SMART TRANSPORT</span>
          </div>
        </div>

        <p className="nav-label">WORKSPACE</p>

        <nav>
          {menu.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                className={page === item.name ? "nav-item active" : "nav-item"}
                onClick={() => setPage(item.name)}
              >
                <Icon size={19}/>
                {item.name}
                {page === item.name && <span className="active-dot"/>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <Settings size={17}/>
          <span>Transport Management</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <p className="eyebrow">TRANSPORT MANAGEMENT SYSTEM</p>
            <h1>{page}</h1>
          </div>

          <button className="refresh-btn" onClick={loadData}>
            <RefreshCw size={16}/> Refresh
          </button>
        </header>

        {message && (
          <div className="notice">
            {message}
            <button onClick={() => setMessage("")}>×</button>
          </div>
        )}

        {loading && <p className="loading">Updating data...</p>}

        {page === "Overview" && (
          <>
            <section className="welcome">
              <div>
                <span className="welcome-tag">✦ SMART ALLOCATION SYSTEM</span>
                <h2>Manage your transport, smarter.</h2>
                <p>Monitor vehicles, organize routes and automate passenger allocation.</p>
                <button onClick={() => setPage("Passengers")}>
                  Manage passengers <ArrowRight size={16}/>
                </button>
              </div>
              <div className="welcome-icon"><Bus size={92}/></div>
            </section>

            <section className="stats-grid">
              {cards.map(card => {
                const Icon = card.icon;
                return (
                  <div className="stat-card" key={card.title}>
                    <div className="stat-top">
                      <span>{card.title}</span>
                      <Icon size={21}/>
                    </div>
                    <h2>{card.value}</h2>
                    <span className="stat-note">Live system data</span>
                  </div>
                );
              })}
            </section>

            <section className="content-grid">
              <div className="panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent vehicles</h3>
                    <p>Your registered transport fleet</p>
                  </div>
                  <button className="text-btn" onClick={() => setPage("Vehicles")}>View all →</button>
                </div>
                {vehicles.length === 0 ? (
                  <p className="empty">No vehicles added yet.</p>
                ) : vehicles.slice(0, 5).map(v => (
                  <div className="vehicle-row" key={v.id}>
                    <div className="vehicle-symbol"><Bus size={20}/></div>
                    <div className="grow">
                      <b>{v.name}</b>
                      <small>{v.number}</small>
                    </div>
                    <span className="capacity">{v.capacity} seats</span>
                  </div>
                ))}
              </div>

              <div className="panel allocation-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Allocation status</h3>
                    <p>Passenger assignment overview</p>
                  </div>
                  <Zap size={22} className="zap"/>
                </div>
                <div className="progress-number">
                  <h2>{stats.allocated || 0}</h2>
                  <span>of {stats.passengers || 0} passengers</span>
                </div>
                <div className="progress-track">
                  <div style={{
                    width: `${stats.passengers ? stats.allocated / stats.passengers * 100 : 0}%`
                  }}/>
                </div>
                <div className="progress-labels">
                  <span>Allocated</span>
                  <b>{stats.passengers ? Math.round(stats.allocated / stats.passengers * 100) : 0}%</b>
                </div>
                <div className="pending">
                  <Clock size={17}/> {stats.pending || 0} passengers pending
                </div>
                <button className="primary-btn full" onClick={() => setPage("Passengers")}>
                  Start allocation <ArrowRight size={16}/>
                </button>
              </div>
            </section>
          </>
        )}

        {page === "Vehicles" && (
          <section className="panel">
            <div className="panel-heading">
              <div><h3>Vehicle management</h3><p>Add and manage your fleet</p></div>
              <span className="count">{vehicles.length} vehicles</span>
            </div>

            <form className="form-grid" onSubmit={e => {
              e.preventDefault();
              submitForm("/vehicles", {
                ...vehicleForm,
                capacity: Number(vehicleForm.capacity)
              }, () => setVehicleForm({name:"",number:"",capacity:""}));
            }}>
              <input placeholder="Vehicle name (e.g. City Bus)" required
                value={vehicleForm.name}
                onChange={e => setVehicleForm({...vehicleForm,name:e.target.value})}/>
              <input placeholder="Vehicle number" required
                value={vehicleForm.number}
                onChange={e => setVehicleForm({...vehicleForm,number:e.target.value})}/>
              <input type="number" min="1" placeholder="Seat capacity" required
                value={vehicleForm.capacity}
                onChange={e => setVehicleForm({...vehicleForm,capacity:e.target.value})}/>
              <button className="primary-btn"><Plus size={17}/> Add vehicle</button>
            </form>

            <Table headers={["Vehicle","Registration number","Capacity","Status"]}>
              {vehicles.map(v => (
                <tr key={v.id}>
                  <td><b>{v.name}</b></td>
                  <td>{v.number}</td>
                  <td>{v.capacity} seats</td>
                  <td><span className="status">Available</span></td>
                </tr>
              ))}
            </Table>
          </section>
        )}

        {page === "Routes" && (
          <section className="panel">
            <div className="panel-heading">
              <div><h3>Route management</h3><p>Create and manage transport routes</p></div>
              <span className="count">{routes.length} routes</span>
            </div>

            <form className="form-grid" onSubmit={e => {
              e.preventDefault();
              submitForm("/routes", {
                ...routeForm,
                distance: Number(routeForm.distance)
              }, () => setRouteForm({source:"",destination:"",distance:""}));
            }}>
              <input placeholder="Source location" required
                value={routeForm.source}
                onChange={e => setRouteForm({...routeForm,source:e.target.value})}/>
              <input placeholder="Destination" required
                value={routeForm.destination}
                onChange={e => setRouteForm({...routeForm,destination:e.target.value})}/>
              <input type="number" min="0.1" step="0.1" placeholder="Distance (km)" required
                value={routeForm.distance}
                onChange={e => setRouteForm({...routeForm,distance:e.target.value})}/>
              <button className="primary-btn"><Plus size={17}/> Add route</button>
            </form>

            <Table headers={["Route ID","Source","Destination","Distance"]}>
              {routes.map(r => (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{r.source}</td>
                  <td>{r.destination}</td>
                  <td>{r.distance} km</td>
                </tr>
              ))}
            </Table>
          </section>
        )}

        {page === "Passengers" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div><h3>Register passenger</h3><p>Add passenger and travel details</p></div>
                <Users size={22}/>
              </div>

              <form className="form-grid" onSubmit={e => {
                e.preventDefault();
                submitForm("/passengers", {
                  ...passengerForm,
                  route_id: Number(passengerForm.route_id)
                }, () => setPassengerForm({
                  name:"",route_id:"",travel_date:"",departure_time:""
                }));
              }}>
                <input placeholder="Passenger name" required
                  value={passengerForm.name}
                  onChange={e => setPassengerForm({...passengerForm,name:e.target.value})}/>
                <select required value={passengerForm.route_id}
                  onChange={e => setPassengerForm({...passengerForm,route_id:e.target.value})}>
                  <option value="">Select route</option>
                  {routes.map(r => <option key={r.id} value={r.id}>
                    {r.source} → {r.destination}
                  </option>)}
                </select>
                <input type="date" required value={passengerForm.travel_date}
                  onChange={e => setPassengerForm({...passengerForm,travel_date:e.target.value})}/>
                <input type="time" required value={passengerForm.departure_time}
                  onChange={e => setPassengerForm({...passengerForm,departure_time:e.target.value})}/>
                <button className="primary-btn"><Plus size={17}/> Add passenger</button>
              </form>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div><h3>Passenger allocation</h3><p>Automatically assign available seats</p></div>
                <Zap className="zap"/>
              </div>

              <form className="form-grid" onSubmit={allocatePassengers}>
                <select required value={allocationForm.route_id}
                  onChange={e => setAllocationForm({...allocationForm,route_id:e.target.value})}>
                  <option value="">Select route</option>
                  {routes.map(r => <option key={r.id} value={r.id}>
                    {r.source} → {r.destination}
                  </option>)}
                </select>
                <input type="date" required value={allocationForm.travel_date}
                  onChange={e => setAllocationForm({...allocationForm,travel_date:e.target.value})}/>
                <input type="time" required value={allocationForm.departure_time}
                  onChange={e => setAllocationForm({...allocationForm,departure_time:e.target.value})}/>
                <button className="primary-btn"><Zap size={17}/> Auto allocate</button>
              </form>
              <p className="helper">The system assigns passengers to vehicles with available seats, prioritizing larger vehicles.</p>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div><h3>Registered passengers</h3><p>All passenger records</p></div>
                <span className="count">{passengers.length} passengers</span>
              </div>
              <Table headers={["Passenger","Route","Travel date","Departure","Vehicle","Status"]}>
                {passengers.map(p => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.source} → {p.destination}</td>
                    <td>{p.travel_date}</td>
                    <td>{p.departure_time}</td>
                    <td>{p.vehicle_name || "—"}</td>
                    <td><span className={p.vehicle_id ? "status" : "pending-status"}>
                      {p.vehicle_id ? "Allocated" : "Pending"}
                    </span></td>
                  </tr>
                ))}
              </Table>
            </section>
          </>
        )}

        {page === "Allocations" && (
          <section className="panel">
            <div className="panel-heading">
              <div><h3>Allocation records</h3><p>Successfully assigned passengers</p></div>
              <span className="count">{allocations.length} allocations</span>
            </div>
            <Table headers={["Passenger","Route","Vehicle","Registration","Date","Departure"]}>
              {allocations.map(a => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td>{a.source} → {a.destination}</td>
                  <td>{a.vehicle_name}</td>
                  <td>{a.vehicle_number}</td>
                  <td>{a.travel_date}</td>
                  <td>{a.departure_time}</td>
                </tr>
              ))}
            </Table>
            {allocations.length === 0 && <p className="empty">No allocations yet. Start from Passengers.</p>}
          </section>
        )}

        <footer>TransitFlow © 2026 · Smart Transport Allocation System</footer>
      </main>
    </div>
  );
}

export default App;
