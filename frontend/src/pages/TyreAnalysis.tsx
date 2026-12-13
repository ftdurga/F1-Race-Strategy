import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useFetch } from "../useFetch";
import { PageHeader, Card, TyreBadge, TeamStripe, Status } from "../components/ui";
import { chart, CIRCUITS, compound, lapTime, team, titleCase } from "../theme";

type Deg = { round: number; compound: string; laps: number; avg_lap_seconds: number; degradation_s_per_lap: number };
type Stint = { round: number; driver_id: string; stint: number; compound: string; laps: number;
  avg_lap_seconds: number; degradation_s_per_lap: number };
type Race = { round: number; circuit_id: string; race_name: string };
type Result = { driver_id: string; driver_code: string; constructor_id: string; finish_position: number };

const ORDER = ["SOFT", "MEDIUM", "HARD", "INTERMEDIATE"];

export default function TyreAnalysis() {
  const deg = useFetch<Deg[]>("/api/tyres/degradation");
  const races = useFetch<Race[]>("/api/races");
  const [round, setRound] = useState(1);
  const stints = useFetch<Stint[]>(`/api/stints?round=${round}`);
  const results = useFetch<Result[]>(`/api/races/${round}/results`);

  const raceLabel = (r: number) => {
    const race = races.data?.find((x) => x.round === r);
    return race ? (CIRCUITS[race.circuit_id]?.country ?? race.race_name) : `Round ${r}`;
  };
  const rounds = Array.from(new Set(deg.data?.map((d) => d.round) ?? [])).sort((x, y) => x - y);
  const used = ORDER.filter((c) => deg.data?.some((d) => d.compound === c));
  const degRows = rounds.map((r) => ({
    race: raceLabel(r),
    ...Object.fromEntries(used.map((c) =>
      [c, deg.data?.find((d) => d.round === r && d.compound === c)?.degradation_s_per_lap])),
  }));

  // Strategy chart: drivers in finishing order, stints laid end-to-end.
  const byDriver = new Map<string, Stint[]>();
  stints.data?.forEach((s) => byDriver.set(s.driver_id, [...(byDriver.get(s.driver_id) ?? []), s]));
  byDriver.forEach((v) => v.sort((x, y) => x.stint - y.stint));
  const finishing = [...(results.data ?? [])].sort((x, y) => (x.finish_position ?? 99) - (y.finish_position ?? 99));
  const drivers = [...finishing.map((r) => r.driver_id).filter((id) => byDriver.has(id)),
    ...[...byDriver.keys()].filter((id) => !finishing.some((r) => r.driver_id === id))];
  const maxLaps = Math.max(1, ...[...byDriver.values()].map((v) => v.reduce((t, s) => t + s.laps, 0)));
  const info = (id: string) => results.data?.find((r) => r.driver_id === id);
  const [picked, setPicked] = useState<string | null>(null);
  const sel = picked && byDriver.has(picked) ? picked : drivers[0];

  return (
    <>
      <PageHeader kicker="Rubber & strategy" title="Tyre Strategy">
        <select aria-label="Race" value={round} onChange={(e) => setRound(Number(e.target.value))}>
          {races.data?.map((r) => <option key={r.round} value={r.round}>{r.race_name}</option>)}
        </select>
      </PageHeader>

      <div className="compound-legend">
        {ORDER.map((c) => <span key={c}><TyreBadge compound={c} size={30} />{c.toLowerCase()}</span>)}
      </div>

      <Card title={`Race strategy · ${raceLabel(round)}`}
            subtitle="Each bar is one stint; length is laps recorded in that stint. Select a driver for stint detail.">
        <Status loading={stints.loading} error={stints.error} />
        <div className="strategy">
          {drivers.map((id) => {
            const r = info(id);
            return (
              <button type="button" className={`strat-row ${id === sel ? "on" : ""}`} key={id}
                      onClick={() => setPicked(id)} aria-pressed={id === sel}>
                <span className="pos">{r?.finish_position ?? ""}</span>
                <TeamStripe color={team(r?.constructor_id).color} />
                <span className="code">{r?.driver_code ?? titleCase(id)}</span>
                <div className="strat-track">
                  {byDriver.get(id)!.map((s) => (
                    <div key={s.stint} className="stint"
                         style={{ width: `${(s.laps / maxLaps) * 100}%`, ["--c" as string]: compound(s.compound).color }}
                         title={`Stint ${s.stint} · ${s.compound} · ${s.laps} laps · avg ${lapTime(s.avg_lap_seconds)} · ${s.degradation_s_per_lap} s/lap`}>
                      <span>{compound(s.compound).letter}</span>
                      {s.laps >= 6 && <small>{s.laps}</small>}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="Degradation slope by compound" subtitle="Seconds per lap of tyre age, per race">
        <Status loading={deg.loading} error={deg.error} />
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={degRows} barGap={2}>
            <CartesianGrid {...chart.grid} />
            <XAxis dataKey="race" {...chart.axis} />
            <YAxis {...chart.axis} width={50} />
            <Tooltip {...chart.tooltip} formatter={(v) => (v == null ? "—" : `${Number(v).toFixed(3)} s/lap`)} />
            <Legend {...chart.legend} />
            {used.map((c) => <Bar key={c} dataKey={c} fill={compound(c).color} radius={[4, 4, 0, 0]} />)}
          </BarChart>
        </ResponsiveContainer>
        <p className="note">Negative slopes do not mean tyres improve: fuel burn makes cars faster
          each lap and outweighs wear in the raw slope. The values understate true degradation.</p>
      </Card>

      <Card title={sel ? `Stint detail · ${titleCase(sel)}` : "Stint detail"}>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Stint</th><th>Tyre</th><th className="num">Laps</th>
              <th className="num">Avg lap</th><th className="num">Deg s/lap</th></tr></thead>
            <tbody>
              {sel && byDriver.get(sel)!.map((s) => (
                <tr key={s.stint}>
                  <td>{s.stint}</td>
                  <td><TyreBadge compound={s.compound} size={22} /></td>
                  <td className="num">{s.laps}</td>
                  <td className="num">{lapTime(s.avg_lap_seconds)}</td>
                  <td className="num">{s.degradation_s_per_lap?.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
