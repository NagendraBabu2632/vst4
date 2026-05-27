import { createFileRoute } from "@tanstack/react-router";
import ProtectedRoute from "@/components/ProtectedRoute";
import EnergyMonitoring from "@/pages/EnergyMonitoring/EnergyMonitoring";

export const Route = createFileRoute("/energy")({
  component: () => (
    <ProtectedRoute>
      <EnergyMonitoring />
    </ProtectedRoute>
  ),
});
