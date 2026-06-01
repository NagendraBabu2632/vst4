import './SettingsPage.css';
import { useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { motion } from "framer-motion";
import { Bell, Gauge, Package, Upload, Plus, Trash2, Pencil, IndianRupee, FlaskConical, History, Download, Zap, CalendarIcon, AlertTriangle, Mail, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { energyTree } from "@/data/energyTreeData";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Dropdown from "@/components/Dropdown";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { toast } from "sonner";

const families = ["Family A", "Family B", "Family C", "Family D", "Family E"];
const parameters = ["Moisture S1", "Moisture S2", "Moisture S3", "Moisture S4"];
const quarters = ["Q1 (Jan–Mar)", "Q2 (Apr–Jun)", "Q3 (Jul–Sep)", "Q4 (Oct–Dec)"];
const currentYear = new Date().getFullYear();
const years = [currentYear - 1, currentYear, currentYear + 1];

interface MoistureSpec { family: string; year: number; quarter: string; lsl: number; usl: number; target: number; updatedAt: string; }
type TariffType = "Fixed" | "Slab-based" | "ToD";
interface ToDSlot { label: "Peak" | "Off-Peak"; startTime: string; endTime: string; rate: number; }
interface TariffEntry { id: string; type: TariffType; rate: number; fixedCharges: number; startDate: Date; endDate?: Date; todSlots?: ToDSlot[]; }

const SettingsPage = () => {
  const [skuList, setSkuList] = useState(["Family A", "Family B", "Family C", "Family D", "Family E"]);
  const [newSku, setNewSku] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tariffs, setTariffs] = useState<TariffEntry[]>([
    { id: "T-001", type: "Fixed", rate: 8.0, fixedCharges: 1500, startDate: new Date(currentYear, 0, 1), endDate: undefined },
  ]);
  const [tariffType, setTariffType] = useState<TariffType>("Fixed");
  const [tariffRate, setTariffRate] = useState<string>("8.0");
  const [tariffFixed, setTariffFixed] = useState<string>("1500");
  const [tariffStart, setTariffStart] = useState<Date | undefined>(new Date());
  const [tariffEnd, setTariffEnd] = useState<Date | undefined>();
  const [tariffStartOpen, setTariffStartOpen] = useState(false);
  const [tariffEndOpen, setTariffEndOpen] = useState(false);

  const [todSlots, setTodSlots] = useState<ToDSlot[]>([
    { label: "Peak", startTime: "18:00", endTime: "22:00", rate: 10.0 },
    { label: "Off-Peak", startTime: "22:00", endTime: "06:00", rate: 6.0 },
  ]);

  const updateSlot = (idx: number, patch: Partial<ToDSlot>) => {
    setTodSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const toMinutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
  const expandRange = (start: string, end: string): Array<[number, number]> => {
    const s = toMinutes(start); const e = toMinutes(end);
    if (s === e) return [];
    if (e > s) return [[s, e]];
    return [[s, 1440], [0, e]];
  };

  const validateToD = (): string | null => {
    for (const s of todSlots) {
      if (!s.startTime || !s.endTime) return "Each slot needs start and end time";
      if (isNaN(s.rate) || s.rate <= 0) return `${s.label} rate must be greater than 0`;
    }
    const ranges: Array<{ label: string; range: [number, number] }> = [];
    todSlots.forEach((s) => { expandRange(s.startTime, s.endTime).forEach((r) => ranges.push({ label: s.label, range: r })); });
    for (let i = 0; i < ranges.length; i++) {
      for (let j = i + 1; j < ranges.length; j++) {
        const [a1, a2] = ranges[i].range; const [b1, b2] = ranges[j].range;
        if (a1 < b2 && b1 < a2) return `Time ranges overlap between ${ranges[i].label} and ${ranges[j].label}`;
      }
    }
    const peak = todSlots.find((s) => s.label === "Peak");
    const off = todSlots.find((s) => s.label === "Off-Peak");
    if (peak && off && peak.rate <= off.rate) return "Peak rate must be higher than Off-Peak rate";
    return null;
  };

  const addTariff = () => {
    const fixed = parseFloat(tariffFixed);
    if (!tariffStart || isNaN(fixed)) { toast.error("Please complete all tariff fields"); return; }
    let entry: TariffEntry;
    if (tariffType === "ToD") {
      const err = validateToD();
      if (err) { toast.error(err); return; }
      const avgRate = todSlots.reduce((sum, s) => sum + s.rate, 0) / todSlots.length;
      entry = { id: `T-${String(tariffs.length + 1).padStart(3, "0")}`, type: "ToD", rate: avgRate, fixedCharges: fixed, startDate: tariffStart, endDate: tariffEnd, todSlots: todSlots.map((s) => ({ ...s })) };
    } else {
      const rate = parseFloat(tariffRate);
      if (isNaN(rate)) { toast.error("Please enter a valid rate"); return; }
      entry = { id: `T-${String(tariffs.length + 1).padStart(3, "0")}`, type: tariffType, rate, fixedCharges: fixed, startDate: tariffStart, endDate: tariffEnd };
    }
    setTariffs([...tariffs, entry]);
    toast.success("Tariff added");
  };

  const deleteTariff = (id: string) => { setTariffs(tariffs.filter((t) => t.id !== id)); toast.info("Tariff removed"); };

  const [specs, setSpecs] = useState<MoistureSpec[]>([
    { family: "Family A", year: currentYear, quarter: "Q1 (Jan–Mar)", lsl: 11.0, usl: 14.0, target: 12.5, updatedAt: new Date().toISOString().slice(0, 10) },
    { family: "Family A", year: currentYear, quarter: "Q2 (Apr–Jun)", lsl: 11.2, usl: 13.8, target: 12.5, updatedAt: new Date().toISOString().slice(0, 10) },
    { family: "Family B", year: currentYear, quarter: "Q1 (Jan–Mar)", lsl: 10.5, usl: 13.5, target: 12.0, updatedAt: new Date().toISOString().slice(0, 10) },
  ]);
  const [specParameter, setSpecParameter] = useState(parameters[0]);
  const [specFamily, setSpecFamily] = useState("Family A");
  const [specYear, setSpecYear] = useState<number>(currentYear);
  const [specQuarter, setSpecQuarter] = useState(quarters[0]);
  const [specLsl, setSpecLsl] = useState("11.0");
  const [specUsl, setSpecUsl] = useState("14.0");
  const [specTarget, setSpecTarget] = useState("12.5");

  const currentSpec = specs.find((s) => s.family === specFamily && s.year === specYear && s.quarter === specQuarter);

  const saveSpec = () => {
    const lsl = parseFloat(specLsl); const usl = parseFloat(specUsl); const target = parseFloat(specTarget);
    if (isNaN(lsl) || isNaN(usl) || isNaN(target)) { toast.error("Enter valid numeric values"); return; }
    if (lsl >= usl) { toast.error("LSL must be less than USL"); return; }
    const updatedAt = new Date().toISOString().slice(0, 10);
    setSpecs((prev) => {
      const filtered = prev.filter((s) => !(s.family === specFamily && s.year === specYear && s.quarter === specQuarter));
      return [...filtered, { family: specFamily, year: specYear, quarter: specQuarter, lsl, usl, target, updatedAt }];
    });
    toast.success(`Spec saved for ${specFamily} · ${specQuarter} ${specYear}`);
  };

  const loadSpec = () => {
    if (currentSpec) { setSpecLsl(String(currentSpec.lsl)); setSpecUsl(String(currentSpec.usl)); setSpecTarget(String(currentSpec.target)); }
  };

  const addSku = () => {
    const trimmed = newSku.trim(); if (!trimmed) return;
    setSkuList([...skuList, trimmed]); setNewSku(""); toast.success(`Added "${trimmed}"`);
  };
  const deleteSku = (index: number) => { setSkuList(skuList.filter((_, i) => i !== index)); toast.info("Family removed"); };
  const startEdit = (index: number) => { setEditingIndex(index); setEditValue(skuList[index]); };
  const saveEdit = () => {
    if (editingIndex === null) return;
    const updated = [...skuList]; updated[editingIndex] = editValue.trim();
    setSkuList(updated); setEditingIndex(null); toast.success("Family updated");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["csv", "xlsx", "xls"].includes(ext || "")) { toast.error("Please upload a CSV or Excel file"); return; }
    toast.success(`"${file.name}" uploaded successfully`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <DashboardLayout title="Settings">
      <div className="settings-page">
        <Tabs defaultValue="sku">
          <TabsList className="settings-tabs-list">
            <TabsTrigger value="sku">Family</TabsTrigger>
            <TabsTrigger value="tariff">Tariff</TabsTrigger>
            <TabsTrigger value="moisture-specs">Moisture Specs</TabsTrigger>
            <TabsTrigger value="process">Process Params</TabsTrigger>
            <TabsTrigger value="upload">Production Upload</TabsTrigger>
            <TabsTrigger value="ec-losses">Electricity Consumption Losses</TabsTrigger>
            <TabsTrigger value="alerts">Alert Configurator</TabsTrigger>
          </TabsList>

          <TabsContent value="sku">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><Package /><h3 className="settings-section-title">Family Configuration</h3></div>
              <Separator />
              <div className="settings-add-row">
                <Input placeholder="New family name" value={newSku} onChange={(e) => setNewSku(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addSku()} />
                <Button onClick={addSku} size="sm"><Plus />Add</Button>
              </div>
              <div className="settings-sku-list">
                {skuList.map((sku, i) => (
                  <div key={i} className="settings-sku-row">
                    {editingIndex === i ? (
                      <div className="settings-sku-edit">
                        <Input value={editValue} onChange={(e) => setEditValue(e.target.value)} className="h-8" onKeyDown={(e) => e.key === "Enter" && saveEdit()} />
                        <Button size="sm" variant="outline" onClick={saveEdit}>Save</Button>
                      </div>
                    ) : (
                      <>
                        <span className="settings-sku-name">{sku}</span>
                        <div className="settings-sku-actions">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(i)}><Pencil /></Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" style={{ color: "var(--destructive)" }} onClick={() => deleteSku(i)}><Trash2 /></Button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="tariff">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><IndianRupee /><h3 className="settings-section-title">Tariff Settings</h3></div>
              <p className="settings-section-desc">Tariff is used for cost calculations across Energy dashboards and reports.</p>
              <Separator />

              <div className="settings-grid-3">
                <div className="settings-field">
                  <Label className="text-xs">Tariff Type</Label>
                  <Dropdown
                    value={tariffType}
                    onValueChange={(v) => setTariffType(v as TariffType)}
                    options={[
                      { value: "Fixed", label: "Fixed" },
                      { value: "Slab-based", label: "Slab-Based" },
                      { value: "ToD", label: "Time-of-Day (ToD)" },
                    ]}
                  />
                </div>
                {tariffType !== "ToD" && (
                  <div className="settings-field">
                    <Label className="text-xs">Rate (₹ per kWh)</Label>
                    <Input type="number" step="0.01" value={tariffRate} onChange={(e) => setTariffRate(e.target.value)} />
                  </div>
                )}
                <div className="settings-field">
                  <Label className="text-xs">Fixed Charges (₹)</Label>
                  <Input type="number" step="1" value={tariffFixed} onChange={(e) => setTariffFixed(e.target.value)} />
                </div>
                <div className="settings-field">
                  <Label className="text-xs">Effective Start Date</Label>
                  <Popover open={tariffStartOpen} onOpenChange={setTariffStartOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="h-9 text-sm" style={{ width: "100%", justifyContent: "flex-start", gap: 8 }}>
                        <CalendarIcon style={{ width: 16, height: 16, color: "var(--muted-foreground)" }} />
                        {tariffStart ? format(tariffStart, "dd MMM yyyy") : "Pick date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={tariffStart} onSelect={(d) => { if (d) { setTariffStart(d); setTariffStartOpen(false); } }} initialFocus className="p-3 pointer-events-auto" />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="settings-field">
                  <Label className="text-xs">Effective End Date <span style={{ color: "var(--muted-foreground)" }}>(optional)</span></Label>
                  <Popover open={tariffEndOpen} onOpenChange={setTariffEndOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" className="h-9 text-sm" style={{ width: "100%", justifyContent: "flex-start", gap: 8 }}>
                        <CalendarIcon style={{ width: 16, height: 16, color: "var(--muted-foreground)" }} />
                        {tariffEnd ? format(tariffEnd, "dd MMM yyyy") : "No end date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar mode="single" selected={tariffEnd} onSelect={(d) => { setTariffEnd(d); setTariffEndOpen(false); }} initialFocus className="p-3 pointer-events-auto" />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="settings-field-flex-end">
                  <Button onClick={addTariff} className="h-9 gap-1"><Plus />Add Tariff</Button>
                </div>
              </div>

              {tariffType === "ToD" && (
                <div className="settings-tod-card">
                  <div className="settings-tod-head">
                    <div>
                      <h4 className="settings-tod-title">ToD Charges Configuration</h4>
                      <p className="settings-tod-hint">Define rate per slot. Peak rate must be higher than Off-Peak. Time ranges cannot overlap.</p>
                    </div>
                  </div>
                  <div className="settings-tod-slots">
                    {todSlots.map((slot, idx) => (
                      <div key={slot.label} className="settings-tod-slot">
                        <div className="settings-tod-slot-field">
                          <Label className="settings-tod-slot-label">Slot</Label>
                          <div className="settings-tod-slot-pill">
                            <Badge variant="outline" className={slot.label === "Peak" ? "settings-badge-peak" : "settings-badge-offpeak"} style={{ fontSize: 11 }}>
                              {slot.label} Hours
                            </Badge>
                          </div>
                        </div>
                        <div className="settings-tod-slot-field">
                          <Label className="text-xs">Start Time</Label>
                          <Input type="time" value={slot.startTime} onChange={(e) => updateSlot(idx, { startTime: e.target.value })} />
                        </div>
                        <div className="settings-tod-slot-field">
                          <Label className="text-xs">End Time</Label>
                          <Input type="time" value={slot.endTime} onChange={(e) => updateSlot(idx, { endTime: e.target.value })} />
                        </div>
                        <div className="settings-tod-slot-field">
                          <Label className="text-xs">Rate (₹ per kWh)</Label>
                          <Input type="number" step="0.01" value={slot.rate} onChange={(e) => updateSlot(idx, { rate: parseFloat(e.target.value) || 0 })} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              <div className="settings-section" style={{ gap: "0.5rem" }}>
                <h4 className="settings-history-head"><History /> Tariff History</h4>
                <div className="settings-table-wrap">
                  <table className="settings-table">
                    <thead>
                      <tr>
                        <th className="text-left">ID</th>
                        <th className="text-left">Type</th>
                        <th className="text-right">Rate (₹/kWh)</th>
                        <th className="text-right">Fixed (₹)</th>
                        <th className="text-left">Start</th>
                        <th className="text-left">End</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {tariffs.map((t) => (
                        <tr key={t.id}>
                          <td className="mono">{t.id}</td>
                          <td><Badge variant="outline" style={{ fontSize: 10 }}>{t.type}</Badge></td>
                          <td className="right mono-strong">
                            {t.type === "ToD" && t.todSlots ? (
                              <div className="settings-tod-summary">
                                {t.todSlots.map((s) => (
                                  <span key={s.label}>
                                    <span className="label">{s.label}:</span> {s.startTime}–{s.endTime} @ {s.rate.toFixed(2)}
                                  </span>
                                ))}
                              </div>
                            ) : (t.rate.toFixed(2))}
                          </td>
                          <td className="right mono-strong">{t.fixedCharges.toLocaleString()}</td>
                          <td className="small">{format(t.startDate, "dd MMM yyyy")}</td>
                          <td className="small">{t.endDate ? format(t.endDate, "dd MMM yyyy") : "—"}</td>
                          <td className="right">
                            <Button size="icon" variant="ghost" className="h-7 w-7" style={{ color: "var(--destructive)" }} onClick={() => deleteTariff(t.id)}><Trash2 /></Button>
                          </td>
                        </tr>
                      ))}
                      {tariffs.length === 0 && (
                        <tr><td colSpan={7} className="settings-table-empty">No tariffs configured</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="moisture-specs">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><FlaskConical /><h3 className="settings-section-title">Moisture Parameter Specifications</h3></div>
              <p className="settings-section-desc">
                Configured by <strong>Family</strong> with a <strong>quarterly view</strong>. Historical changes are tracked automatically.
              </p>
              <Separator />

              <div className="settings-grid-4">
                <div className="settings-field">
                  <Label className="text-xs">Parameter</Label>
                  <Dropdown value={specParameter} onValueChange={setSpecParameter} options={parameters} />
                </div>
                <div className="settings-field">
                  <Label className="text-xs">Family</Label>
                  <Dropdown
                    value={specFamily}
                    onValueChange={(v) => { setSpecFamily(v); setTimeout(loadSpec, 0); }}
                    options={families}
                  />
                </div>
                <div className="settings-field">
                  <Label className="text-xs">Year</Label>
                  <Dropdown
                    value={String(specYear)}
                    onValueChange={(v) => { setSpecYear(Number(v)); setTimeout(loadSpec, 0); }}
                    options={years.map((y) => String(y))}
                  />
                </div>
                <div className="settings-field">
                  <Label className="text-xs">Quarter</Label>
                  <Dropdown
                    value={specQuarter}
                    onValueChange={(v) => { setSpecQuarter(v); setTimeout(loadSpec, 0); }}
                    options={quarters}
                  />
                </div>
              </div>

              <div className="settings-grid-3-cells">
                <div className="settings-field"><Label className="text-xs">LSL (Lower Spec Limit, %)</Label><Input type="number" step="0.1" value={specLsl} onChange={(e) => setSpecLsl(e.target.value)} /></div>
                <div className="settings-field"><Label className="text-xs">USL (Upper Spec Limit, %)</Label><Input type="number" step="0.1" value={specUsl} onChange={(e) => setSpecUsl(e.target.value)} /></div>
                <div className="settings-field"><Label className="text-xs">Target (%)</Label><Input type="number" step="0.1" value={specTarget} onChange={(e) => setSpecTarget(e.target.value)} /></div>
              </div>

              <div className="settings-spec-footer">
                <div className="info">
                  {currentSpec ? (<>Last updated: <strong>{currentSpec.updatedAt}</strong></>) : (<span className="italic">No spec configured for this Family + Quarter — saving will create one.</span>)}
                </div>
                <Button onClick={saveSpec}>Save Spec</Button>
              </div>

              <Separator />

              <div className="settings-section" style={{ gap: "0.5rem" }}>
                <h4 className="settings-history-head"><History /> Historical Spec Changes</h4>
                <div className="settings-table-wrap">
                  <table className="settings-table">
                    <thead>
                      <tr>
                        <th className="text-left">Family</th>
                        <th className="text-left">Year</th>
                        <th className="text-left">Quarter</th>
                        <th className="text-right">LSL</th>
                        <th className="text-right">Target</th>
                        <th className="text-right">USL</th>
                        <th className="text-left">Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...specs].sort((a, b) => (a.family + a.year + a.quarter).localeCompare(b.family + b.year + b.quarter)).map((s, i) => (
                        <tr key={i}>
                          <td className="medium">{s.family}</td>
                          <td className="mono-strong">{s.year}</td>
                          <td>{s.quarter}</td>
                          <td className="right mono-strong">{s.lsl.toFixed(2)}</td>
                          <td className="right primary-strong">{s.target.toFixed(2)}</td>
                          <td className="right mono-strong">{s.usl.toFixed(2)}</td>
                          <td className="muted">{s.updatedAt}</td>
                        </tr>
                      ))}
                      {specs.length === 0 && (<tr><td colSpan={7} className="settings-table-empty">No specs configured</td></tr>)}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="process">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><Gauge /><h3 className="settings-section-title">Process Parameter Configuration</h3></div>
              <Separator />

              <div className="settings-process-block">
                <h4 className="settings-process-title">Temperature</h4>
                <div className="settings-grid-3-cells">
                  <div className="settings-field"><Label className="text-xs">Target (°C)</Label><Input defaultValue="85" type="number" /></div>
                  <div className="settings-field"><Label className="text-xs">LSL (°C)</Label><Input defaultValue="75" type="number" /></div>
                  <div className="settings-field"><Label className="text-xs">USL (°C)</Label><Input defaultValue="95" type="number" /></div>
                </div>
              </div>
              <Separator />
              <div className="settings-process-block">
                <h4 className="settings-process-title">Humidity</h4>
                <div className="settings-grid-3-cells">
                  <div className="settings-field"><Label className="text-xs">Target (% RH)</Label><Input defaultValue="58" type="number" /></div>
                  <div className="settings-field"><Label className="text-xs">LSL (% RH)</Label><Input defaultValue="50" type="number" /></div>
                  <div className="settings-field"><Label className="text-xs">USL (% RH)</Label><Input defaultValue="65" type="number" /></div>
                </div>
              </div>
              <div className="settings-save-row"><Button>Save Parameters</Button></div>
            </motion.div>
          </TabsContent>

          <TabsContent value="upload">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><Upload /><h3 className="settings-section-title">Production Data Upload</h3></div>
              <Separator />
              <div className="settings-upload-zone">
                <Upload />
                <p>Upload production data file</p>
                <p className="small">Accepted formats: CSV, XLSX, XLS</p>
                <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" onChange={handleFileUpload} />
                <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                  <Upload style={{ marginRight: 6 }} />Select File
                </Button>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="ec-losses">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><Zap /><h3 className="settings-section-title">Electricity Consumption Losses</h3></div>
              <p className="settings-section-desc">Download the standard template, fill in your factory's electricity loss data, and upload it back to keep loss calculations up to date.</p>
              <Separator />

              <div className="settings-grid-2">
                <div className="settings-ec-card">
                  <div className="settings-ec-card-head"><Download /><h4 className="settings-ec-card-title">Download Template</h4></div>
                  <p className="settings-ec-card-desc">Standard CSV template with required columns: Equipment, Rated Power (kW), Operating Hours, Loss Type, Loss (kWh).</p>
                  <Button
                    variant="outline" size="sm" className="gap-2"
                    onClick={() => {
                      const csv = "Equipment,Rated Power (kW),Operating Hours,Loss Type,Loss (kWh)\nDryer-1,75,16,Idle,12\nCompressor-2,55,20,Leakage,8\n";
                      const blob = new Blob([csv], { type: "text/csv" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a"); a.href = url; a.download = "electricity_consumption_losses_template.csv"; a.click();
                      URL.revokeObjectURL(url); toast.success("Template downloaded");
                    }}
                  >
                    <Download /> Download Template
                  </Button>
                </div>

                <div className="settings-ec-card dashed">
                  <Upload className="settings-ec-card-upload-icon" />
                  <p>Upload completed template</p>
                  <p className="settings-ec-card-desc">Accepted: CSV, XLSX, XLS</p>
                  <input id="ec-losses-file" type="file" accept=".csv,.xlsx,.xls" onChange={handleFileUpload} />
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => document.getElementById("ec-losses-file")?.click()}>
                    <Upload /> Select File
                  </Button>
                </div>
              </div>
            </motion.div>
          </TabsContent>

          <TabsContent value="notifications">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="chart-container settings-section">
              <div className="settings-section-head"><Bell /><h3 className="settings-section-title">Notifications</h3></div>
              <Separator />
              <div className="settings-notif-list">
                {["Critical alerts via email", "Warning alerts via email", "Daily energy report", "Weekly performance summary"].map((item) => (
                  <div key={item} className="settings-notif-row">
                    <Label className="text-sm">{item}</Label>
                    <Switch defaultChecked={item.includes("Critical")} />
                  </div>
                ))}
              </div>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default SettingsPage;
