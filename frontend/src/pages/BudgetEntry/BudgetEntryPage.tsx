
import { useEffect, useMemo, useState } from "react";
import { Save, Lock } from "lucide-react";

import Panel from "../../components/common/Panel";
import Button from "../../components/common/Button";
import DepartmentSelector from "../../components/common/DepartmentSelector";

import { api } from "../../services/api";
import { formatCurrency } from "../../utils/formatCurrency";
import useBudgetStore from "../../store/budgetStore";

import type { Quarter, QuarterlyBudget } from "../../types/budget";

const quarters: Quarter[] = ["Q1", "Q2", "Q3", "Q4"];

const financialYears = ["2026-2027", "2025-2026"];

interface Department {
  id: number;
  name: string;
  code: string;
  manager_name: string | null;
  is_active: boolean;
}

interface Category {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
}

interface BudgetRow {
  id: number;
  name: string;
  description: string;
  quarters: QuarterlyBudget;
}

interface DepartmentResponse {
  success: boolean;
  departments: Department[];
}

interface CategoryResponse {
  success: boolean;
  categories: Category[];
}

interface BudgetListResponse {
  success: boolean;
  budgets: {
    id: number;
    department_id: number;
    financial_year: string;
    latest_version: number | null;
    total_budget: number;
    status: string;
  }[];
}

interface BudgetDetailResponse {
  success: boolean;
  budget: {
    id: number;
    department_id: number;
    financial_year: string;
    status: string;
  };
  versions: {
    version_number: number;
    items: {
      category_id: number;
      category_name: string;
      q1_amount: number;
      q2_amount: number;
      q3_amount: number;
      q4_amount: number;
    }[];
  }[];
}

interface CreateBudgetResponse {
  success: boolean;
  message: string;
  budget: {
    id: number;
    total_budget: number;
  };
}

const createEmptyQuarters = (): QuarterlyBudget => ({
  Q1: 0,
  Q2: 0,
  Q3: 0,
  Q4: 0,
});

export default function BudgetEntryPage() {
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
  const [categories, setCategories] = useState<BudgetRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingBudget, setExistingBudget] = useState(false);
  const [budgetStatus, setBudgetStatus] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadBudgetData() {
      try {
        setLoading(true);
        setError("");
        setSuccess("");

        const token = localStorage.getItem("budget_token");

        if (!token) {
          throw new Error("Please log in again.");
        }

        const [
          departmentResponse,
          categoryResponse,
          budgetResponse,
        ] = await Promise.all([
          api.get<DepartmentResponse>("/departments/", token),
          api.get<CategoryResponse>("/categories/", token),
          api.get<BudgetListResponse>("/budgets/", token),
        ]);

        if (
          !departmentResponse.success ||
          !categoryResponse.success ||
          !budgetResponse.success
        ) {
          throw new Error("Unable to load budget information.");
        }

        if (cancelled) return;

        const activeDepartments =
          departmentResponse.departments.filter(
            (department) => department.is_active
          );

        const activeCategories =
          categoryResponse.categories.filter(
            (category) => category.is_active
          );

        setDepartments(activeDepartments);

        if (activeDepartments.length === 0) {
          setCategories([]);
          setExistingBudget(false);
          setBudgetStatus("");
          return;
        }

        // Use a valid department even if the saved selection is invalid.
        const validDepartment = activeDepartments.some(
          (department) => department.id === selectedDepartmentId
        );

        const effectiveDepartmentId = validDepartment
          ? selectedDepartmentId
          : activeDepartments[0].id;

        if (!validDepartment) {
          setSelectedDepartmentId(effectiveDepartmentId);
        }

        const existing = budgetResponse.budgets.find(
          (budget) =>
            budget.department_id === effectiveDepartmentId &&
            budget.financial_year === financialYear
        );

        if (existing) {
          const detailResponse =
            await api.get<BudgetDetailResponse>(
              `/budgets/${existing.id}`,
              token
            );

          if (cancelled) return;

          if (!detailResponse.success) {
            throw new Error("Unable to load saved budget details.");
          }

          const versions = [...detailResponse.versions].sort(
            (a, b) => a.version_number - b.version_number
          );

          const latestVersion = versions[versions.length - 1];
          const savedItems = latestVersion?.items ?? [];

          const rows: BudgetRow[] = activeCategories.map(
            (category) => {
              const savedItem = savedItems.find(
                (item) => item.category_id === category.id
              );

              return {
                id: category.id,
                name: category.name,
                description: category.description || "",
                quarters: savedItem
                  ? {
                      Q1: Number(savedItem.q1_amount),
                      Q2: Number(savedItem.q2_amount),
                      Q3: Number(savedItem.q3_amount),
                      Q4: Number(savedItem.q4_amount),
                    }
                  : createEmptyQuarters(),
              };
            }
          );

          setCategories(rows);
          setExistingBudget(true);
          setBudgetStatus(detailResponse.budget.status);
        } else {
          setCategories(
            activeCategories.map((category) => ({
              id: category.id,
              name: category.name,
              description: category.description || "",
              quarters: createEmptyQuarters(),
            }))
          );

          setExistingBudget(false);
          setBudgetStatus("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load budget information."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadBudgetData();

    return () => {
      cancelled = true;
    };
  }, [
    selectedDepartmentId,
    financialYear,
    setSelectedDepartmentId,
  ]);

  const totals = useMemo(() => {
    const result = createEmptyQuarters();

    categories.forEach((category) => {
      quarters.forEach((quarter) => {
        result[quarter] +=
          Number(category.quarters[quarter]) || 0;
      });
    });

    return result;
  }, [categories]);

  const grandTotal = useMemo(
    () =>
      Object.values(totals).reduce(
        (sum, amount) => sum + amount,
        0
      ),
    [totals]
  );

  const handleQuarterChange = (
    categoryId: number,
    quarter: Quarter,
    value: string
  ) => {
    if (value.trim() === "") {
      setCategories((previous) =>
        previous.map((category) =>
          category.id === categoryId
            ? {
                ...category,
                quarters: {
                  ...category.quarters,
                  [quarter]: 0,
                },
              }
            : category
        )
      );
      setSuccess("");
      return;
    }

    const amount = Number(value);

    if (!Number.isFinite(amount) || amount < 0) return;

    setCategories((previous) =>
      previous.map((category) =>
        category.id === categoryId
          ? {
              ...category,
              quarters: {
                ...category.quarters,
                [quarter]: amount,
              },
            }
          : category
      )
    );

    setError("");
    setSuccess("");
  };

  const handleSave = async () => {
    if (existingBudget) {
      setError(
        "Original budget already exists. Use Budget Revision for changes."
      );
      return;
    }

    if (categories.length === 0) {
      setError("No active budget categories are available.");
      return;
    }

    const hasInvalidAmount = categories.some((category) =>
      quarters.some((quarter) => {
        const amount = category.quarters[quarter];

        return !Number.isFinite(amount) || amount < 0;
      })
    );

    if (hasInvalidAmount) {
      setError("Please enter valid non-negative budget amounts.");
      return;
    }

    if (grandTotal <= 0) {
      setError("Please enter a budget amount greater than zero.");
      return;
    }

    const token = localStorage.getItem("budget_token");

    if (!token) {
      setError("Your login session has expired. Please log in again.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        department_id: selectedDepartmentId,
        financial_year: financialYear,
        items: categories.map((category) => ({
          category_id: category.id,
          q1_amount: category.quarters.Q1,
          q2_amount: category.quarters.Q2,
          q3_amount: category.quarters.Q3,
          q4_amount: category.quarters.Q4,
        })),
      };

      const response = await api.post<CreateBudgetResponse>(
        "/budgets/",
        payload,
        token
      );

      if (!response.success) {
        throw new Error(
          response.message || "Unable to save original budget."
        );
      }

      setExistingBudget(true);
      setBudgetStatus("Draft");

      setSuccess(
        response.message || "Original budget saved successfully!"
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save original budget."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content">
        <p>Loading budget information...</p>
      </div>
    );
  }

  return (
    <div className="page-content">
      <Panel
        title="Original Budget Entry"
        subtitle="Create the annual department budget"
      >
        <div className="manager-welcome">
          <DepartmentSelector
            value={String(selectedDepartmentId)}
            departments={departments}
            onChange={(value) =>
              setSelectedDepartmentId(Number(value))
            }
          />

          <div>
            <label htmlFor="budget-financial-year">
              Financial Year
            </label>

            <select
              id="budget-financial-year"
              value={financialYear}
              onChange={(event) =>
                setFinancialYear(event.target.value)
              }
            >
              {financialYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="login-error">
            {error}
          </div>
        )}

        {success && (
          <div className="revision-info">
            {success}
          </div>
        )}

        {existingBudget && (
          <div className="revision-info">
            <Lock size={18} />
            Original budget already exists. This budget is read-only.
            Status: {budgetStatus}. Use Budget Revision for future changes.
          </div>
        )}

        {!existingBudget && (
          <div className="revision-info">
            You are creating the original annual budget. Enter the
            allocation for all four quarters.
          </div>
        )}

        <div className="table-responsive">
          <table className="budget-table">
            <thead>
              <tr>
                <th>Budget Category</th>
                <th>Description</th>

                {quarters.map((quarter) => (
                  <th key={quarter}>{quarter}</th>
                ))}

                <th>Total</th>
              </tr>
            </thead>

            <tbody>
              {categories.map((category) => {
                const categoryTotal = quarters.reduce(
                  (sum, quarter) =>
                    sum +
                    (Number(category.quarters[quarter]) || 0),
                  0
                );

                return (
                  <tr key={category.id}>
                    <td>
                      <strong>{category.name}</strong>
                    </td>

                    <td>{category.description || "-"}</td>

                    {quarters.map((quarter) => (
                      <td key={quarter}>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={category.quarters[quarter]}
                          disabled={existingBudget}
                          onChange={(event) =>
                            handleQuarterChange(
                              category.id,
                              quarter,
                              event.target.value
                            )
                          }
                        />
                      </td>
                    ))}

                    <td>
                      <strong>
                        {formatCurrency(categoryTotal)}
                      </strong>
                    </td>
                  </tr>
                );
              })}

              {categories.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No active budget categories available.
                  </td>
                </tr>
              )}
            </tbody>

            <tfoot>
              <tr>
                <th colSpan={2}>Quarter Total</th>

                {quarters.map((quarter) => (
                  <th key={quarter}>
                    {formatCurrency(totals[quarter])}
                  </th>
                ))}

                <th>{formatCurrency(grandTotal)}</th>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="revision-summary">
          <div>
            <span>Annual Budget</span>
            <strong>{formatCurrency(grandTotal)}</strong>
          </div>

          <div>
            <span>Financial Year</span>
            <strong>{financialYear}</strong>
          </div>
        </div>

        <div className="revision-actions">
          <Button
            onClick={handleSave}
            disabled={
              existingBudget ||
              saving ||
              categories.length === 0
            }
          >
            <Save size={16} />
            {saving ? "Saving..." : "Save Original Budget"}
          </Button>
        </div>
      </Panel>
    </div>
  );
}
