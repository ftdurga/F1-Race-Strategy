import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { post } from "../api";
import { useFetch } from "../useFetch";
import F1Car from "../components/F1Car";
import { PageHeader, Card, TyreBadge, Status } from "../components/ui";
import { chart, CIRCUITS, COMPOUNDS, lapTime } from "../theme";

type M = { experiment: string; model: string; test_round: number; MAE: number; RMSE: number; R2: number };
type F = { feature: string; importance: number };
type P = { predicted_lap_seconds: number; note: string };

const fmt = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? "—" : x.toFixed(3));

export default function MLInsights() {
  const metrics = useFetch<M[]>("/api/ml/metrics");
  const imp = useFetch<F[]>("/api/ml/feature-importance");
  const [form, setForm] = useState({ circuit_id: "bahrain", compound: "MEDIUM", tyre_age: 10,
    lap_number: 20, track_temp_c: 30, air_temp_c: 22, is_raining: false });
  const [pred, setPred] = useState<P | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = () => {
    setBusy(true);
    post<P>("/api/ml/predict", form)
      .then((r) => { setPred(r); setErr(null); }).catch((e) => setErr(e.message))
      .finally(() => setBusy(false));
  };
  const num = (k: keyof typeof form, label: string, unit = "") => (
    <label className="field">
      <span>{label}</span>
      <div><input type="number" value={form[k] as number}
                  onChange={(e) => setForm({ ...form, [k]: Number(e.target.value) })} />{unit && <em>{unit}</em>}</div>
    </label>
  );
  const features = [...(imp.data ?? [])].filter((f) => Number.isFinite(f.importance))
    .sort((a, b) => b.importance - a.importance);

  return (
    <>
      <PageHeader kicker="Models & predictions" title="ML Garage" />

      <Card title="Lap time predictor" subtitle="Illustrative: set the conditions, get a predicted lap" className="predictor">
        <div className="pred-grid">
          <div className="pred-form">
            <label className="field"><span>Circuit</span>
              <select value={form.circuit_id} onChange={(e) => setForm({ ...form, circuit_id: e.target.value })}>
                {Object.entries(CIRCUITS).map(([id, c]) => <option key={id} value={id}>{c.country}</option>)}
              </select>
            </label>
            <div className="field"><span>Compound</span>
              <div className="tyre-pick">
                {Object.keys(COMPOUNDS).filter((c) => c !== "WET").map((c) => (
                  <button key={c} type="button" aria-pressed={form.compound === c}
                          className={form.compound === c ? "on" : ""} onClick={() => setForm({ ...form, compound: c })}>
                    <TyreBadge compound={c} size={30} />
                  </button>
                ))}
              </div>
            </div>
            {num("tyre_age", "Tyre age", "laps")}
            {num("lap_number", "Lap")}
            {num("track_temp_c", "Track", "°C")}
            {num("air_temp_c", "Air", "°C")}
            <label className="field check">
              <input type="checkbox" checked={form.is_raining}
                     onChange={(e) => setForm({ ...form, is_raining: e.target.checked })} />
              <span>Raining</span>
            </label>
            <button className="go" onClick={run} disabled={busy}>{busy ? "Computing…" : "Lights out ▸"}</button>
          </div>
          <div className="pred-out">
            <F1Car compound={form.compound} moving={busy} />
            <span className="kicker">Predicted lap</span>
            <div className="laptime">{pred ? lapTime(pred.predicted_lap_seconds) : "-:--.---"}</div>
            {err && <p className="error">⚑ Red flag: {err}</p>}
            {pred && <p className="note">{pred.note}</p>}
          </div>
        </div>
      </Card>

      <div className="grid-2">
        <Card title="Regression evaluation" subtitle="Leave-one-race-out cross validation">
          <Status loading={metrics.loading} error={metrics.error} />
          <div className="table-wrap">
            <table>
              <thead><tr><th>Exp</th><th>Model</th><th>Test round</th><th className="num">MAE</th>
                <th className="num">RMSE</th><th className="num">R²</th></tr></thead>
              <tbody>{metrics.data?.map((m, i) => (
                <tr key={i}><td><span className="exp">{m.experiment}</span></td><td>{m.model}</td><td>R{m.test_round}</td>
                  <td className="num">{fmt(m.MAE)}</td><td className="num">{fmt(m.RMSE)}</td>
                  <td className={`num ${m.R2 < 0 ? "neg" : ""}`}>{fmt(m.R2)}</td></tr>))}
              </tbody>
            </table>
          </div>
          <p className="note">Experiment B uses sector times, which sum to lap time: its R² of 1.0 is
            leakage, not skill. Experiment A is negative because unseen circuits have a different baseline
            pace; this is a limit of four races.</p>
        </Card>

        <Card title="Feature importance" subtitle="Random Forest, Experiment A">
          <Status loading={imp.loading} error={imp.error} />
          <ResponsiveContainer width="100%" height={Math.max(220, features.length * 34)}>
            <BarChart data={features} layout="vertical" margin={{ left: 8, right: 16 }}>
              <CartesianGrid {...chart.grid} vertical horizontal={false} />
              <XAxis type="number" {...chart.axis} />
              <YAxis type="category" dataKey="feature" width={140} {...chart.axis} />
              <Tooltip {...chart.tooltip} formatter={(v) => Number(v).toFixed(3)} />
              <Bar dataKey="importance" radius={[0, 4, 4, 0]} barSize={16}>
                {features.map((f, i) => <Cell key={f.feature} fill={i === 0 ? "#e10600" : "#7a2a2a"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
