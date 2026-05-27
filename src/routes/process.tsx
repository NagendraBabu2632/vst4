import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import ProcessAnalysis from "@/pages/ProcessAnalysis/ProcessAnalysis";

export const Route = createFileRoute("/process")({
  component: () => (
    <ProtectedRoute>
      <ProcessAnalysis />
    </ProtectedRoute>
  ),
});
