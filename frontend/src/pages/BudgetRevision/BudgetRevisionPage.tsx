
import { useEffect, useMemo, useState } from "react";
import { Save, Lock, RotateCcw } from "lucide-react";

import Panel from "../../components/common/Panel";
import Button from "../../components/common/Button";
import DepartmentSelector from "../../components/common/DepartmentSelector";

import { api } from "../../services/api";
import { formatCurrency } from "../../utils/formatCurrency";
import useBudgetStore from "../../store/budgetStore";

import type { Quarter } from "../../types/budget";

const quarters: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];

const MAX_REVISIONS = 3;

interface Department {
  id: number;
  name: string;
  code: string;
  manager_name: string | null;
  is_active: boolean;
}

interface Budget {
  id: number;
  department_id: number;
  financial_year: string;
  status: string;
  latest_version: number;
  total_budget: number;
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
  version_number: number;
  version_type: string;
  completed_quarter: Quarter | null;
  revision_reason: string | null;
  total_budget: number;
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

interface RevisionResponse {
  success: boolean;
  message: string;
}

interface RevisionItem {
  category_id: number;
  q1_amount: number;
  q2_amount: number;
  q3_amount: number;
  q4_amount: number;
}

function getQuarterKey(quarter: Quarter) {
  return `${quarter.toLowerCase()}_amount` as
    | "q1_amount"
    | "q2_amount"
    | "q3_amount"
    | "q4_amount";
}

function getAmount(item: BudgetItem, quarter: Quarter): number {
  return Number(item[getQuarterKey(quarter)]);
}

function isQuarterLocked(
  quarter: Quarter,
  completedQuarter: Quarter
): boolean {
  return (
    quarters.indexOf(quarter) <=
    quarters.indexOf(completedQuarter)
  );
}

function getExpectedCompletedQuarter(
  version: number
): Quarter | null {
  switch (version) {
    case 2:
      return "Q1";
    case 3:
      return "Q2";
    case 4:
      return "Q3";
    default:
      return null;
  }
}

function sortVersions(versions: BudgetVersion[]) {
  return [...versions].sort(
    (a, b) => a.version_number - b.version_number
  );
}

export default function BudgetRevisionPage() {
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
  const [budget, setBudget] = useState<Budget | null>(null);
  const [versions, setVersions] = useState<BudgetVersion[]>([]);
  const [revisedItems, setRevisedItems] = useState<BudgetItem[]>([]);

  const [revisionReason, setRevisionReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const token = localStorage.getItem("budget_token") || "";

  const latestVersion = useMemo(
    () => sortVersions(versions).at(-1) || null,
    [versions]
  );

  const latestVersionNumber =
    latestVersion?.version_number || 0;

  const nextVersion = latestVersionNumber + 1;

  const revisionCount = Math.max(
    0,
    latestVersionNumber - 1
  );

  // The backend requires a fixed revision sequence.
  const completedQuarter =
    getExpectedCompletedQuarter(nextVersion);

  const originalItems = latestVersion?.items || [];

  // Load department, budget and version history.
  useEffect(() => {
    let cancelled = false;

    async function loadRevisionData() {
      setLoading(true);
      setError("");
      setSuccess("");

      // Clear previous department/year data while loading.
      setBudget(null);
      setVersions([]);
      setRevisedItems([]);

      try {
        if (!token) {
          throw new Error("Please log in again.");
        }

        const [
          departmentResponse,
          budgetResponse,
        ] = await Promise.all([
          api.get<DepartmentResponse>(
            "/departments/",
            token
          ),
          api.get<BudgetListResponse>(
            "/budgets/",
            token
          ),
        ]);

        if (
          !departmentResponse.success ||
          !budgetResponse.success
        ) {
          throw new Error("Unable to load budget information.");
        }

        if (cancelled) return;

        const activeDepartments =
          departmentResponse.departments.filter(
            (department) => department.is_active
          );

        setDepartments(activeDepartments);

        const selectedDepartmentIsValid =
          activeDepartments.some(
            (department) =>
              department.id === selectedDepartmentId
          );

        if (
          !selectedDepartmentIsValid &&
          activeDepartments.length > 0
        ) {
          setSelectedDepartmentId(activeDepartments[0].id);
          return;
        }

        const selectedBudget =
          budgetResponse.budgets.find(
            (item) =>
              item.department_id === selectedDepartmentId &&
              item.financial_year === financialYear
          );

        if (!selectedBudget) {
          return;
        }

        const detail =
          await api.get<BudgetDetailResponse>(
            `/budgets/${selectedBudget.id}`,
            token
          );

        if (cancelled) return;

        if (!detail.success || !detail.budget) {
          throw new Error("Unable to load budget details.");
        }

        const sorted = sortVersions(detail.versions || []);
        const latest = sorted[sorted.length - 1];

        setBudget(detail.budget);
        setVersions(sorted);

        setRevisedItems(
          latest?.items
            ? latest.items.map((item) => ({ ...item }))
            : []
        );

        setRevisionReason("");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load budget revision data."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadRevisionData();

    return () => {
      cancelled = true;
    };
  }, [
    selectedDepartmentId,
    financialYear,
    token,
    setSelectedDepartmentId,
  ]);

  const currentTotal = useMemo(
    () =>
      originalItems.reduce(
        (total, item) =>
          total +
          quarters.reduce(
            (sum, quarter) =>
              sum + getAmount(item, quarter),
            0
          ),
        0
      ),
    [originalItems]
  );

  const revisedTotal = useMemo(
    () =>
      revisedItems.reduce(
        (total, item) =>
          total +
          quarters.reduce(
            (sum, quarter) =>
              sum + getAmount(item, quarter),
            0
          ),
        0
      ),
    [revisedItems]
  );

  const changeAmount = revisedTotal - currentTotal;

  const canRevise =
    budget !== null &&
    completedQuarter !== null &&
    revisionCount < MAX_REVISIONS &&
    nextVersion >= 2 &&
    nextVersion <= 4 &&
    revisedItems.length > 0;

  const handleAmountChange = (
    categoryId: number,
    quarter: Quarter,
    value: string
  ) => {
    if (value.trim() === "") {
      setRevisedItems((previous) =>
        previous.map((item) =>
          item.category_id === categoryId
            ? {
                ...item,
                [getQuarterKey(quarter)]: 0,
              }
            : item
        )
      );

      setError("");
      setSuccess("");
      return;
    }

    const amount = Number(value);

    if (!Number.isFinite(amount) || amount < 0) {
      return;
    }

    setRevisedItems((previous) =>
      previous.map((item) =>
        item.category_id === categoryId
          ? {
              ...item,
              [getQuarterKey(quarter)]: amount,
            }
          : item
      )
    );

    setError("");
    setSuccess("");
  };

  const handleReset = () => {
    setRevisedItems(
      originalItems.map((item) => ({ ...item }))
    );

    setRevisionReason("");
    setError("");
    setSuccess("");
  };

  const handleSaveRevision = async () => {
    setError("");
    setSuccess("");

    if (!token) {
      setError("Your login session has expired. Please log in again.");
      return;
    }

    if (!budget) {
      setError("No budget found.");
      return;
    }

    if (!canRevise || !completedQuarter) {
      setError("No more revisions are available.");
      return;
    }

    if (revisionCount >= MAX_REVISIONS) {
      setError("Maximum of 3 revisions already reached.");
      return;
    }

    if (!revisionReason.trim()) {
      setError("Please enter a reason for this revision.");
      return;
    }

    if (revisionReason.trim().length < 5) {
      setError("Please enter a more detailed revision reason.");
      return;
    }

    if (revisedItems.length !== originalItems.length) {
      setError("All original budget categories must be included.");
      return;
    }

    const categoryIds = revisedItems.map(
      (item) => item.category_id
    );

    if (new Set(categoryIds).size !== categoryIds.length) {
      setError("Duplicate budget categories are not allowed.");
      return;
    }

    // Ensure no original category has been removed.
    const missingCategory = originalItems.some(
      (original) =>
        !categoryIds.includes(original.category_id)
    );

    if (missingCategory) {
      setError("All original budget categories must be included.");
      return;
    }

    // Validate amounts without converting invalid values to zero.
    const invalidAmount = revisedItems.some((item) =>
      quarters.some((quarter) => {
        const amount = Number(item[getQuarterKey(quarter)]);

        return !Number.isFinite(amount) || amount < 0;
      })
    );

    if (invalidAmount) {
      setError("Please enter valid non-negative budget amounts.");
      return;
    }

    // Validate locked quarter amounts against the latest saved version.
    const lockedQuarterChanged = revisedItems.some((item) => {
      const original = originalItems.find(
        (entry) => entry.category_id === item.category_id
      );

      if (!original) return true;

      return quarters.some(
        (quarter) =>
          isQuarterLocked(quarter, completedQuarter) &&
          getAmount(item, quarter) !==
            getAmount(original, quarter)
      );
    });

    if (lockedQuarterChanged) {
      setError("Completed quarter budgets cannot be changed.");
      return;
    }

    const payload = {
      completed_quarter: completedQuarter,
      revision_reason: revisionReason.trim(),
      items: revisedItems.map(
        (item): RevisionItem => ({
          category_id: item.category_id,
          q1_amount: Number(item.q1_amount),
          q2_amount: Number(item.q2_amount),
          q3_amount: Number(item.q3_amount),
          q4_amount: Number(item.q4_amount),
        })
      ),
    };

    setSaving(true);

    try {
      const response = await api.post<RevisionResponse>(
        `/budgets/${budget.id}/revisions`,
        payload,
        token
      );

      if (!response.success) {
        throw new Error(
          response.message || "Unable to save revision."
        );
      }

      // The revision has been saved. Refresh the history.
      setSuccess(
        response.message ||
          `Revision V${nextVersion} saved successfully!`
      );

      const detail =
        await api.get<BudgetDetailResponse>(
          `/budgets/${budget.id}`,
          token
        );

      const sorted = sortVersions(detail.versions || []);
      const latest = sorted[sorted.length - 1];

      setBudget(detail.budget);
      setVersions(sorted);

      setRevisedItems(
        latest?.items
          ? latest.items.map((item) => ({ ...item }))
          : []
      );

      setRevisionReason("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save or refresh revision history."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content">
        <Panel title="Budget Revision">
          <p>Loading budget and revision history...</p>
        </Panel>
      </div>
    );
  }

  return (
    <div className="page-content">
      <Panel
        title="Budget Revision"
        subtitle="Revise future quarter allocations while preserving previous versions"
      >
        <div className="revision-filters">
          <DepartmentSelector
            value={String(selectedDepartmentId)}
            onChange={(value) =>
              setSelectedDepartmentId(Number(value))
            }
            departments={departments}
          />

          <div className="budget-department-field">
            <label htmlFor="revision-financial-year">
              Financial Year
            </label>

            <select
              id="revision-financial-year"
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
          <div className="revision-info" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="revision-info" role="status">
            {success}
          </div>
        )}

        {!budget ? (
          <div className="revision-info">
            <Lock size={18} />
            <span>
              No budget exists for this department and financial year.
              Create an original budget before making a revision.
            </span>
          </div>
        ) : (
          <>
            <div className="revision-info">
              <Lock size={18} />
              <span>
                Completed quarters are locked. Only future
                quarters can be revised.
              </span>
            </div>

            <div className="revision-version-info">
              <span>
                Revisions created:{" "}
                <strong>{revisionCount}</strong> / {MAX_REVISIONS}
              </span>

              <span>
                Next version:{" "}
                <strong>
                  {canRevise
                    ? `V${nextVersion}`
                    : "Limit reached"}
                </strong>
              </span>

              {completedQuarter && (
                <span>
                  Completed quarter:{" "}
                  <strong>{completedQuarter}</strong>
                </span>
              )}
            </div>

            <div className="table-responsive">
              <table className="budget-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Q1</th>
                    <th>Q2</th>
                    <th>Q3</th>
                    <th>Q4</th>
                  </tr>
                </thead>

                <tbody>
                  {revisedItems.map((item) => (
                    <tr key={item.category_id}>
                      <td>
                        <strong>{item.category_name}</strong>
                      </td>

                      {quarters.map((quarter) => {
                        const locked =
                          completedQuarter !== null &&
                          isQuarterLocked(
                            quarter,
                            completedQuarter
                          );

                        return (
                          <td key={quarter}>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={getAmount(item, quarter)}
                              disabled={
                                locked || !canRevise || saving
                              }
                              onChange={(event) =>
                                handleAmountChange(
                                  item.category_id,
                                  quarter,
                                  event.target.value
                                )
                              }
                            />

                            {locked && (
                              <span
                                className="status-locked"
                                title={`${quarter} is locked`}
                              >
                                <Lock size={12} />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                  {revisedItems.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        No budget categories found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="revision-summary">
              <div>
                <span>Current Budget</span>
                <strong>
                  {formatCurrency(currentTotal)}
                </strong>
              </div>

              <div>
                <span>Revised Budget</span>
                <strong>
                  {formatCurrency(revisedTotal)}
                </strong>
              </div>

              <div>
                <span>Budget Change</span>
                <strong
                  className={
                    changeAmount > 0
                      ? "text-danger"
                      : changeAmount < 0
                      ? "text-success"
                      : ""
                  }
                >
                  {changeAmount > 0 ? "+" : ""}
                  {formatCurrency(changeAmount)}
                </strong>
              </div>
            </div>

            <div className="budget-department-field">
              <label htmlFor="revision-reason">
                Revision Reason
              </label>

              <textarea
                id="revision-reason"
                value={revisionReason}
                onChange={(event) => {
                  setRevisionReason(event.target.value);
                  setError("");
                }}
                placeholder="Explain why this budget revision is required..."
                rows={3}
                disabled={!canRevise || saving}
              />
            </div>

            <div className="revision-actions">
              <Button
                variant="secondary"
                onClick={handleReset}
                disabled={!canRevise || saving}
              >
                <RotateCcw size={16} />
                Reset Changes
              </Button>

              <Button
                onClick={handleSaveRevision}
                disabled={!canRevise || saving}
              >
                <Save size={16} />
                {saving ? "Saving..." : "Save Revision"}
              </Button>
            </div>

            <div>
              <h3>Budget Version History</h3>

              <div className="table-responsive">
                <table className="budget-table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Type</th>
                      <th>Completed Quarter</th>
                      <th>Total Budget</th>
                      <th>Revision Reason</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sortVersions(versions).map((version) => (
                      <tr key={version.version_number}>
                        <td>
                          <strong>
                            V{version.version_number}
                          </strong>
                        </td>

                        <td>{version.version_type}</td>

                        <td>
                          {version.completed_quarter || "-"}
                        </td>

                        <td>
                          {formatCurrency(
                            Number(version.total_budget)
                          )}
                        </td>

                        <td>
                          {version.revision_reason || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </Panel>
    </div>
  );
}
