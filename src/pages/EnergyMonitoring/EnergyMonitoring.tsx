import './EnergyMonitoring.css';
import { useMemo, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import AssetFilter from "@/components/AssetFilter";
import { energyTrendData, equipmentEnergyData } from "@/data/mockData";
import { motion } from "framer-motion";
import Dropdown from "@/components/Dropdown";
import { Activity, AreaChart as AreaIcon, BarChart3, TrendingUp } from "lucide-react";
import { EnergyTrendComposedChart, type EnergyChartMode, type EnergyChartType } from "@/components/charts/ComposedChart";
import { AssetEnergyBarChart } from "@/components/charts/BarChart";

type PeriodOption = "today" | "yesterday" | "7days" | "30days" | "month";

const periodLabels: Record<PeriodOption, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7days": "Last 7 Days",
  "30days": "Last 30 Days",
  month: "This Month",
};

const EnergyMonitoring = () => {
  const [period, setPeriod] = useState<PeriodOption>("today");
  const [shift, setShift] = useState<string>("All Shifts");
  const [chartMode, setChartMode] = useState<EnergyChartMode>("consumption");
  const [chartType, setChartType] = useState<EnergyChartType>("bar");

  const visibleData = useMemo(() => {
    switch (period) {
      case "today":
      case "yesterday":
        return energyTrendData.slice(0, 24);
      case "7days":
        return energyTrendData.slice(0, 48);
      case "30days":
      case "month":
      default:
        return energyTrendData;
    }
  }, [period]);

  const dataKey = chartMode === "consumption" ? "actual" : "cost";

  const kpiSummary = useMemo(() => {
    const values = visibleData.map((d) => (d as unknown as Record<string, number>)[dataKey]);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const total = values.reduce((s, v) => s + v, 0);
    const avg = total / values.length;
    return { min, max, total, avg };
  }, [visibleData, dataKey]);

  const fmt = (v: number) =>
    chartMode === "consumption" ? `${v.toFixed(1)} kWh` : `₹${Math.round(v).toLocaleString()}`;

  const assetBarData = useMemo(
    () =>
      [...equipmentEnergyData]
        .sort((a, b) => b.consumption - a.consumption)
        .map((eq) => ({ name: eq.equipment, consumption: eq.consumption, cost: eq.cost })),
    [],
  );

  const showShiftBands = visibleData.length === 24;

  const chartTypeButtons: { type: EnergyChartType; icon: typeof Activity; label: string }[] = [
    { type: "line", icon: Activity, label: "Line" },
    { type: "area", icon: AreaIcon, label: "Area" },
    { type: "bar", icon: BarChart3, label: "Bar + Trend" },
  ];

  const kpiTiles = [
    { label: "MIN", value: kpiSummary.min, accent: "var(--success)" },
    { label: "MAX", value: kpiSummary.max, accent: "var(--critical)" },
    { label: "AVERAGE", value: kpiSummary.avg, accent: "var(--info)" },
    { label: "TOTAL", value: kpiSummary.total, accent: "var(--chart-grid)" },
  ];

  return (
    <DashboardLayout title="Energy Monitoring & Efficiency">
      <div className="energy-topbar">
        <AssetFilter />
        <div className="energy-topbar-right">
          <div className="energy-field">
            <label className="energy-field-label">Period</label>
            <Dropdown
              value={period}
              onValueChange={(v) => setPeriod(v as PeriodOption)}
              triggerClassName="w-[150px]"
              options={(Object.keys(periodLabels) as PeriodOption[]).map((k) => ({
                value: k,
                label: periodLabels[k],
              }))}
            />
          </div>
          <div className="energy-field">
            <label className="energy-field-label">Shift</label>
            <Dropdown
              value={shift}
              onValueChange={setShift}
              triggerClassName="w-[140px]"
              options={["All Shifts", "Shift A", "Shift B", "Shift C"]}
            />
          </div>
        </div>
      </div>

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="chart-container">
        <div className="energy-chart-head">
          <h3 className="energy-chart-title">Energy Consumption Trend</h3>
          <div className="energy-chart-controls">
            <div className="energy-iconpill">
              {chartTypeButtons.map((b) => {
                const Icon = b.icon;
                const active = chartType === b.type;
                return (
                  <button
                    key={b.type}
                    onClick={() => setChartType(b.type)}
                    aria-label={b.label}
                    title={b.label}
                    className={active ? "is-active" : ""}
                  >
                    <Icon />
                  </button>
                );
              })}
            </div>
            <div className="energy-modepill">
              <button onClick={() => setChartMode("consumption")} className={chartMode === "consumption" ? "is-active" : ""}>Consumption</button>
              <button onClick={() => setChartMode("cost")} className={chartMode === "cost" ? "is-active" : ""}>Cost</button>
            </div>
          </div>
        </div>

        <div className="energy-kpi-grid">
          {kpiTiles.map((t) => (
            <div key={t.label} className="energy-kpi-tile" style={{ borderLeftColor: t.accent }}>
              <div className="energy-kpi-tile-label">{t.label}</div>
              <div className="energy-kpi-tile-value">{fmt(t.value)}</div>
            </div>
          ))}
        </div>

        <EnergyTrendComposedChart
          data={visibleData}
          mode={chartMode}
          chartType={chartType}
          showShiftBands={showShiftBands}
          fmt={fmt}
        />
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="chart-container">
        <div className="energy-asset-head">
          <h3 className="energy-chart-title">
            Asset-wise Energy {chartMode === "consumption" ? "Consumption (kWh)" : "Cost (₹)"}
          </h3>
          <div className="energy-asset-meta">
            <TrendingUp />
            Sorted by usage
          </div>
        </div>
        <AssetEnergyBarChart data={assetBarData} mode={chartMode} />
      </motion.div>
    </DashboardLayout>
  );
};

export default EnergyMonitoring;
