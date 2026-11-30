
import { useCallback, useEffect, useState } from "react";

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

interface Category {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
}

interface Expense {
  id: number;
  department_id: number;
  department_name: string;
  category_id: number;
  category_name: string;
  description: string;
  amount: number;
  quarter: string;
  expense_date: string;
  vendor: string | null;
  status: "Pending" | "Approved" | "Rejected";
  created_by: number;
  created_at: string | null;
}

interface ExpenseResponse {
  success: boolean;
  count: number;
  expenses: Expense[];
}

interface DepartmentResponse {
  success: boolean;
  departments: Department[];
}

interface CategoryResponse {
  success: boolean;
  categories: Category[];
}

interface FormData {
  department_id: string;
  category_id: string;
  description: string;
  amount: string;
  expense_date: string;
  quarter: string;
  vendor: string;
}

const getQuarter = (dateValue: string) => {
  const month = new Date(`${dateValue}T00:00:00`).getMonth() + 1;

  if (month >= 4 && month <= 6) return "Q1";
  if (month >= 7 && month <= 9) return "Q2";
  if (month >= 10 && month <= 12) return "Q3";
  return "Q4";
};

const today = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const emptyForm = (): FormData => ({
  department_id: "",
  category_id: "",
  description: "",
  amount: "",
  expense_date: today(),
  quarter: getQuarter(today()),
  vendor: "",
});

export default function ExpensesPage() {
  const token = localStorage.getItem("budget_token") || "";

  let userRole = "";

  try {
    const user = JSON.parse(
      localStorage.getItem("budget_user") || "{}"
    );
    userRole = user.role || "";
  } catch {
    userRole = "";
  }

  const isManager = userRole === "Manager";
  const isExecutive = userRole === "Executive";

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [form, setForm] = useState<FormData>(emptyForm());
  const [editingId, setEditingId] = useState<number | null>(null);

  const [departmentFilter, setDepartmentFilter] = useState("");
  const [quarterFilter, setQuarterFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadExpenses = useCallback(async () => {
    if (!token) {
      setError("Please log in again.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (departmentFilter) {
        params.set("department_id", departmentFilter);
      }

      if (quarterFilter) {
        params.set("quarter", quarterFilter);
      }

      if (statusFilter) {
        params.set("status", statusFilter);
      }

      const query = params.toString();
      const endpoint = `/expenses/${query ? `?${query}` : ""}`;

      const response = await api.get<ExpenseResponse>(
        endpoint,
        token
      );

      setExpenses(response.expenses || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load expenses."
      );
    } finally {
      setLoading(false);
    }
  }, [token, departmentFilter, quarterFilter, statusFilter]);

  useEffect(() => {
    async function loadInitialData() {
      try {
        setError("");

        const [departmentResponse, categoryResponse] =
          await Promise.all([
            api.get<DepartmentResponse>("/departments/", token),
            api.get<CategoryResponse>("/categories/", token),
          ]);

        setDepartments(
          departmentResponse.departments.filter(
            (department) => department.is_active
          )
        );

        setCategories(
          categoryResponse.categories.filter(
            (category) => category.is_active
          )
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load departments and categories."
        );
      }
    }

    loadInitialData();
  }, [token]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const updateForm = (field: keyof FormData, value: string) => {
    setForm((previous) => {
      const updated = { ...previous, [field]: value };

      if (field === "expense_date") {
        updated.quarter = getQuarter(value);
      }

      return updated;
    });
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setMessage("");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const payload = {
        department_id: Number(form.department_id),
        category_id: Number(form.category_id),
        description: form.description.trim(),
        amount: Number(form.amount),
        expense_date: form.expense_date,
        quarter: form.quarter,
        vendor: form.vendor.trim() || null,
      };

      if (
        !payload.department_id ||
        !payload.category_id ||
        !payload.description ||
        !Number.isFinite(payload.amount) ||
        payload.amount <= 0
      ) {
        throw new Error("Please enter all required fields correctly.");
      }

      if (editingId !== null) {
        await api.put(
          `/expenses/${editingId}`,
          payload,
          token
        );
        setMessage("Expense updated successfully.");
      } else {
        await api.post("/expenses/", payload, token);
        setMessage("Expense created successfully.");
      }

      resetForm();
      setMessage(
        editingId !== null
          ? "Expense updated successfully."
          : "Expense created successfully."
      );

      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save expense."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (expense: Expense) => {
    setEditingId(expense.id);
    setForm({
      department_id: String(expense.department_id),
      category_id: String(expense.category_id),
      description: expense.description,
      amount: String(expense.amount),
      expense_date: expense.expense_date,
      quarter: expense.quarter,
      vendor: expense.vendor || "",
    });

    setError("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (expenseId: number) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.delete(
        `/expenses/${expenseId}`,
        token
      );

      setMessage("Expense deleted successfully.");
      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete expense."
      );
    }
  };

  const handleReview = async (
    expenseId: number,
    status: "Approved" | "Rejected"
  ) => {
    const action = status.toLowerCase();

    if (!window.confirm(`Are you sure you want to ${action} this expense?`)) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.patch(
        `/expenses/${expenseId}/status`,
        { status },
        token
      );

      setMessage(`Expense ${action} successfully.`);
      await loadExpenses();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Unable to ${action} expense.`
      );
    }
  };

  const totalAmount = expenses.reduce(
    (sum, expense) => sum + Number(expense.amount),
    0
  );

  const pendingCount = expenses.filter(
    (expense) => expense.status === "Pending"
  ).length;

  const approvedCount = expenses.filter(
    (expense) => expense.status === "Approved"
  ).length;

  return (
    <div className="page-content">
      <div className="dashboard-welcome">
        <div>
          <h2>Expenses Management</h2>
          <p>
            Record, track and review department expenses.
          </p>
        </div>
      </div>

      {error && (
        <div className="login-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <p className="text-green-600" role="status">
          {message}
        </p>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <span>Total Expenses</span>
          <h3>{formatCurrency(totalAmount)}</h3>
          <p>{expenses.length} records shown</p>
        </div>

        <div className="stat-card">
          <span>Pending Expenses</span>
          <h3>{pendingCount}</h3>
          <p>Awaiting review</p>
        </div>

        <div className="stat-card">
          <span>Approved Expenses</span>
          <h3>{approvedCount}</h3>
          <p>Approved records shown</p>
        </div>
      </div>

      {isManager && (
        <Panel
          title={editingId !== null ? "Edit Expense" : "Add New Expense"}
          subtitle="Enter the expense details below"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1" htmlFor="expense-department">
                  Department *
                </label>
                <select
                  id="expense-department"
                  className="w-full border rounded-md p-2"
                  value={form.department_id}
                  onChange={(event) =>
                    updateForm("department_id", event.target.value)
                  }
                  required
                >
                  <option value="">Select department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" htmlFor="expense-category">
                  Category *
                </label>
                <select
                  id="expense-category"
                  className="w-full border rounded-md p-2"
                  value={form.category_id}
                  onChange={(event) =>
                    updateForm("category_id", event.target.value)
                  }
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" htmlFor="expense-description">
                  Description *
                </label>
                <input
                  id="expense-description"
                  className="w-full border rounded-md p-2"
                  value={form.description}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                  placeholder="Enter expense description"
                  required
                />
              </div>

              <div>
                <label className="block mb-1" htmlFor="expense-amount">
                  Amount *
                </label>
                <input
                  id="expense-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="w-full border rounded-md p-2"
                  value={form.amount}
                  onChange={(event) =>
                    updateForm("amount", event.target.value)
                  }
                  placeholder="Enter amount"
                  required
                />
              </div>

              <div>
                <label className="block mb-1" htmlFor="expense-date">
                  Expense Date *
                </label>
                <input
                  id="expense-date"
                  type="date"
                  className="w-full border rounded-md p-2"
                  value={form.expense_date}
                  onChange={(event) =>
                    updateForm("expense_date", event.target.value)
                  }
                  required
                />
              </div>

              <div>
                <label className="block mb-1" htmlFor="expense-quarter">
                  Financial Quarter
                </label>
                <input
                  id="expense-quarter"
                  className="w-full border rounded-md p-2 bg-gray-100"
                  value={form.quarter}
                  readOnly
                />
              </div>

              <div className="md:col-span-2">
                <label className="block mb-1" htmlFor="expense-vendor">
                  Vendor
                </label>
                <input
                  id="expense-vendor"
                  className="w-full border rounded-md p-2"
                  value={form.vendor}
                  onChange={(event) =>
                    updateForm("vendor", event.target.value)
                  }
                  placeholder="Enter vendor name (optional)"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId !== null
                    ? "Update Expense"
                    : "Save Expense"}
              </Button>

              {editingId !== null && (
                <Button type="button" onClick={resetForm}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Panel>
      )}

      <Panel
        title="Expense Records"
        subtitle="View and manage recorded expenses"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
          <div>
            <label className="block mb-1" htmlFor="filter-department">
              Department
            </label>
            <select
              id="filter-department"
              className="w-full border rounded-md p-2"
              value={departmentFilter}
              onChange={(event) =>
                setDepartmentFilter(event.target.value)
              }
            >
              <option value="">All Departments</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-1" htmlFor="filter-quarter">
              Quarter
            </label>
            <select
              id="filter-quarter"
              className="w-full border rounded-md p-2"
              value={quarterFilter}
              onChange={(event) => setQuarterFilter(event.target.value)}
            >
              <option value="">All Quarters</option>
              <option value="Q1">Q1</option>
              <option value="Q2">Q2</option>
              <option value="Q3">Q3</option>
              <option value="Q4">Q4</option>
            </select>
          </div>

          <div>
            <label className="block mb-1" htmlFor="filter-status">
              Status
            </label>
            <select
              id="filter-status"
              className="w-full border rounded-md p-2"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p>Loading expenses...</p>
        ) : (
          <div className="table-responsive">
            <table className="budget-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Department</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Vendor</th>
                  <th>Quarter</th>
                  <th>Amount</th>
                  <th>Status</th>
                  {(isManager || isExecutive) && <th>Actions</th>}
                </tr>
              </thead>

              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id}>
                    <td>{expense.expense_date}</td>
                    <td>{expense.department_name}</td>
                    <td>{expense.category_name}</td>
                    <td>{expense.description}</td>
                    <td>{expense.vendor || "-"}</td>
                    <td>{expense.quarter}</td>
                    <td>{formatCurrency(Number(expense.amount))}</td>
                    <td>
                      <span
                        className={
                          expense.status === "Approved"
                            ? "text-green-600"
                            : expense.status === "Rejected"
                              ? "text-red-600"
                              : "text-orange-600"
                        }
                      >
                        {expense.status}
                      </span>
                    </td>

                    {(isManager || isExecutive) && (
                      <td>
                        <div className="flex flex-wrap gap-2">
                          {isManager && expense.status === "Pending" && (
                            <>
                              <Button
                                onClick={() => handleEdit(expense)}
                              >
                                Edit
                              </Button>

                              <Button
                                onClick={() => handleDelete(expense.id)}
                              >
                                Delete
                              </Button>
                            </>
                          )}

                          {isExecutive && expense.status === "Pending" && (
                            <>
                              <Button
                                onClick={() =>
                                  handleReview(expense.id, "Approved")
                                }
                              >
                                Approve
                              </Button>

                              <Button
                                onClick={() =>
                                  handleReview(expense.id, "Rejected")
                                }
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {expense.status !== "Pending" && "-"}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}

                {expenses.length === 0 && (
                  <tr>
                    <td
                      colSpan={isManager || isExecutive ? 9 : 8}
                      className="text-center p-4"
                    >
                      No expenses found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
