import { CartesianGrid, Legend, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { useFetch, useDriverTeams } from "../useFetch";
import F1Car from "../components/F1Car";
import { PageHeader, Card, TeamStripe, Status } from "../components/ui";
import { chart, DRIVER_NUMBERS, team, titleCase } from "../theme";

type C = { round: number; driver_id: string; stint: number; cluster: number; pc1: number; pc2: number;
  laps: number; pace_vs_race: number; lap_time_stddev: number };
type Race = { round: number };

// Validated dark-surface categorical order (fixed, never cycled past its length).
const CLUSTER_COLORS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"];

export default function DriverAnalysis() {
  const { data, loading, error } = useFetch<C[]>("/api/clusters");
  const races = useFetch<Race[]>("/api/races");
  const teams = useDriverTeams(races.data?.map((r) => r.round) ?? []);
  const ks = Array.from(new Set(data?.map((d) => d.cluster) ?? [])).sort((a, b) => a - b);

  // consistency: average within-stint stddev per driver (lower = more consistent)
  const byDriver = new Map<string, number[]>();
  data?.forEach((d) => byDriver.set(d.driver_id, [...(byDriver.get(d.driver_id) ?? []), d.lap_time_stddev]));
  const consistency = [...byDriver].map(([id, v]) => ({ id, sd: v.reduce((a, b) => a + b, 0) / v.length }))
    .sort((a, b) => a.sd - b.sd);
  const top = consistency.slice(0, 10);
  const maxSd = Math.max(...top.map((c) => c.sd), 0.001);
  const leader = consistency[0];

  return (
    <>
      <PageHeader kicker="Driver behaviour" title="Driver Intelligence" />
      <Status loading={loading} error={error} />

      {leader && (
        <section className="spotlight" style={{ ["--team" as string]: team(teams[leader.id]).color }}>
          <div>
            <span className="kicker">Most consistent driver</span>
            <h2>{titleCase(leader.id)}</h2>
            <p>{team(teams[leader.id]).name} · average stint lap-time spread of <b>{leader.sd.toFixed(3)}s</b></p>
          </div>
          <F1Car teamId={teams[leader.id]} number={DRIVER_NUMBERS[leader.id]} compound="MEDIUM" moving />
        </section>
      )}

      <div className="grid-2">
        <Card title="Stint clusters" subtitle="PCA projection of every stint, coloured by k-means cluster">
          <ResponsiveContainer width="100%" height={340}>
            <ScatterChart>
              <CartesianGrid {...chart.grid} vertical />
              <XAxis type="number" dataKey="pc1" name="PC1" {...chart.axis} />
              <YAxis type="number" dataKey="pc2" name="PC2" {...chart.axis} width={40} />
              <Tooltip {...chart.tooltip} />
              <Legend {...chart.legend} />
              {ks.map((k, i) => (
                <Scatter key={k} name={`Cluster ${k}`} fill={CLUSTER_COLORS[i] ?? "#777"}
                         stroke="#15151e" strokeWidth={1.5}
                         data={data?.filter((d) => d.cluster === k)} />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
          <p className="note">Clusters largely separate races (e.g. one cluster is all Monaco), so they
            reflect circuit and weather as much as driver behaviour. Four races is a limit.</p>
        </Card>

        <Card title="Consistency ranking" subtitle="Average lap-time std dev within a stint · shorter is better">
          <div className="rank">
            {top.map((c, i) => (
              <div className="rank-row" key={c.id}>
                <span className="pos">{i + 1}</span>
                <TeamStripe color={team(teams[c.id]).color} />
                <span className="name">{titleCase(c.id)}</span>
                <div className="bar"><i style={{ width: `${(c.sd / maxSd) * 100}%`,
                  background: team(teams[c.id]).color }} /></div>
                <span className="val">{c.sd.toFixed(3)}s</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
