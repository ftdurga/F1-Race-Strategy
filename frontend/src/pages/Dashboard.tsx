import { useState } from "react";
import { useFetch } from "../useFetch";
import F1Car from "../components/F1Car";
import Flag from "../components/Flag";
import { PageHeader, Stat, Card, TeamStripe, Status } from "../components/ui";
import { CIRCUITS, DRIVER_NUMBERS, lapTime, team, titleCase } from "../theme";

type Race = { season: number; round: number; circuit_id: string; race_name: string };
type Result = { driver_id: string; driver_code: string; constructor_id: string;
  grid: number; finish_position: number; points: number; status: string };
type Stats = { laps_recorded: number; fastest_lap: number; avg_track_temp: number; any_rain: number };

function Delta({ grid, pos }: { grid: number; pos: number }) {
  if (!grid || !pos) return <span className="delta">—</span>;
  const d = grid - pos;
  if (d === 0) return <span className="delta">●</span>;
  return <span className={`delta ${d > 0 ? "up" : "down"}`}>{d > 0 ? "▲" : "▼"}{Math.abs(d)}</span>;
}

export default function Dashboard() {
  const races = useFetch<Race[]>("/api/races");
  const [round, setRound] = useState(1);
  const results = useFetch<Result[]>(`/api/races/${round}/results`);
  const stats = useFetch<Stats>(`/api/races/${round}/stats`);

  const race = races.data?.find((r) => r.round === round);
  const circuit = race ? CIRCUITS[race.circuit_id] : undefined;
  const order = [...(results.data ?? [])].sort((a, b) => (a.finish_position ?? 99) - (b.finish_position ?? 99));
  const winner = order[0];
  const podium = [order[1], order[0], order[2]].filter(Boolean);

  const teamPts = Object.entries(order.reduce<Record<string, number>>((m, r) => {
    m[r.constructor_id] = (m[r.constructor_id] ?? 0) + (r.points ?? 0); return m;
  }, {})).filter(([, p]) => p > 0).sort((x, y) => y[1] - x[1]);
  const maxPts = Math.max(1, ...teamPts.map(([, p]) => p));
  const movers = order.filter((r) => r.grid && r.finish_position)
    .map((r) => ({ ...r, gain: r.grid - r.finish_position }))
    .sort((x, y) => y.gain - x.gain);
  const gainers = movers.filter((m) => m.gain > 0).slice(0, 3);
  const losers = movers.filter((m) => m.gain < 0).slice(-3).reverse();

  return (
    <>
      <PageHeader kicker={`Round ${round} · Season 2024`} title="Race Weekend" />

      <div className="calendar">
        {races.data?.map((r) => {
          const c = CIRCUITS[r.circuit_id];
          return (
            <button key={r.round} className={`race-chip ${r.round === round ? "active" : ""}`}
                    onClick={() => setRound(r.round)}>
              <span className="rnd">R{String(r.round).padStart(2, "0")}</span>
              <Flag circuit={r.circuit_id} />
              <span className="nm">{c?.country ?? r.race_name}<small>{c?.city}</small></span>
            </button>
          );
        })}
      </div>

      <section className="hero">
        <div className="hero-text">
          <span className="kicker"><Flag circuit={race?.circuit_id} size={20} /> {circuit?.city ?? "Grand Prix"} {circuit && `· ${circuit.laps} laps`}</span>
          <h2>{race?.race_name ?? "Grand Prix"}</h2>
          {winner && (
            <p className="winner">
              <TeamStripe color={team(winner.constructor_id).color} />
              Winner <b>{titleCase(winner.driver_id)}</b> · {team(winner.constructor_id).name}
            </p>
          )}
        </div>
        <div className="hero-track">
          <div className="speed-lines" />
          <div className="hero-car" key={round}>
            <F1Car teamId={winner?.constructor_id} number={winner && DRIVER_NUMBERS[winner.driver_id]}
                   moving title={winner ? `${team(winner.constructor_id).name} car` : undefined} />
          </div>
          <div className="kerb" />
        </div>
      </section>

      <Status loading={stats.loading} error={stats.error} />
      {stats.data && (
        <div className="stats">
          <Stat label="Fastest valid lap" value={lapTime(stats.data.fastest_lap)} accent="#a43cff" />
          <Stat label="Avg track temp" value={stats.data.avg_track_temp} unit="°C" accent="#ff8a00" />
          <Stat label="Conditions" value={stats.data.any_rain ? "Wet" : "Dry"} accent={stats.data.any_rain ? "#2f8cff" : "#ffd400"} />
          <Stat label="Laps recorded" value={stats.data.laps_recorded.toLocaleString()} accent="#27f4d2" />
        </div>
      )}

      <Status loading={results.loading} error={results.error} />
      {results.data && (
        <div className="grid-2">
          <div>
          <Card title="Podium" className="podium-card">
            <div className="podium">
              {podium.map((r) => {
                const p = r.finish_position;
                return (
                  <div key={r.driver_id} className={`step p${p}`}>
                    <F1Car teamId={r.constructor_id} number={DRIVER_NUMBERS[r.driver_id]} />
                    <strong>{r.driver_code}</strong>
                    <span className="team-name">{team(r.constructor_id).name}</span>
                    <div className="block" style={{ borderTopColor: team(r.constructor_id).color }}>{p}</div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card title="Constructor points" subtitle="Points scored this race">
            <div className="rank">
              {teamPts.map(([id, p]) => (
                <div className="rank-row team-pts" key={id}>
                  <TeamStripe color={team(id).color} />
                  <span className="name">{team(id).name}</span>
                  <div className="bar"><i style={{ width: `${(p / maxPts) * 100}%`, background: team(id).color }} /></div>
                  <span className="val">{p}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Movers" subtitle="Biggest changes from grid to flag">
            <div className="movers">
              {[["Gained", gainers], ["Lost", losers]].map(([label, list]) => (
                <div key={label as string}>
                  <span className="kicker">{label as string}</span>
                  {(list as typeof movers).map((m) => (
                    <div className="mover" key={m.driver_id}>
                      <TeamStripe color={team(m.constructor_id).color} />
                      <b>{m.driver_code}</b>
                      <span className="muted">P{m.grid} → P{m.finish_position}</span>
                      <Delta grid={m.grid} pos={m.finish_position} />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
          </div>

          <Card title="Classification" subtitle="Positions gained or lost from the grid">
            <div className="tower">
              {order.map((r) => (
                <div key={r.driver_id} className="tower-row">
                  <span className="pos">{r.finish_position ?? "—"}</span>
                  <TeamStripe color={team(r.constructor_id).color} />
                  <span className="code">{r.driver_code}</span>
                  <span className="full">{titleCase(r.driver_id)}<small>{team(r.constructor_id).name}</small></span>
                  <Delta grid={r.grid} pos={r.finish_position} />
                  <span className="pts">{r.points ? `+${r.points}` : ""}</span>
                  <span className={`st ${r.status === "Finished" ? "" : "out"}`}>
                    {r.status === "Finished" ? "" : r.status}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
