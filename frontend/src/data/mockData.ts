
import type {
  Department,
  DepartmentBudget,
  BudgetVersion,
} from "../types/budget";

export const departments: Department[] = [
  {
    id: 1,
    name: "Engineering",
    manager: "Rahul Sharma",
  },
  {
    id: 2,
    name: "Operations",
    manager: "Priya Reddy",
  },
  {
    id: 3,
    name: "Marketing",
    manager: "Arjun Kumar",
  },
  {
    id: 4,
    name: "Human Resources",
    manager: "Sneha Rao",
  },
];

export const departmentBudgets: DepartmentBudget[] = [
  {
    id: 1,
    departmentId: 1,
    departmentName: "Engineering",
    manager: "Rahul Sharma",
    financialYear: "2026-2027",

    categories: [
      {
        id: 1,
        name: "Software Licenses",
        description: "Azure, Copilot, Power BI, Office 365, Jira",
        quarters: {
          Q1: 100000,
          Q2: 100000,
          Q3: 100000,
          Q4: 100000,
        },
      },
      {
        id: 2,
        name: "Database Maintenance",
        description: "Database support and maintenance",
        quarters: {
          Q1: 50000,
          Q2: 50000,
          Q3: 50000,
          Q4: 50000,
        },
      },
      {
        id: 3,
        name: "External Vendors",
        description: "Third-party services",
        quarters: {
          Q1: 150000,
          Q2: 150000,
          Q3: 150000,
          Q4: 150000,
        },
      },
    ],

    originalBudget: 1200000,
    expenses: 420000,

    quarters: {
      Q1: 300000,
      Q2: 300000,
      Q3: 300000,
      Q4: 300000,
    },

    status: "Approved",
  },

  {
    id: 2,
    departmentId: 2,
    departmentName: "Operations",
    manager: "Priya Reddy",
    financialYear: "2026-2027",

    categories: [
      {
        id: 4,
        name: "Software Licenses",
        quarters: {
          Q1: 75000,
          Q2: 75000,
          Q3: 75000,
          Q4: 75000,
        },
      },
      {
        id: 5,
        name: "Infrastructure",
        quarters: {
          Q1: 150000,
          Q2: 150000,
          Q3: 150000,
          Q4: 150000,
        },
      },
    ],

    originalBudget: 900000,
    expenses: 280000,

    quarters: {
      Q1: 225000,
      Q2: 225000,
      Q3: 225000,
      Q4: 225000,
    },

    status: "Approved",
  },

  {
    id: 3,
    departmentId: 3,
    departmentName: "Marketing",
    manager: "Arjun Kumar",
    financialYear: "2026-2027",

    categories: [
      {
        id: 6,
        name: "External Vendors",
        quarters: {
          Q1: 100000,
          Q2: 100000,
          Q3: 100000,
          Q4: 100000,
        },
      },
      {
        id: 7,
        name: "Software Licenses",
        quarters: {
          Q1: 75000,
          Q2: 75000,
          Q3: 75000,
          Q4: 75000,
        },
      },
    ],

    originalBudget: 700000,
    expenses: 210000,

    quarters: {
      Q1: 175000,
      Q2: 175000,
      Q3: 175000,
      Q4: 175000,
    },

    status: "Approved",
  },

  {
    id: 4,
    departmentId: 4,
    departmentName: "Human Resources",
    manager: "Sneha Rao",
    financialYear: "2026-2027",

    categories: [
      {
        id: 8,
        name: "Software Licenses",
        quarters: {
          Q1: 50000,
          Q2: 50000,
          Q3: 50000,
          Q4: 50000,
        },
      },
      {
        id: 9,
        name: "Headcount",
        quarters: {
          Q1: 75000,
          Q2: 75000,
          Q3: 75000,
          Q4: 75000,
        },
      },
    ],

    originalBudget: 500000,
    expenses: 150000,

    quarters: {
      Q1: 125000,
      Q2: 125000,
      Q3: 125000,
      Q4: 125000,
    },

    status: "Approved",
  },
];

export const budgetVersions: BudgetVersion[] = [
  {
    id: 1,
    departmentId: 1,
    departmentName: "Engineering",
    version: 1,
    type: "Original",
    financialYear: "2026-2027",
    date: "2026-04-01",
    totalBudget: 1200000,
    previousBudget: 0,
    changeAmount: 0,
    status: "Approved",
  },
  {
    id: 2,
    departmentId: 1,
    departmentName: "Engineering",
    version: 2,
    type: "Revision",
    financialYear: "2026-2027",
    date: "2026-07-01",
    totalBudget: 1250000,
    previousBudget: 1200000,
    changeAmount: 50000,
    status: "Approved",
  },
  {
    id: 3,
    departmentId: 2,
    departmentName: "Operations",
    version: 1,
    type: "Original",
    financialYear: "2026-2027",
    date: "2026-04-01",
    totalBudget: 900000,
    previousBudget: 0,
    changeAmount: 0,
    status: "Approved",
  },
  {
    id: 4,
    departmentId: 3,
    departmentName: "Marketing",
    version: 1,
    type: "Original",
    financialYear: "2026-2027",
    date: "2026-04-01",
    totalBudget: 700000,
    previousBudget: 0,
    changeAmount: 0,
    status: "Approved",
  },
  {
    id: 5,
    departmentId: 4,
    departmentName: "Human Resources",
    version: 1,
    type: "Original",
    financialYear: "2026-2027",
    date: "2026-04-01",
    totalBudget: 500000,
    previousBudget: 0,
    changeAmount: 0,
    status: "Approved",
  },
];
