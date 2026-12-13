import type { ReactNode } from "react";
import { compound as compoundOf } from "../theme";

/** Five red start lights that light up in sequence: the loading indicator. */
export function StartLights({ label = "Loading" }: { label?: string }) {
  return (
    <div className="start-lights" role="status" aria-label={label}>
      <div className="lights">
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="light-col" key={i}>
            <span style={{ animationDelay: `${i * 0.18}s` }} />
            <span style={{ animationDelay: `${i * 0.18}s` }} />
          </div>
        ))}
      </div>
      <small>{label}…</small>
    </div>
  );
}

export function TyreBadge({ compound, size = 26 }: { compound: string; size?: number }) {
  const c = compoundOf(compound);
  return (
    <span className="tyre" title={compound} style={{ width: size, height: size, borderColor: c.color,
      fontSize: size * 0.46 }}>
      {c.letter}
    </span>
  );
}

export function PageHeader({ kicker, title, children }: { kicker: string; title: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <span className="kicker">{kicker}</span>
        <h1>{title}</h1>
      </div>
      {children && <div className="controls">{children}</div>}
    </header>
  );
}

export function Stat({ label, value, unit, accent }: { label: string; value: ReactNode; unit?: string; accent?: string }) {
  return (
    <div className="stat" style={accent ? { ["--accent" as string]: accent } : undefined}>
      <span className="stat-label">{label}</span>
      <b>{value}{unit && <em>{unit}</em>}</b>
    </div>
  );
}

export function Card({ title, subtitle, children, className = "" }:
  { title?: ReactNode; subtitle?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title && <h3>{title}</h3>}
      {subtitle && <p className="card-sub">{subtitle}</p>}
      {children}
    </section>
  );
}

export function TeamStripe({ color }: { color: string }) {
  return <span className="team-stripe" style={{ background: color }} />;
}

export function Status({ loading, error }: { loading: boolean; error: string | null }) {
  if (loading) return <StartLights />;
  if (error) return <p className="error">⚑ Red flag: {error}</p>;
  return null;
}
