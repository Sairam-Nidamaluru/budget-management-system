
import { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  TrendingDown,
  PiggyBank,
  Building2,
  CheckCircle,
  XCircle,
  RefreshCw,
} from "lucide-react";

import StatCard from "../../components/common/StatCard";
import Panel from "../../components/common/Panel";
import Button from "../../components/common/Button";
import QuarterChart from "../../components/charts/QuarterChart";

import { api } from "../../services/api";
import { formatCurrency } from "../../utils/formatCurrency";
import useBudgetStore from "../../store/budgetStore";

import type { Quarter } from "../../types/budget";

const quarters: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];

interface Department {
  id: number;
  name: string;
  manager_name: string | null;
  is_active: boolean;
}

interface DepartmentResponse {
  success: boolean;
  departments: Department[];
}

interface BudgetRecord {
  id: number;
  department_id: number;
  department_name: string;
  financial_year: string;
  latest_version: number;
  total_budget: number;
  status: string;
}

interface BudgetListResponse {
  success: boolean;
  budgets: BudgetRecord[];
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
  quarterly_budget: {
    Q1: number;
    Q2: number;
    Q3: number;
    Q4: number;
  };
  department_budgets: {
    department_id: number;
    department_name: string;
    budget: number;
    budget_count: number;
  }[];
  department_expenses: {
    department_id: number;
    department_name: string;
    total_expenses: number;
  }[];
}

interface DepartmentOverview {
  id: number;
  name: string;
  manager: string;
  totalBudget: number;
  expenses: number;
  remaining: number;
}

export default function ExecutivePage() {
  const financialYear = useBudgetStore(
    (state) => state.financialYear
  );

  const setFinancialYear = useBudgetStore(
    (state) => state.setFinancialYear
  );

  const [dashboard, setDashboard] =
    useState<DashboardResponse | null>(null);

  const [departments, setDepartments] =
    useState<Department[]>([]);

  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const token = localStorage.getItem("budget_token") || "";

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        setLoading(true);
        setError("");

        if (!token) {
          throw new Error("Please log in again.");
        }

        const [
          dashboardResponse,
          departmentResponse,
          budgetResponse,
        ] = await Promise.all([
          api.get<DashboardResponse>(
            `/dashboard/?financial_year=${encodeURIComponent(
              financialYear
            )}`,
            token
          ),
          api.get<DepartmentResponse>(
            "/departments/",
            token
          ),
          api.get<BudgetListResponse>(
            "/budgets/",
            token
          ),
        ]);

        if (cancelled) return;

        setDashboard(dashboardResponse);
        setDepartments(
          departmentResponse.departments.filter(
            (department) => department.is_active
          )
        );
        setBudgets(budgetResponse.budgets);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load executive dashboard."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [financialYear, token, refreshKey]);

  const handleBudgetDecision = async (
    budgetId: number,
    status: "Approved" | "Rejected"
  ) => {
    const action = status === "Approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this budget?`
    );

    if (!confirmed) return;

    try {
      setProcessingId(budgetId);
      setError("");
      setMessage("");

      const response = await api.patch<{
        success: boolean;
        message?: string;
      }>(
        `/budgets/${budgetId}/status`,
        { status },
        token
      );

      if (!response.success) {
        throw new Error(
          response.message || `Unable to ${action} budget.`
        );
      }

      setMessage(
        response.message ||
          `Budget ${status.toLowerCase()} successfully.`
      );

      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${action} budget.`
      );
    } finally {
      setProcessingId(null);
    }
  };

  const departmentOverview = useMemo<DepartmentOverview[]>(() => {
    if (!dashboard) return [];

    return dashboard.department_budgets.map((department) => {
      const expenseRecord =
        dashboard.department_expenses.find(
          (item) => item.department_id === department.department_id
        );

      const expenseAmount = Number(
        expenseRecord?.total_expenses || 0
      );

      const budgetAmount = Number(department.budget || 0);

      const departmentDetails = departments.find(
        (item) => item.id === department.department_id
      );

      return {
        id: department.department_id,
        name: department.department_name,
        manager: departmentDetails?.manager_name || "-",
        totalBudget: budgetAmount,
        expenses: expenseAmount,
        remaining: budgetAmount - expenseAmount,
      };
    });
  }, [dashboard, departments]);

  const quarterlyData = useMemo(() => {
    if (!dashboard) return [];

    return quarters.map((quarter) => ({
      quarter,
      budget: Number(
        dashboard.quarterly_budget[quarter] || 0
      ),
    }));
  }, [dashboard]);

  const pendingBudgets = budgets.filter(
    (budget) =>
      budget.status === "Submitted" &&
      budget.financial_year === financialYear
  );

  if (loading) {
    return (
      <div className="page-content">
        <Panel title="Executive Dashboard">
          <p>Loading organization dashboard...</p>
        </Panel>
      </div>
    );
  }

  if (error && !dashboard) {
    return (
      <div className="page-content">
        <Panel title="Executive Dashboard">
          <p className="login-error">{error}</p>
          <Button onClick={() => setRefreshKey((value) => value + 1)}>
            <RefreshCw size={16} />
            Retry
          </Button>
        </Panel>
      </div>
    );
  }

  if (!dashboard) return null;

  const summary = dashboard.overview;

  return (
    <div className="page-content">
      <div className="dashboard-welcome">
        <div>
          <h2>Executive Dashboard</h2>
          <p>
            Organization-wide budget overview for FY {financialYear}
          </p>
        </div>

        <div className="budget-department-field">
          <label htmlFor="executive-financial-year">
            Financial Year
          </label>

          <select
            id="executive-financial-year"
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

      {error && <p className="login-error">{error}</p>}
      {message && <p className="status-approved">{message}</p>}

      <Panel
        title="Budget Approval"
        subtitle={`Budgets awaiting your approval for FY ${financialYear}`}
      >
        <div className="utilization-header">
          <span>Pending Budget Approvals</span>
          <strong>{pendingBudgets.length}</strong>
        </div>

        <div className="table-responsive">
          <table className="budget-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Financial Year</th>
                <th>Version</th>
                <th>Total Budget</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {pendingBudgets.map((budget) => (
                <tr key={budget.id}>
                  <td>
                    <strong>{budget.department_name}</strong>
                  </td>

                  <td>{budget.financial_year}</td>

                  <td>Version {budget.latest_version}</td>

                  <td>
                    {formatCurrency(Number(budget.total_budget))}
                  </td>

                  <td>
                    <span className="status-pending">
                      {budget.status}
                    </span>
                  </td>

                  <td>
                    <div className="manager-actions">
                      <Button
                        onClick={() =>
                          handleBudgetDecision(budget.id, "Approved")
                        }
                        disabled={processingId !== null}
                      >
                        <CheckCircle size={16} />
                        {processingId === budget.id
                          ? "Processing..."
                          : "Approve"}
                      </Button>

                      <Button
                        variant="secondary"
                        onClick={() =>
                          handleBudgetDecision(budget.id, "Rejected")
                        }
                        disabled={processingId !== null}
                      >
                        <XCircle size={16} />
                        Reject
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}

              {pendingBudgets.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No submitted budgets are waiting for approval.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="stats-grid">
        <StatCard
          title="Total Organization Budget"
          value={formatCurrency(Number(summary.total_budget))}
          description="Latest budget across all departments"
          icon={Wallet}
          color="purple"
        />

        <StatCard
          title="Total Expenses"
          value={formatCurrency(Number(summary.total_expenses))}
          description="All recorded organization expenses"
          icon={TrendingDown}
          color="orange"
        />

        <StatCard
          title="Remaining Budget"
          value={formatCurrency(Number(summary.remaining_budget))}
          description="Based on approved expenses"
          icon={PiggyBank}
          color="green"
        />

        <StatCard
          title="Departments"
          value={String(departments.length)}
          description="Active organization departments"
          icon={Building2}
          color="blue"
        />
      </div>

      <div className="dashboard-grid">
        <QuarterChart
          data={quarterlyData}
          title="Organization Quarterly Budget"
          subtitle="Combined allocation across all departments"
        />

        <Panel
          title="Overall Budget Utilization"
          subtitle="Organization spending progress"
        >
          <div className="utilization-details">
            <div className="utilization-header">
              <span>Budget Used</span>
              <strong>
                {Number(
                  summary.utilization_percentage
                ).toFixed(1)}
                %
              </strong>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(
                    Math.max(
                      Number(summary.utilization_percentage),
                      0
                    ),
                    100
                  )}%`,
                }}
              />
            </div>

            <p>
              {formatCurrency(Number(summary.approved_expenses))}{" "}
              approved out of{" "}
              {formatCurrency(Number(summary.total_budget))}
            </p>

            <p>
              Pending Expenses:{" "}
              <strong>
                {formatCurrency(Number(summary.pending_expenses))}
              </strong>
            </p>
          </div>
        </Panel>
      </div>

      <Panel
        title="Department Budget Summary"
        subtitle="Latest budget allocation and recorded spending by department"
      >
        <div className="table-responsive">
          <table className="budget-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Manager</th>
                <th>Total Budget</th>
                <th>Expenses</th>
                <th>Remaining</th>
                <th>Utilization</th>
              </tr>
            </thead>

            <tbody>
              {departmentOverview.map((department) => {
                const utilization =
                  department.totalBudget > 0
                    ? (department.expenses /
                        department.totalBudget) *
                      100
                    : 0;

                return (
                  <tr key={department.id}>
                    <td>
                      <strong>{department.name}</strong>
                    </td>

                    <td>{department.manager}</td>

                    <td>
                      {formatCurrency(department.totalBudget)}
                    </td>

                    <td>
                      {formatCurrency(department.expenses)}
                    </td>

                    <td>
                      {formatCurrency(department.remaining)}
                    </td>

                    <td>
                      <div className="table-utilization">
                        <span>{utilization.toFixed(1)}%</span>

                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${Math.min(
                                Math.max(utilization, 0),
                                100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {departmentOverview.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No department budget data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
