import { lazy, Suspense } from "react";
import { Spinner } from "./components/Bits";
import { Navigate, Route, Routes } from "react-router-dom";
import { loadUser } from "./api/client";
import AppShell from "./components/AppShell";
import Advice from "./pages/Advice";
import Advisor from "./pages/Advisor";
import Expenses from "./pages/Expenses";
import Import from "./pages/Import";
import Login from "./pages/Login";
import Operations from "./pages/Operations";
import Settings from "./pages/Settings";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Money = lazy(() => import("./pages/Money"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Admin = lazy(() => import("./pages/Admin"));

function Protected() {
  return loadUser() ? <AppShell /> : <Navigate to="/login" replace />;
}

/** Разделы с прогнозом и советами есть только у группы B (полный функционал пилота). */
function BOnly({ children }: { children: React.ReactElement }) {
  return loadUser()?.group_type === "B" ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<Admin />} />
        <Route element={<Protected />}>
          <Route index element={<Dashboard />} />
          <Route path="money" element={<BOnly><Money /></BOnly>} />
          <Route path="operations" element={<Operations />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="expenses" element={<BOnly><Expenses /></BOnly>} />
          <Route path="advice" element={<BOnly><Advice /></BOnly>} />
          <Route path="advisor" element={<BOnly><Advisor /></BOnly>} />
          <Route path="import" element={<Import />} />
          <Route path="settings" element={<Settings />} />
          <Route path="bank" element={<Navigate to="/import" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
