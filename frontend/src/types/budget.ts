
export type Quarter = "Q1" | "Q2" | "Q3" | "Q4";

export type BudgetStatus =
  | "Draft"
  | "Submitted"
  | "Approved"
  | "Rejected";

export type BudgetVersionType = "Original" | "Revision";

export type ExpenseStatus =
  | "Pending"
  | "Approved"
  | "Rejected";

export interface QuarterlyBudget {
  Q1: number;
  Q2: number;
  Q3: number;
  Q4: number;
}

export interface BudgetCategory {
  id: number;
  name: string;
  description?: string;
  quarters: QuarterlyBudget;
}

export interface Department {
  id: number;
  name: string;
  manager: string;
}

export interface DepartmentBudget {
  id: number;
  departmentId: number;
  departmentName: string;
  manager: string;
  financialYear: string;
  categories: BudgetCategory[];
  originalBudget: number;
  expenses: number;
  quarters: QuarterlyBudget;
  status: BudgetStatus;
}

export interface BudgetVersion {
  id: number;
  departmentId: number;
  departmentName: string;
  version: number;
  type: BudgetVersionType;
  financialYear: string;
  date: string;
  totalBudget: number;
  previousBudget: number;
  changeAmount: number;
  status: BudgetStatus;
}

export interface BudgetSummary {
  totalBudget: number;
  totalExpenses: number;
  remainingBudget: number;
  departmentCount: number;
}

export interface Expense {
  id: number;
  departmentId: number;
  departmentName: string;
  category: string;
  description: string;
  amount: number;
  quarter: Quarter;
  expenseDate: string;
  vendor: string;
  status: ExpenseStatus;
  createdAt: string;
}
