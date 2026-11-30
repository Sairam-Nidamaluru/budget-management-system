
import {
  LayoutDashboard,
  Users,
  Wallet,
  RefreshCw,
  History,
  LogOut,
  Receipt,
} from "lucide-react";

import { NavLink, useNavigate } from "react-router-dom";

const menuItems = [
  { label: "Executive Dashboard", path: "/", icon: LayoutDashboard },
  { label: "Manager Workspace", path: "/manager", icon: Users },
  { label: "Budget Entry", path: "/budget-entry", icon: Wallet },
  { label: "Budget Revision", path: "/revision", icon: RefreshCw },
  { label: "Budget History", path: "/history", icon: History },
  { label: "Expenses", path: "/expenses", icon: Receipt },
];

export default function Sidebar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("budget_token");
    localStorage.removeItem("budget_user");
    navigate("/login");
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon">B</div>
        <div>
          <h2>BudgetFlow</h2>
          <span>Management System</span>
        </div>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-label">WORKSPACE</p>

        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <button
          className="sidebar-logout"
          onClick={handleLogout}
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
