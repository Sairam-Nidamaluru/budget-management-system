
import { BrowserRouter, Routes, Route } from "react-router-dom";

import AppLayout from "../components/layout/AppLayout";

import LoginPage from "../pages/Login/LoginPage";
import ExecutivePage from "../pages/Executive/ExecutivePage";
import ManagerPage from "../pages/Manager/ManagerPage";
import BudgetEntryPage from "../pages/BudgetEntry/BudgetEntryPage";
import BudgetRevisionPage from "../pages/BudgetRevision/BudgetRevisionPage";
import BudgetHistoryPage from "../pages/BudgetHistory/BudgetHistoryPage";
import ExpensesPage from "../pages/Expenses/ExpensesPage";

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<ExecutivePage />} />
          <Route path="/manager" element={<ManagerPage />} />
          <Route path="/budget-entry" element={<BudgetEntryPage />} />
          <Route path="/revision" element={<BudgetRevisionPage />} />
          <Route path="/history" element={<BudgetHistoryPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
