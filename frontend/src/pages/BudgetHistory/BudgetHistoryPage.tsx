
import { useEffect, useMemo, useState } from "react";
import { Eye, History } from "lucide-react";

import Panel from "../../components/common/Panel";
import Button from "../../components/common/Button";
import { api } from "../../services/api";
import { formatCurrency } from "../../utils/formatCurrency";

interface Department {
  id: number;
  name: string;
  code: string;
  manager_name: string;
  is_active: boolean;
}

interface Budget {
  id: number;
  department_id: number;
  department_name: string;
  financial_year: string;
  total_budget: number;
  latest_version: number;
}

interface BudgetItem {
  category_id: number;
  category_name: string;
  q1_amount: number;
  q2_amount: number;
  q3_amount: number;
  q4_amount: number;
  total_amount: number;
}

interface BudgetVersion {
  id?: number;
  version_number: number;
  version_type: string;
  total_budget: number;
  previous_budget: number;
  change_amount: number;
  completed_quarter: string | null;
  revision_reason: string | null;
  created_at: string;
  items: BudgetItem[];
}

interface HistoryRecord {
  id: string;
  budgetId: number;
  departmentId: number;
  departmentName: string;
  financialYear: string;
  version: number;
  type: string;
  date: string;
  totalBudget: number;
  previousBudget: number;
  changeAmount: number;
  completedQuarter: string | null;
  revisionReason: string | null;
  items: BudgetItem[];
}

interface DepartmentResponse {
  success: boolean;
  departments: Department[];
}

interface BudgetListResponse {
  success: boolean;
  budgets: Budget[];
}

interface BudgetDetailResponse {
  success: boolean;
  budget: Budget;
  versions: BudgetVersion[];
}

const quarters = ["Q1", "Q2", "Q3", "Q4"] as const;

export default function BudgetHistoryPage() {
  const [departmentId, setDepartmentId] = useState("all");
  const [financialYear, setFinancialYear] = useState("all");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [selectedRecord, setSelectedRecord] =
    useState<HistoryRecord | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const token = localStorage.getItem("budget_token") || "";

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      setLoading(true);
      setError("");

      try {
        const [departmentResponse, budgetResponse] =
          await Promise.all([
            api.get<DepartmentResponse>("/departments/", token),
            api.get<BudgetListResponse>("/budgets/", token),
          ]);

        if (cancelled) return;

        setDepartments(departmentResponse.departments);

        const allRecords: HistoryRecord[] = [];

        // Load the version history of every budget.
        const details = await Promise.all(
          budgetResponse.budgets.map((budget) =>
            api.get<BudgetDetailResponse>(
              `/budgets/${budget.id}`,
              token
            )
          )
        );

        if (cancelled) return;

        details.forEach((detail) => {
          const sortedVersions = [...detail.versions].sort(
            (a, b) => a.version_number - b.version_number
          );

          sortedVersions.forEach((version, index) => {
            const previousVersion = sortedVersions[index - 1];

            const totalBudget = Number(version.total_budget);

            const previousBudget = previousVersion
              ? Number(previousVersion.total_budget)
              : 0;

            allRecords.push({
              id: `${detail.budget.id}-v${version.version_number}`,
              budgetId: detail.budget.id,
              departmentId: detail.budget.department_id,
              departmentName: detail.budget.department_name,
              financialYear: detail.budget.financial_year,
              version: version.version_number,
              type: version.version_type,
              date: version.created_at,
              totalBudget,
              previousBudget,
              changeAmount: totalBudget - previousBudget,
              completedQuarter: version.completed_quarter,
              revisionReason: version.revision_reason,
              items: version.items || [],
            });
          });
        });

        allRecords.sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            a.departmentName.localeCompare(b.departmentName)
        );

        setRecords(allRecords);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load budget history."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const financialYears = useMemo(
    () =>
      Array.from(
        new Set(records.map((record) => record.financialYear))
      ).sort().reverse(),
    [records]
  );

  const filteredRecords = records.filter((record) => {
    const departmentMatches =
      departmentId === "all" ||
      String(record.departmentId) === departmentId;

    const yearMatches =
      financialYear === "all" ||
      record.financialYear === financialYear;

    return departmentMatches && yearMatches;
  });

  return (
    <div className="page-content">
      <Panel
        title="Budget History"
        subtitle="View original budgets, revisions and historical changes"
        action={<History size={22} />}
      >
        <div className="history-filter">
          <div className="budget-department-field">
            <label htmlFor="history-department">
              Filter by Department
            </label>

            <select
              id="history-department"
              value={departmentId}
              onChange={(event) =>
                setDepartmentId(event.target.value)
              }
            >
              <option value="all">All Departments</option>

              {departments.map((department) => (
                <option
                  key={department.id}
                  value={String(department.id)}
                >
                  {department.name}
                </option>
              ))}
            </select>
          </div>

          <div className="budget-department-field">
            <label htmlFor="history-year">
              Financial Year
            </label>

            <select
              id="history-year"
              value={financialYear}
              onChange={(event) =>
                setFinancialYear(event.target.value)
              }
            >
              <option value="all">All Financial Years</option>

              {financialYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="revision-info">
            {error}
          </div>
        )}

        {loading ? (
          <p>Loading budget history...</p>
        ) : (
          <div className="table-responsive">
            <table className="budget-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Financial Year</th>
                  <th>Version</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Previous Budget</th>
                  <th>Current Budget</th>
                  <th>Change</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filteredRecords.map((record) => (
                  <tr key={record.id}>
                    <td>{record.departmentName}</td>
                    <td>{record.financialYear}</td>
                    <td>V{record.version}</td>

                    <td>
                      <span
                        className={
                          record.type === "Original"
                            ? "status-approved"
                            : "status-editable"
                        }
                      >
                        {record.type}
                      </span>
                    </td>

                    <td>
                      {record.date
                        ? new Date(record.date).toLocaleDateString(
                            "en-IN"
                          )
                        : "-"}
                    </td>

                    <td>
                      {formatCurrency(record.previousBudget)}
                    </td>

                    <td>
                      <strong>
                        {formatCurrency(record.totalBudget)}
                      </strong>
                    </td>

                    <td
                      className={
                        record.changeAmount > 0
                          ? "text-danger"
                          : record.changeAmount < 0
                          ? "text-success"
                          : ""
                      }
                    >
                      {record.changeAmount > 0 ? "+" : ""}
                      {formatCurrency(record.changeAmount)}
                    </td>

                    <td>
                      <Button
                        variant="secondary"
                        onClick={() => setSelectedRecord(record)}
                      >
                        <Eye size={15} />
                        View
                      </Button>
                    </td>
                  </tr>
                ))}

                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={9} className="empty-state">
                      No budget history available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {selectedRecord && (
        <div
          className="modal-overlay"
          onClick={() => setSelectedRecord(null)}
        >
          <div
            className="modal-content"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>{selectedRecord.departmentName}</h3>
                <p>
                  FY {selectedRecord.financialYear} | Version V
                  {selectedRecord.version} - {selectedRecord.type}
                </p>
              </div>

              <button
                className="modal-close"
                onClick={() => setSelectedRecord(null)}
              >
                ×
              </button>
            </div>

            {selectedRecord.completedQuarter && (
              <p>
                Completed Quarter:{" "}
                <strong>{selectedRecord.completedQuarter}</strong>
              </p>
            )}

            {selectedRecord.revisionReason && (
              <p>
                Revision Reason: {selectedRecord.revisionReason}
              </p>
            )}

            <h4>Category-wise Budget</h4>

            <div className="table-responsive">
              <table className="budget-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    {quarters.map((quarter) => (
                      <th key={quarter}>{quarter}</th>
                    ))}
                    <th>Total</th>
                  </tr>
                </thead>

                <tbody>
                  {selectedRecord.items.map((item) => (
                    <tr key={item.category_id}>
                      <td>{item.category_name}</td>

                      <td>{formatCurrency(Number(item.q1_amount))}</td>
                      <td>{formatCurrency(Number(item.q2_amount))}</td>
                      <td>{formatCurrency(Number(item.q3_amount))}</td>
                      <td>{formatCurrency(Number(item.q4_amount))}</td>

                      <td>
                        <strong>
                          {formatCurrency(Number(item.total_amount))}
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="revision-summary">
              <div>
                <span>Previous Budget</span>
                <strong>
                  {formatCurrency(selectedRecord.previousBudget)}
                </strong>
              </div>

              <div>
                <span>Total Budget</span>
                <strong>
                  {formatCurrency(selectedRecord.totalBudget)}
                </strong>
              </div>

              <div>
                <span>Budget Change</span>
                <strong>
                  {selectedRecord.changeAmount > 0 ? "+" : ""}
                  {formatCurrency(selectedRecord.changeAmount)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
