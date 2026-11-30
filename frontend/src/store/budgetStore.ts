
import { create } from "zustand";

interface BudgetStore {
  selectedDepartmentId: number;
  financialYear: string;
  setSelectedDepartmentId: (id: number) => void;
  setFinancialYear: (year: string) => void;
}

const useBudgetStore = create<BudgetStore>((set) => ({
  selectedDepartmentId: 1,
  financialYear: "2026-2027",

  setSelectedDepartmentId: (id) =>
    set({ selectedDepartmentId: id }),

  setFinancialYear: (year) =>
    set({ financialYear: year }),
}));

export default useBudgetStore;
