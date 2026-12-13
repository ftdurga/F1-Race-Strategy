import { BrowserRouter, NavLink, Route, Routes } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import RaceAnalysis from "./pages/RaceAnalysis";
import TyreAnalysis from "./pages/TyreAnalysis";
import DriverAnalysis from "./pages/DriverAnalysis";
import MLInsights from "./pages/MLInsights";
import "./App.css";

const ICONS: Record<string, string> = {
  flag: "M5 3v18M5 4h11l-2 4 2 4H5",
  pulse: "M3 12h4l2-6 4 12 2-6h6",
  tyre: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z",
  helmet: "M4 15a8 8 0 0 1 16-2v4H9l-5-2Zm8-2h8",
  chip: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
};

const links: [string, string, string, string][] = [
  ["/", "Race Weekend", "flag", "01"],
  ["/race", "Telemetry", "pulse", "02"],
  ["/tyres", "Tyre Strategy", "tyre", "03"],
  ["/drivers", "Driver Intel", "helmet", "04"],
  ["/ml", "ML Garage", "chip", "05"],
];

function Logo() {
  return (
    <div className="logo">
      <svg viewBox="0 0 64 28" width="52" aria-hidden>
        <path d="M2 26 L18 2 H62 L58 8 H22 Z" fill="#e10600" />
        <path d="M14 26 L24 12 H56 L52 18 H28 L22 26 Z" fill="#fff" />
      </svg>
      <div>
        <strong>PIT WALL</strong>
        <span>Race Intelligence</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="layout">
        <nav className="sidebar">
          <Logo />
          <div className="nav-links">
            {links.map(([to, label, icon, n]) => (
              <NavLink key={to} to={to} end={to === "/"}>
                <svg viewBox="0 0 24 24" width="18" aria-hidden><path d={ICONS[icon]} /></svg>
                <span>{label}</span>
                <i>{n}</i>
              </NavLink>
            ))}
          </div>
          <div className="sidebar-foot">
            <div className="checker" />
            <span>Season 2024 · Data via Gold layer</span>
          </div>
        </nav>
        <main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/race" element={<RaceAnalysis />} />
            <Route path="/tyres" element={<TyreAnalysis />} />
            <Route path="/drivers" element={<DriverAnalysis />} />
            <Route path="/ml" element={<MLInsights />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
