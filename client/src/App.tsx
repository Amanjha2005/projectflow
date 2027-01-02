import { Navigate, Route, Routes } from "react-router";
import Dashboard from "./pages/Dashboard.tsx";
import Landing from "./pages/Landing.tsx";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
