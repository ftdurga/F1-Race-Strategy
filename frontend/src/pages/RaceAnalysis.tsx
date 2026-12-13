import { useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
  BarChart, Bar } from "recharts";
import { useFetch } from "../useFetch";
import F1Car from "../components/F1Car";
import { PageHeader, Card, Status } from "../components/ui";
import { chart, DRIVER_NUMBERS, lapTime, pairColors, team, titleCase } from "../theme";

type Lap = { driver_id: string; lap_number: number; lap_time_seconds: number };
type Tel = { session_seconds: number; speed_kph: number; throttle_pct: number; brake_on: boolean };
type Sec = { driver_id: string; s1: number; s2: number; s3: number };
type Race = { round: number; race_name: string };
type Result = { driver_id: string; driver_code: string; constructor_id: string; finish_position: number };

export default function RaceAnalysis() {
  const races = useFetch<Race[]>("/api/races");
  const [round, setRound] = useState(1);
  const results = useFetch<Result[]>(`/api/races/${round}/results`);
  const [a, setA] = useState("max_verstappen");
  const [b, setB] = useState("norris");
  const [lap, setLap] = useState(10);

  const info = (id: string) => results.data?.find((r) => r.driver_id === id);
  const codeOf = (id: string) => info(id)?.driver_code ?? "";
  const ca = codeOf(a) || a, cb = codeOf(b) || b;
  const [colA, colB] = pairColors(info(a)?.constructor_id, info(b)?.constructor_id);

  const q = `drivers=${a}&drivers=${b}`;
  const laps = useFetch<Lap[]>(`/api/races/${round}/laps?${q}`);
  const sectors = useFetch<Sec[]>(`/api/races/${round}/sectors?${q}`);
  const telA = useFetch<Tel[]>(codeOf(a) ? `/api/races/${round}/telemetry?driver_code=${codeOf(a)}&lap=${lap}` : null);
  const telB = useFetch<Tel[]>(codeOf(b) ? `/api/races/${round}/telemetry?driver_code=${codeOf(b)}&lap=${lap}` : null);

  const lapRows = Array.from(new Set(laps.data?.map((l) => l.lap_number) ?? [])).sort((x, y) => x - y)
    .map((n) => ({
      lap: n,
      [ca]: laps.data?.find((l) => l.driver_id === a && l.lap_number === n)?.lap_time_seconds,
      [cb]: laps.data?.find((l) => l.driver_id === b && l.lap_number === n)?.lap_time_seconds,
    }));

  const telRows = (telA.data ?? []).map((t, i) => ({ t: i, [ca]: t.speed_kph, [cb]: telB.data?.[i]?.speed_kph }));

  const secRows = [["Sector 1", "s1"], ["Sector 2", "s2"], ["Sector 3", "s3"]].map(([label, key]) => ({
    sector: label,
    [ca]: sectors.data?.find((s) => s.driver_id === a)?.[key as "s1"],
    [cb]: sectors.data?.find((s) => s.driver_id === b)?.[key as "s1"],
  }));

  const best = (id: string) => {
    const xs = laps.data?.filter((l) => l.driver_id === id).map((l) => l.lap_time_seconds) ?? [];
    return xs.length ? Math.min(...xs) : undefined;
  };
  const topSpeed = (d: Tel[] | null) => (d?.length ? Math.max(...d.map((t) => t.speed_kph)) : undefined);

  const ids = [...(results.data ?? [])].sort((x, y) => (x.finish_position ?? 99) - (y.finish_position ?? 99));
  const picker = (v: string, set: (s: string) => void, label: string) => (
    <select aria-label={label} value={v} onChange={(e) => set(e.target.value)}>
      {ids.map((r) => <option key={r.driver_id} value={r.driver_id}>{r.driver_code} · {titleCase(r.driver_id)}</option>)}
    </select>
  );

  const side = (id: string, color: string, tel: Tel[] | null, flip?: boolean) => {
    const r = info(id);
    return (
      <div className={`h2h-side ${flip ? "right" : ""}`} style={{ ["--team" as string]: color }}>
        <F1Car teamId={r?.constructor_id} number={DRIVER_NUMBERS[id]} flip={flip} />
        <div className="h2h-meta">
          <span className="num">{DRIVER_NUMBERS[id] ?? ""}</span>
          <div>
            <strong>{titleCase(id)}</strong>
            <small>{team(r?.constructor_id).name} · P{r?.finish_position ?? "—"}</small>
          </div>
        </div>
        <div className="h2h-figs">
          <span>Best lap<b>{lapTime(best(id))}</b></span>
          <span>Top speed L{lap}<b>{topSpeed(tel) ?? "—"}<em>km/h</em></b></span>
        </div>
      </div>
    );
  };

  return (
    <>
      <PageHeader kicker="Head to head" title="Race & Telemetry">
        <select aria-label="Race" value={round} onChange={(e) => setRound(Number(e.target.value))}>
          {races.data?.map((r) => <option key={r.round} value={r.round}>{r.race_name}</option>)}
        </select>
        {picker(a, setA, "Driver A")}
        {picker(b, setB, "Driver B")}
        <label className="inline">Lap
          <input type="number" min={1} value={lap} onChange={(e) => setLap(Number(e.target.value))} />
        </label>
      </PageHeader>

      <section className="h2h">
        {side(a, colA, telA.data)}
        <div className="vs">VS</div>
        {side(b, colB, telB.data, true)}
      </section>

      <Status loading={laps.loading} error={laps.error} />
      <Card title="Lap times" subtitle="Valid laps only, in seconds">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={lapRows}>
            <CartesianGrid {...chart.grid} />
            <XAxis dataKey="lap" {...chart.axis} />
            <YAxis domain={["auto", "auto"]} {...chart.axis} width={50} />
            <Tooltip {...chart.tooltip} labelFormatter={(l) => `Lap ${l}`}
                     formatter={(v) => lapTime(Number(v))} />
            <Legend {...chart.legend} />
            <Line dataKey={ca} stroke={colA} strokeWidth={2} dot={false} connectNulls activeDot={{ r: 5 }} />
            <Line dataKey={cb} stroke={colB} strokeWidth={2} dot={false} connectNulls activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <div className="grid-2">
        <Card title={`Speed trace · lap ${lap}`} subtitle="km/h by sample index (approximate alignment, not distance)">
          <Status loading={telA.loading || telB.loading} error={telA.error ?? telB.error} />
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={telRows}>
              <CartesianGrid {...chart.grid} />
              <XAxis dataKey="t" {...chart.axis} />
              <YAxis {...chart.axis} width={40} />
              <Tooltip {...chart.tooltip} labelFormatter={(l) => `Sample ${l}`} />
              <Legend {...chart.legend} />
              <Line dataKey={ca} stroke={colA} strokeWidth={2} dot={false} />
              <Line dataKey={cb} stroke={colB} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Average sector times" subtitle="Seconds">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={secRows} barGap={2}>
              <CartesianGrid {...chart.grid} />
              <XAxis dataKey="sector" {...chart.axis} />
              <YAxis domain={["auto", "auto"]} {...chart.axis} width={40} />
              <Tooltip {...chart.tooltip} formatter={(v) => `${Number(v).toFixed(3)}s`} />
              <Legend {...chart.legend} />
              <Bar dataKey={ca} fill={colA} radius={[4, 4, 0, 0]} />
              <Bar dataKey={cb} fill={colB} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
