import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import ReportsPage from "@/pages/ReportsPage/ReportsPage";

export const Route = createFileRoute("/reports")({
  component: () => (
    <ProtectedRoute>
      <ReportsPage />
    </ProtectedRoute>
  ),
});
