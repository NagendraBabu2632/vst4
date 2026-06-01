import './LineChart.css';
import '../tooltip.css';
import { useMemo, useRef, useState, useCallback, type ReactElement } from "react";
import * as d3 from "d3";
import { useChartSize } from "../useChartSize";

const gridStroke = "hsl(220, 14%, 22%)";
const axisStroke = "hsl(215, 15%, 55%)";

export interface SPCLineConfig {
  title: string;
  dataKey: string;
  lineColor: string;
  target: number;
  lsl: number;
  usl: number;
  lcl: number;
  ucl: number;
  /** Optional outer (critical) spec limits — render an extra 3rd boundary band beyond USL/LSL. */
  usl2?: number;
  lsl2?: number;
  unit: string;
  yDomain: [number, number];
}

interface SPCTimeseriesChartProps {
  data: any[];
  config: SPCLineConfig;
  xAxisMode: "sample" | "time";
  showLimits: boolean;
  showSPCRules: boolean;
  avg: number;
  /** Kept for API compatibility; not used (D3 has built-in tooltip). */
  tooltip?: ReactElement;
  timeTickFormatter: (v: string) => string;
}

const HEIGHT = 320;
const MARGIN = { top: 10, right: 75, bottom: 28, left: 40 };

export const SPCTimeseriesChart = ({
  data, config, xAxisMode, showLimits, showSPCRules, avg, timeTickFormatter,
}: SPCTimeseriesChartProps) => {
  const { ref, width } = useChartSize(800);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const innerW = Math.max(20, width - MARGIN.left - MARGIN.right);
  const innerH = HEIGHT - MARGIN.top - MARGIN.bottom;

  const xField = xAxisMode === "time" ? "timestamp" : "time";

  const x = useMemo(
    () => d3.scalePoint<string>().domain(data.map((d) => String(d[xField]))).range([0, innerW]).padding(0.5),
    [data, xField, innerW]
  );
  const y = useMemo(
    () => d3.scaleLinear().domain(config.yDomain).range([innerH, 0]),
    [config.yDomain, innerH]
  );

  const line = useMemo(
    () => d3.line<any>()
      .x((d) => x(String(d[xField])) ?? 0)
      .y((d) => y(d[config.dataKey]))
      .curve(d3.curveMonotoneX),
    [x, y, xField, config.dataKey]
  );

  const xTicks = useMemo(() => {
    const step = Math.max(1, Math.floor(data.length / 8));
    return data.filter((_, i) => i % step === 0);
  }, [data]);
  const yTicks = y.ticks(6);

  const showTooltip = useCallback((e: React.MouseEvent, html: string) => {
    const tt = tooltipRef.current;
    if (!tt) return;
    tt.innerHTML = html;
    tt.classList.add("is-visible");
    tt.style.left = `${e.clientX + 12}px`;
    tt.style.top = `${e.clientY + 12}px`;
  }, []);
  const hideTooltip = useCallback(() => {
    tooltipRef.current?.classList.remove("is-visible");
    setHoverIdx(null);
  }, []);

  const formatTick = (v: string) => xAxisMode === "time" ? timeTickFormatter(v) : v;

  return (
    <div ref={ref} className="d3-line-wrap" style={{ width: "100%" }}>
      <svg width={width} height={HEIGHT}>
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {/* Grid */}
          {yTicks.map((t) => (
            <line key={`gy-${t}`} x1={0} x2={innerW} y1={y(t)} y2={y(t)} stroke={gridStroke} strokeDasharray="3 3" />
          ))}

          {/* SPC zones */}
          {showSPCRules && (() => {
            const yMax = config.yDomain[1];
            const yMin = config.yDomain[0];
            const usl2 = config.usl2 ?? yMax;
            const lsl2 = config.lsl2 ?? yMin;
            const hasOuter = config.usl2 !== undefined || config.lsl2 !== undefined;
            const critRed = "hsl(0, 80%, 45%)";
            const red = "hsl(0, 75%, 55%)";
            const yellow = "hsl(42, 95%, 55%)";
            const green = "hsl(145, 70%, 45%)";
            return (
              <>
                {/* Outer critical (beyond USL2 / LSL2) — deep red */}
                {hasOuter && (
                  <>
                    <rect x={0} y={y(yMax)} width={innerW} height={Math.max(0, y(usl2) - y(yMax))} fill={critRed} fillOpacity={0.32} />
                    <rect x={0} y={y(lsl2)} width={innerW} height={Math.max(0, y(yMin) - y(lsl2))} fill={critRed} fillOpacity={0.32} />
                  </>
                )}
                {/* Out of spec (USL2..USL or yMax..USL when no outer) — red */}
                <rect x={0} y={y(usl2)} width={innerW} height={Math.max(0, y(config.usl) - y(usl2))} fill={red} fillOpacity={0.28} />
                <rect x={0} y={y(config.lsl)} width={innerW} height={Math.max(0, y(lsl2) - y(config.lsl))} fill={red} fillOpacity={0.28} />
                {/* Warning (USL..UCL / LCL..LSL) — yellow */}
                <rect x={0} y={y(config.usl)} width={innerW} height={Math.max(0, y(config.ucl) - y(config.usl))} fill={yellow} fillOpacity={0.26} />
                <rect x={0} y={y(config.lcl)} width={innerW} height={Math.max(0, y(config.lsl) - y(config.lcl))} fill={yellow} fillOpacity={0.26} />
                {/* In control (UCL..LCL) — green */}
                <rect x={0} y={y(config.ucl)} width={innerW} height={Math.max(0, y(config.lcl) - y(config.ucl))} fill={green} fillOpacity={0.20} />
              </>
            );
          })()}

          {/* Reference lines */}
          {showLimits && [
            ...(config.usl2 !== undefined ? [{ v: config.usl2, color: "hsl(0, 80%, 45%)", label: "USL2", dash: "8 3" }] : []),
            { v: config.usl, color: "hsl(0, 85%, 60%)", label: "USL", dash: "6 3" },
            { v: config.ucl, color: "hsl(38, 95%, 55%)", label: "UCL", dash: undefined },
            { v: config.target, color: "hsl(210, 100%, 60%)", label: "Target", dash: "4 2" },
            { v: avg, color: "hsl(280, 80%, 65%)", label: `Avg ${avg}`, dash: "2 2" },
            { v: config.lcl, color: "hsl(38, 95%, 55%)", label: "LCL", dash: undefined },
            { v: config.lsl, color: "hsl(0, 85%, 60%)", label: "LSL", dash: "6 3" },
            ...(config.lsl2 !== undefined ? [{ v: config.lsl2, color: "hsl(0, 80%, 45%)", label: "LSL2", dash: "8 3" }] : []),
          ].map((r, i) => (
            <g key={i}>
              <line x1={0} x2={innerW} y1={y(r.v)} y2={y(r.v)} stroke={r.color} strokeWidth={2} strokeDasharray={r.dash} />
              <text x={innerW + 4} y={y(r.v)} dy={4} fill={r.color} fontSize={10}>{r.label}</text>
            </g>
          ))}

          {/* Line path */}
          <path d={line(data) ?? ""} fill="none" stroke={config.lineColor} strokeWidth={2} />

          {/* Dots + hover */}
          {data.map((d, i) => {
            const cx = x(String(d[xField])) ?? 0;
            const cy = y(d[config.dataKey]);
            const isHover = hoverIdx === i;
            return (
              <g key={i}>
                <circle cx={cx} cy={cy} r={isHover ? 5 : 2.5} fill={config.lineColor} stroke={isHover ? "hsl(var(--foreground))" : "none"} strokeWidth={isHover ? 2 : 0} />
                <rect
                  x={cx - 8} y={0} width={16} height={innerH}
                  fill="transparent"
                  onMouseEnter={(e) => {
                    setHoverIdx(i);
                    const ts = d.timestamp ? new Date(d.timestamp) : null;
                    const tsLabel = ts ? d3.timeFormat("%d %b %Y, %H:%M")(ts) : d.time;
                    showTooltip(e,
                      `<div class="d3-tt-name">${tsLabel}</div>` +
                      `<div>${config.title.split(" ")[0]}: <strong>${d[config.dataKey]} ${config.unit}</strong></div>`
                    );
                  }}
                  onMouseMove={(e) => showTooltip(e,
                    `<div class="d3-tt-name">${d.timestamp ? d3.timeFormat("%d %b %Y, %H:%M")(new Date(d.timestamp)) : d.time}</div>` +
                    `<div>${config.title.split(" ")[0]}: <strong>${d[config.dataKey]} ${config.unit}</strong></div>`
                  )}
                  onMouseLeave={hideTooltip}
                />
              </g>
            );
          })}

          {/* X axis */}
          <g transform={`translate(0,${innerH})`}>
            <line x1={0} x2={innerW} stroke={axisStroke} />
            {xTicks.map((d, i) => {
              const cx = x(String(d[xField])) ?? 0;
              return (
                <g key={i} transform={`translate(${cx},0)`}>
                  <line y2={4} stroke={axisStroke} />
                  <text y={16} textAnchor="middle" fill={axisStroke} fontSize={10}>{formatTick(String(d[xField]))}</text>
                </g>
              );
            })}
          </g>

          {/* Y axis */}
          <g>
            <line y1={0} y2={innerH} stroke={axisStroke} />
            {yTicks.map((t) => (
              <g key={t} transform={`translate(0,${y(t)})`}>
                <line x1={-4} stroke={axisStroke} />
                <text x={-8} dy={4} textAnchor="end" fill={axisStroke} fontSize={11}>{t}</text>
              </g>
            ))}
          </g>
        </g>
      </svg>
      <div ref={tooltipRef} className="d3-tooltip" />
    </div>
  );
};
