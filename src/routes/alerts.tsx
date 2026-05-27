import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import AlertsPage from "@/pages/AlertsPage/AlertsPage";

export const Route = createFileRoute("/alerts")({
  component: () => (
    <ProtectedRoute>
      <AlertsPage />
    </ProtectedRoute>
  ),
});
