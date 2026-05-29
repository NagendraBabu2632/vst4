import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { HOUR_LABELS, energyTree, sumHourly, type EnergyTreeAsset, type EnergyTreeLine, type EnergyTreeUnit } from "@/data/energyTreeData";
import "./EnergyTreeTable.css";

type Row =
  | { kind: "unit"; depth: 0; id: string; name: string; hourly: number[]; expandable: true; parentId?: undefined }
  | { kind: "line"; depth: 1; id: string; name: string; hourly: number[]; expandable: true; parentId: string }
  | { kind: "asset"; depth: 2; id: string; name: string; hourly: number[]; expandable: false; parentId: string };

interface PreparedUnit extends EnergyTreeUnit {
  hourly: number[];
  preparedLines: (EnergyTreeLine & { hourly: number[] })[];
}

function prepare(tree: EnergyTreeUnit[]): PreparedUnit[] {
  return tree.map((unit) => {
    const preparedLines = unit.lines.map((line) => ({
      ...line,
      hourly: sumHourly(line.assets),
    }));
    return { ...unit, preparedLines, hourly: sumHourly(preparedLines) };
  });
}

const EnergyTreeTable = () => {
  const data = useMemo(() => prepare(energyTree), []);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(data.map((u) => u.id)));

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    for (const unit of data) {
      out.push({ kind: "unit", depth: 0, id: unit.id, name: unit.name, hourly: unit.hourly, expandable: true });
      if (!expanded.has(unit.id)) continue;
      for (const line of unit.preparedLines) {
        out.push({ kind: "line", depth: 1, id: line.id, name: line.name, hourly: line.hourly, expandable: true, parentId: unit.id });
        if (!expanded.has(line.id)) continue;
        for (const asset of line.assets as EnergyTreeAsset[]) {
          out.push({ kind: "asset", depth: 2, id: asset.id, name: asset.name, hourly: asset.hourly, expandable: false, parentId: line.id });
        }
      }
    }
    return out;
  }, [data, expanded]);

  const fmt = (v: number) => v.toFixed(1);

  return (
    <div className="energy-tree-wrap">
      <div className="energy-tree-scroll">
        <table className="energy-tree-table">
          <thead>
            <tr>
              <th className="energy-tree-th energy-tree-first-col">Item</th>
              {HOUR_LABELS.map((h) => (
                <th key={h} className="energy-tree-th energy-tree-th-hour">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isOpen = expanded.has(row.id);
              return (
                <tr key={row.id} className={`energy-tree-row energy-tree-row--${row.kind}`}>
                  <td className="energy-tree-td energy-tree-first-col">
                    <div className="energy-tree-item" style={{ paddingLeft: `${row.depth * 18}px` }}>
                      {row.expandable ? (
                        <button
                          type="button"
                          onClick={() => toggle(row.id)}
                          className={`energy-tree-caret${isOpen ? " is-open" : ""}`}
                          aria-label={isOpen ? "Collapse" : "Expand"}
                        >
                          <ChevronRight />
                        </button>
                      ) : (
                        <span className="energy-tree-caret energy-tree-caret--placeholder" />
                      )}
                      <span className="energy-tree-name">{row.name}</span>
                    </div>
                  </td>
                  {row.hourly.map((v, i) => (
                    <td key={i} className="energy-tree-td energy-tree-td-hour">{fmt(v)}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default EnergyTreeTable;
