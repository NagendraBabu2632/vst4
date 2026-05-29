import { useMemo, useState } from "react";
import { ChevronRight, TrendingUp, X } from "lucide-react";
import { HOUR_LABELS, energyTree, sumHourly, type EnergyTreeAsset, type EnergyTreeLine, type EnergyTreeUnit } from "@/data/energyTreeData";
import "./EnergyTreeTable.css";

type Row =
  | { kind: "unit"; depth: 0; id: string; name: string; hourly: number[]; total: number; childCount: number; childLabel: string; expandable: true }
  | { kind: "line"; depth: 1; id: string; name: string; hourly: number[]; total: number; childCount: number; childLabel: string; expandable: true; parentId: string }
  | { kind: "asset"; depth: 2; id: string; name: string; hourly: number[]; total: number; expandable: false; parentId: string };

interface PreparedLine extends EnergyTreeLine { hourly: number[]; total: number }
interface PreparedUnit extends EnergyTreeUnit { hourly: number[]; total: number; preparedLines: PreparedLine[] }

const sumArr = (a: number[]) => +a.reduce((s, v) => s + v, 0).toFixed(1);

function prepare(tree: EnergyTreeUnit[]): PreparedUnit[] {
  return tree.map((unit) => {
    const preparedLines: PreparedLine[] = unit.lines.map((line) => {
      const h = sumHourly(line.assets);
      return { ...line, hourly: h, total: sumArr(h) };
    });
    const h = sumHourly(preparedLines);
    return { ...unit, preparedLines, hourly: h, total: sumArr(h) };
  });
}

const fmt = (v: number) => v.toFixed(1);

// Mini sparkline for asset rows
const Sparkline = ({ data, active }: { data: number[]; active: boolean }) => {
  const w = 64, h = 18;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg className="energy-tree-spark" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts} fill="none" stroke={active ? "var(--primary)" : "var(--muted-foreground)"} strokeWidth={1.25} />
    </svg>
  );
};

// Inline trend chart shown when an asset is selected
const AssetTrendChart = ({ asset, onClose }: { asset: EnergyTreeAsset; onClose: () => void }) => {
  const w = 760, h = 240;
  const m = { top: 16, right: 16, bottom: 32, left: 40 };
  const innerW = w - m.left - m.right;
  const innerH = h - m.top - m.bottom;
  const data = asset.hourly;
  const max = Math.max(...data) * 1.1 || 1;
  const min = 0;
  const xFor = (i: number) => (i / (data.length - 1)) * innerW;
  const yFor = (v: number) => innerH - ((v - min) / (max - min)) * innerH;
  const linePts = data.map((v, i) => `${xFor(i)},${yFor(v)}`).join(" ");
  const areaPts = `0,${innerH} ${linePts} ${innerW},${innerH}`;
  const yTicks = 4;
  const totalKwh = sumArr(data);
  const peakIdx = data.indexOf(Math.max(...data));

  return (
    <div className="energy-trend-panel">
      <div className="energy-trend-head">
        <div>
          <div className="energy-trend-eyebrow"><TrendingUp size={12} /> Asset Trend</div>
          <h4 className="energy-trend-title">{asset.name}</h4>
          <div className="energy-trend-meta">
            Total <strong>{fmt(totalKwh)} kWh</strong> · Peak <strong>{HOUR_LABELS[peakIdx]}</strong> ({fmt(data[peakIdx])} kWh)
          </div>
        </div>
        <button type="button" className="energy-trend-close" onClick={onClose} aria-label="Close trend">
          <X size={14} />
        </button>
      </div>
      <div className="energy-trend-chart-wrap">
        <svg width="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="energy-trend-svg">
          <defs>
            <linearGradient id="energyTrendFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g transform={`translate(${m.left},${m.top})`}>
            {Array.from({ length: yTicks + 1 }, (_, i) => {
              const v = (max / yTicks) * i;
              const y = yFor(v);
              return (
                <g key={i}>
                  <line x1={0} x2={innerW} y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 3" />
                  <text x={-8} y={y} dy={4} fontSize={10} textAnchor="end" fill="var(--muted-foreground)">{v.toFixed(0)}</text>
                </g>
              );
            })}
            <polygon points={areaPts} fill="url(#energyTrendFill)" />
            <polyline points={linePts} fill="none" stroke="var(--primary)" strokeWidth={2} />
            {data.map((v, i) => (
              <circle key={i} cx={xFor(i)} cy={yFor(v)} r={i === peakIdx ? 4 : 2.5} fill="var(--primary)">
                <title>{`${HOUR_LABELS[i]}: ${fmt(v)} kWh`}</title>
              </circle>
            ))}
            <line x1={0} x2={innerW} y1={innerH} y2={innerH} stroke="var(--border)" />
            {HOUR_LABELS.map((label, i) => {
              if (i % 3 !== 0) return null;
              return (
                <text key={i} x={xFor(i)} y={innerH + 16} fontSize={10} textAnchor="middle" fill="var(--muted-foreground)">
                  {label.split(" - ")[0]}
                </text>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
};

const EnergyTreeTable = () => {
  const data = useMemo(() => prepare(energyTree), []);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

  const selectedAsset = useMemo(() => {
    if (!selectedAssetId) return null;
    for (const u of energyTree) for (const l of u.lines) {
      const a = l.assets.find((x) => x.id === selectedAssetId);
      if (a) return a;
    }
    return null;
  }, [selectedAssetId]);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const unit of data) {
      const lineCount = unit.preparedLines.length;
      out.push({
        kind: "unit", depth: 0, id: unit.id, name: unit.name,
        hourly: unit.hourly, total: unit.total,
        childCount: lineCount, childLabel: `${lineCount} ${lineCount === 1 ? "Line" : "Lines"}`,
        expandable: true,
      });
      if (!expanded.has(unit.id)) continue;
      for (const line of unit.preparedLines) {
        const assetCount = line.assets.length;
        out.push({
          kind: "line", depth: 1, id: line.id, name: line.name,
          hourly: line.hourly, total: line.total,
          childCount: assetCount, childLabel: `${assetCount} ${assetCount === 1 ? "Asset" : "Assets"}`,
          expandable: true, parentId: unit.id,
        });
        if (!expanded.has(line.id)) continue;
        for (const asset of line.assets as EnergyTreeAsset[]) {
          out.push({
            kind: "asset", depth: 2, id: asset.id, name: asset.name,
            hourly: asset.hourly, total: sumArr(asset.hourly),
            expandable: false, parentId: line.id,
          });
        }
      }
    }
    return out;
  }, [data, expanded]);

  const maxTotal = Math.max(...data.map((u) => u.total), 1);

  return (
    <>
      <div className="energy-tree-wrap">
        <div className="energy-tree-scroll">
          <table className="energy-tree-table">
            <thead>
              <tr>
                <th className="energy-tree-th energy-tree-col-item">Item</th>
                <th className="energy-tree-th energy-tree-col-total">Total (kWh)</th>
                {HOUR_LABELS.map((h, i) => (
                  <th key={h} className={`energy-tree-th energy-tree-th-hour ${i % 2 === 0 ? "is-even" : "is-odd"}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isOpen = expanded.has(row.id);
                const isSelected = row.kind === "asset" && row.id === selectedAssetId;
                const pct = Math.min(100, (row.total / maxTotal) * 100);
                return (
                  <tr
                    key={row.id}
                    className={`energy-tree-row energy-tree-row--${row.kind}${isSelected ? " is-selected" : ""}`}
                    onClick={() => row.kind === "asset" && setSelectedAssetId(row.id)}
                  >
                    <td className="energy-tree-td energy-tree-col-item">
                      <div className="energy-tree-item" style={{ paddingLeft: `${row.depth * 18}px` }}>
                        {row.expandable ? (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggle(row.id); }}
                            className={`energy-tree-caret${isOpen ? " is-open" : ""}`}
                            aria-label={isOpen ? "Collapse" : "Expand"}
                          >
                            <ChevronRight />
                          </button>
                        ) : (
                          <span className="energy-tree-caret energy-tree-caret--placeholder" />
                        )}
                        <span className="energy-tree-name">{row.name}</span>
                        {row.expandable && (
                          <span className="energy-tree-badge">{row.childLabel}</span>
                        )}
                        {row.kind === "asset" && (
                          <span className="energy-tree-spark-wrap"><Sparkline data={row.hourly} active={isSelected} /></span>
                        )}
                      </div>
                    </td>
                    <td className="energy-tree-td energy-tree-col-total">
                      <div className="energy-tree-total">
                        <span className="energy-tree-total-val">{fmt(row.total)}</span>
                        <span className="energy-tree-total-bar" aria-hidden>
                          <span className="energy-tree-total-bar-fill" style={{ width: `${pct}%` }} />
                        </span>
                      </div>
                    </td>
                    {row.hourly.map((v, i) => (
                      <td key={i} className={`energy-tree-td energy-tree-td-hour ${i % 2 === 0 ? "is-even" : "is-odd"}`}>
                        {fmt(v)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {selectedAsset && (
        <AssetTrendChart asset={selectedAsset} onClose={() => setSelectedAssetId(null)} />
      )}
    </>
  );
};

export default EnergyTreeTable;
