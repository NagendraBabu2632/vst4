import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import ExecutiveSummary from "@/pages/ExecutiveSummary/ExecutiveSummary";

export const Route = createFileRoute("/")({
  component: () => (
    <ProtectedRoute>
      <ExecutiveSummary />
    </ProtectedRoute>
  ),
});
