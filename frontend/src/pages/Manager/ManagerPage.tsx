
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  Receipt,
  PiggyBank,
  TrendingUp,
  FilePlus,
  History,
  RefreshCw,
  Send,
} from "lucide-react";

import Panel from "../../components/common/Panel";
import StatCard from "../../components/common/StatCard";
import Button from "../../components/common/Button";
import DepartmentSelector from "../../components/common/DepartmentSelector";

import { api } from "../../services/api";
import { formatCurrency } from "../../utils/formatCurrency";
import useBudgetStore from "../../store/budgetStore";

import type { Quarter, QuarterlyBudget } from "../../types/budget";

interface Department {
  id: number;
  name: string;
  code: string;
  manager_name: string | null;
  is_active: boolean;
}

interface DepartmentResponse {
  success: boolean;
  departments: Department[];
}

interface BudgetDetail {
  budget_id: number;
  department_id: number;
  department_name: string;
  financial_year: string;
  latest_version: number;
  total_budget: number;
  quarterly_budget: QuarterlyBudget;
}

interface BudgetRecord {
  id: number;
  department_id: number;
  financial_year: string;
  status: string;
}

interface BudgetListResponse {
  success: boolean;
  budgets: BudgetRecord[];
}

interface DepartmentExpense {
  department_id: number;
  department_name: string;
  total_expenses: number;
}

interface DashboardResponse {
  success: boolean;
  financial_year: string;
  overview: {
    total_budget: number;
    total_expenses: number;
    approved_expenses: number;
    pending_expenses: number;
    remaining_budget: number;
    utilization_percentage: number;
  };
  quarterly_budget: QuarterlyBudget;
  department_budgets: {
    department_id: number;
    department_name: string;
    budget: number;
    budget_count: number;
  }[];
  budget_details: BudgetDetail[];
  department_expenses: DepartmentExpense[];
}

export default function ManagerPage() {
  const navigate = useNavigate();

  const selectedDepartmentId = useBudgetStore(
    (state) => state.selectedDepartmentId
  );

  const setSelectedDepartmentId = useBudgetStore(
    (state) => state.setSelectedDepartmentId
  );

  const financialYear = useBudgetStore(
    (state) => state.financialYear
  );

  const setFinancialYear = useBudgetStore(
    (state) => state.setFinancialYear
  );

  const [departments, setDepartments] = useState<Department[]>([]);
  const [dashboard, setDashboard] =
    useState<DashboardResponse | null>(null);

  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const loadDashboard = async () => {
    const token = localStorage.getItem("budget_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    const [
      departmentResponse,
      dashboardResponse,
      budgetResponse,
    ] = await Promise.all([
      api.get<DepartmentResponse>("/departments/"),
      api.get<DashboardResponse>(
        `/dashboard/?financial_year=${encodeURIComponent(
          financialYear
        )}`,
        token
      ),
      api.get<BudgetListResponse>("/budgets/", token),
    ]);

    if (
      !departmentResponse.success ||
      !dashboardResponse.success ||
      !budgetResponse.success
    ) {
      throw new Error("Unable to load dashboard information.");
    }

    setDepartments(
      departmentResponse.departments.filter(
        (department) => department.is_active
      )
    );

    setDashboard(dashboardResponse);
    setBudgets(budgetResponse.budgets);
  };

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        await loadDashboard();
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load Manager Dashboard."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [financialYear, navigate]);

  useEffect(() => {
    if (
      departments.length > 0 &&
      !departments.some(
        (department) => department.id === selectedDepartmentId
      )
    ) {
      setSelectedDepartmentId(departments[0].id);
    }
  }, [
    departments,
    selectedDepartmentId,
    setSelectedDepartmentId,
  ]);

  const department = departments.find(
    (item) => item.id === selectedDepartmentId
  );

  const currentBudget = budgets.find(
    (budget) =>
      budget.department_id === selectedDepartmentId &&
      budget.financial_year === financialYear
  );

  const budgetDetails = useMemo(() => {
    if (!dashboard || !department) return null;

    const budget = dashboard.budget_details.find(
      (item) =>
        item.department_id === selectedDepartmentId &&
        item.financial_year === financialYear
    );

    const expenses = dashboard.department_expenses.find(
      (item) => item.department_id === selectedDepartmentId
    );

    const quarters: QuarterlyBudget = budget
      ? { ...budget.quarterly_budget }
      : { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };

    const totalBudget = budget?.total_budget ?? 0;
    const totalExpenses = expenses?.total_expenses ?? 0;

    const remaining = totalBudget - totalExpenses;

    const utilization =
      totalBudget > 0
        ? (totalExpenses / totalBudget) * 100
        : 0;

    return {
      quarters,
      totalBudget,
      expenses: totalExpenses,
      remaining,
      utilization,
      version: budget?.latest_version ?? 0,
    };
  }, [
    dashboard,
    department,
    selectedDepartmentId,
    financialYear,
  ]);

  const handleSubmitBudget = async () => {
    if (!currentBudget) {
      setError("No budget is available to submit.");
      return;
    }

    if (currentBudget.status !== "Draft") {
      setError("Only Draft budgets can be submitted.");
      return;
    }

    const token = localStorage.getItem("budget_token");

    if (!token) {
      navigate("/login", { replace: true });
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to submit this budget for Executive approval?"
    );

    if (!confirmed) return;

    try {
      setSubmitting(true);
      setError("");
      setActionMessage("");

      const response = await api.patch<{
        success: boolean;
        message?: string;
      }>(
        `/budgets/${currentBudget.id}/status`,
        { status: "Submitted" },
        token
      );

      if (!response.success) {
        throw new Error(
          response.message || "Budget submission failed."
        );
      }

      setActionMessage(
        response.message || "Budget submitted successfully."
      );

      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit budget."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quarterNames: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];

  if (loading) {
    return (
      <div className="page-content">
        <p>Loading Manager Dashboard...</p>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="page-content">
        <h2>Unable to load dashboard</h2>
        <p className="login-error">{error}</p>
        <Button onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  if (!dashboard || !department || !budgetDetails) {
    return (
      <div className="page-content">
        <h2>Manager Workspace</h2>
        <p>No department budget information is available.</p>

        <DepartmentSelector
          value={String(selectedDepartmentId)}
          departments={departments}
          onChange={(value) =>
            setSelectedDepartmentId(Number(value))
          }
        />
      </div>
    );
  }

  return (
    <div className="page-content">
      <div className="manager-welcome">
        <div>
          <h2>Manager Workspace</h2>
          <p>
            Manage department budgets, expenses and revisions.
          </p>
        </div>

        <div>
          <DepartmentSelector
            value={String(selectedDepartmentId)}
            departments={departments}
            onChange={(value) =>
              setSelectedDepartmentId(Number(value))
            }
          />

          <label htmlFor="financial-year">Financial Year</label>
          <select
            id="financial-year"
            value={financialYear}
            onChange={(event) =>
              setFinancialYear(event.target.value)
            }
          >
            <option value="2026-2027">2026-2027</option>
            <option value="2025-2026">2025-2026</option>
          </select>
        </div>
      </div>

      {error && (
        <p className="login-error">{error}</p>
      )}

      {actionMessage && (
        <p className="status-approved">{actionMessage}</p>
      )}

      <Panel
        title="Budget Submission"
        subtitle={`${department.name} - ${financialYear}`}
      >
        <p>
          Budget Status:{" "}
          <strong>
            {currentBudget?.status || "Not Created"}
          </strong>
        </p>

        {currentBudget?.status === "Draft" && (
          <Button
            onClick={handleSubmitBudget}
            disabled={submitting}
          >
            <Send size={17} />
            {submitting
              ? "Submitting..."
              : "Submit Budget"}
          </Button>
        )}

        {currentBudget?.status === "Submitted" && (
          <p>
            Your budget has been submitted and is awaiting
            Executive approval.
          </p>
        )}

        {currentBudget?.status === "Approved" && (
          <p className="status-approved">
            Your budget has been approved.
          </p>
        )}

        {currentBudget?.status === "Rejected" && (
          <p>
            Your budget was rejected. Please review it before
            taking further action.
          </p>
        )}

        {!currentBudget && (
          <p>
            No budget has been created for this department and
            financial year.
          </p>
        )}
      </Panel>

      <div className="stats-grid">
        <StatCard
          title="Total Budget"
          value={formatCurrency(budgetDetails.totalBudget)}
          description="Current department budget"
          icon={Wallet}
          color="purple"
        />

        <StatCard
          title="Total Expenses"
          value={formatCurrency(budgetDetails.expenses)}
          description="Recorded expenses"
          icon={Receipt}
          color="orange"
        />

        <StatCard
          title="Remaining Budget"
          value={formatCurrency(budgetDetails.remaining)}
          description="Budget minus recorded expenses"
          icon={PiggyBank}
          color="green"
        />

        <StatCard
          title="Budget Utilization"
          value={`${budgetDetails.utilization.toFixed(1)}%`}
          description="Expenses against budget"
          icon={TrendingUp}
          color="blue"
        />
      </div>

      <Panel
        title="Department Overview"
        subtitle={`${department.name} - ${financialYear}`}
      >
        <p>
          Current Budget Version:{" "}
          <strong>
            {budgetDetails.version
              ? `Version ${budgetDetails.version}`
              : "No budget created"}
          </strong>
        </p>

        <div className="table-responsive">
          <table className="budget-table">
            <thead>
              <tr>
                <th>Quarter</th>
                <th>Allocated Budget</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {quarterNames.map((quarter) => (
                <tr key={quarter}>
                  <td>
                    <strong>{quarter}</strong>
                  </td>

                  <td>
                    {formatCurrency(
                      budgetDetails.quarters[quarter]
                    )}
                  </td>

                  <td>
                    <span className="status-approved">
                      Allocated
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Budget Utilization"
        subtitle="Department spending progress"
      >
        <div className="utilization-details">
          <div className="utilization-header">
            <span>Budget Used</span>
            <strong>
              {budgetDetails.utilization.toFixed(1)}%
            </strong>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(
                  Math.max(budgetDetails.utilization, 0),
                  100
                )}%`,
              }}
            />
          </div>

          <p>
            {formatCurrency(budgetDetails.expenses)} spent out of{" "}
            {formatCurrency(budgetDetails.totalBudget)}
          </p>
        </div>
      </Panel>

      <Panel
        title="Quick Actions"
        subtitle="Manage your department budget"
      >
        <div className="manager-actions">
          <Button onClick={() => navigate("/budget-entry")}>
            <FilePlus size={17} />
            Budget Entry
          </Button>

          <Button
            variant="secondary"
            onClick={() => navigate("/revision")}
          >
            <RefreshCw size={17} />
            Budget Revision
          </Button>

          <Button
            variant="secondary"
            onClick={() => navigate("/history")}
          >
            <History size={17} />
            Budget History
          </Button>
        </div>
      </Panel>
    </div>
  );
}
