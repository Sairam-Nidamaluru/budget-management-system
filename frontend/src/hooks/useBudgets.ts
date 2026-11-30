
import { useCallback, useEffect, useState } from "react";

import { api } from "../services/api";
import type { DepartmentBudget } from "../types/budget";

interface UseBudgetsResult {
  budgets: DepartmentBudget[];
  loading: boolean;
  error: string;
  refreshBudgets: () => Promise<void>;
}

export default function useBudgets(): UseBudgetsResult {
  const [budgets, setBudgets] = useState<DepartmentBudget[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refreshBudgets = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get<DepartmentBudget[]>("/budgets");
      setBudgets(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to fetch budgets."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBudgets();
  }, [refreshBudgets]);

  return {
    budgets,
    loading,
    error,
    refreshBudgets,
  };
}
