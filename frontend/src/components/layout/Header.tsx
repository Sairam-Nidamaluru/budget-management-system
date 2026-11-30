
import { Bell, CalendarDays, UserCircle } from "lucide-react";
import { useLocation } from "react-router-dom";

const pageDetails: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Executive Dashboard",
    subtitle: "Organization-wide budget overview",
  },
  "/manager": {
    title: "Manager Workspace",
    subtitle: "Manage your department budget",
  },
  "/budget-entry": {
    title: "Budget Entry",
    subtitle: "Create and submit the original budget",
  },
  "/revision": {
    title: "Budget Revision",
    subtitle: "Review and update future quarter budgets",
  },
  "/history": {
    title: "Budget History",
    subtitle: "Track original budgets and revisions",
  },
};

export default function Header() {
  const location = useLocation();

  const currentPage = pageDetails[location.pathname] ?? {
    title: "Budget Management",
    subtitle: "Manage organizational budgets",
  };

  return (
    <header className="app-header">
      <div className="header-title">
        <h1>{currentPage.title}</h1>
        <p>{currentPage.subtitle}</p>
      </div>

      <div className="header-actions">
        <div className="financial-year">
          <CalendarDays size={17} />
          <span>FY 2026–2027</span>
        </div>

        <button className="notification-button" aria-label="Notifications">
          <Bell size={20} />
          <span className="notification-dot" />
        </button>

        <div className="header-user">
          <UserCircle size={30} />
          <div>
            <strong>Admin User</strong>
            <span>Administrator</span>
          </div>
        </div>
      </div>
    </header>
  );
}
