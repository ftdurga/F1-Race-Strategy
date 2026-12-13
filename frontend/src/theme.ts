// Team liveries (2024). `color` is the identity colour used in charts and bars;
// `body` / `accent` paint the car illustration.
export type Team = { name: string; color: string; body: string; accent: string; helmet: string };

export const TEAMS: Record<string, Team> = {
  red_bull:     { name: "Red Bull Racing", color: "#3671C6", body: "#1b2a5c", accent: "#e8102e", helmet: "#f6c700" },
  ferrari:      { name: "Ferrari",         color: "#E8002D", body: "#d4001f", accent: "#ffe400", helmet: "#ffe400" },
  mercedes:     { name: "Mercedes",        color: "#27F4D2", body: "#16181c", accent: "#27F4D2", helmet: "#e9e9e9" },
  mclaren:      { name: "McLaren",         color: "#FF8000", body: "#ff7a00", accent: "#111318", helmet: "#47c7fc" },
  aston_martin: { name: "Aston Martin",    color: "#229971", body: "#00594f", accent: "#cedc00", helmet: "#cedc00" },
  alpine:       { name: "Alpine",          color: "#0093CC", body: "#0a6bb8", accent: "#ff87bc", helmet: "#ff87bc" },
  williams:     { name: "Williams",        color: "#64C4FF", body: "#0a1f4a", accent: "#64c4ff", helmet: "#ffffff" },
  rb:           { name: "RB",              color: "#6692FF", body: "#eef0f5", accent: "#1634cb", helmet: "#e8102e" },
  sauber:       { name: "Kick Sauber",     color: "#52E252", body: "#151515", accent: "#52e252", helmet: "#52e252" },
  haas:         { name: "Haas",            color: "#B6BABD", body: "#e6e7ea", accent: "#c8102e", helmet: "#1a1a1a" },
};

const FALLBACK: Team = { name: "Unknown", color: "#9aa0ad", body: "#3a3d46", accent: "#e10600", helmet: "#ffffff" };
export const team = (id?: string | null): Team => (id && TEAMS[id]) || FALLBACK;

export const COMPOUNDS: Record<string, { color: string; letter: string }> = {
  SOFT:         { color: "#ff2d2d", letter: "S" },
  MEDIUM:       { color: "#ffd400", letter: "M" },
  HARD:         { color: "#f2f2f2", letter: "H" },
  INTERMEDIATE: { color: "#3ccb4e", letter: "I" },
  WET:          { color: "#2f8cff", letter: "W" },
};
export const compound = (c: string) => COMPOUNDS[c?.toUpperCase()] ?? { color: "#888", letter: "?" };

export const CIRCUITS: Record<string, { country: string; city: string; laps: number }> = {
  bahrain:     { country: "Bahrain",       city: "Sakhir",      laps: 57 },
  monaco:      { country: "Monaco",        city: "Monte Carlo", laps: 78 },
  silverstone: { country: "Great Britain", city: "Silverstone", laps: 52 },
  monza:       { country: "Italy",         city: "Monza",       laps: 53 },
};

/** 92.608 -> "1:32.608" */
export function lapTime(s?: number | null): string {
  if (s == null || Number.isNaN(s)) return "—";
  const m = Math.floor(s / 60);
  const rest = (s - m * 60).toFixed(3).padStart(6, "0");
  return m ? `${m}:${rest}` : rest;
}

export const titleCase = (id: string) =>
  id.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

/** Two drivers' colours for head-to-head charts; the second driver gets a lighter
 *  tint when both share a team, and a fixed contrasting colour if the two still clash. */
export function pairColors(teamA?: string, teamB?: string): [string, string] {
  const a = team(teamA).color, b = team(teamB).color;
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const dist = Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  return [a, teamA === teamB || dist < 90 ? "#f2f2f2" : b];
}

// Shared Recharts styling for the dark theme.
export const chart = {
  grid: { stroke: "rgba(255,255,255,0.07)", strokeDasharray: "2 6", vertical: false },
  axis: { stroke: "rgba(255,255,255,0.25)", tick: { fill: "#9aa0ad", fontSize: 12 }, tickLine: false },
  tooltip: {
    contentStyle: { background: "#0d0d12", border: "1px solid #2a2a35", borderRadius: 6,
      borderLeft: "3px solid #e10600", fontFamily: "inherit", fontSize: 13 },
    labelStyle: { color: "#fff", fontWeight: 700, textTransform: "uppercase" as const, letterSpacing: 1 },
    itemStyle: { color: "#d6d8de" },
    cursor: { stroke: "rgba(255,255,255,0.25)", fill: "rgba(255,255,255,0.04)" },
  },
  legend: { wrapperStyle: { fontSize: 12, textTransform: "uppercase" as const, letterSpacing: 1, color: "#c4c7cf" } },
};

export const DRIVER_NUMBERS: Record<string, number> = {
  max_verstappen: 1, perez: 11, leclerc: 16, sainz: 55, hamilton: 44, russell: 63, norris: 4,
  piastri: 81, alonso: 14, stroll: 18, gasly: 10, ocon: 31, albon: 23, sargeant: 2, colapinto: 43,
  tsunoda: 22, ricciardo: 3, lawson: 30, bottas: 77, zhou: 24, hulkenberg: 27, kevin_magnussen: 20,
  bearman: 38,
};
