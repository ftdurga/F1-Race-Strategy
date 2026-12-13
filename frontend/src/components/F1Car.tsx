import { useId } from "react";
import { team, compound as compoundOf } from "../theme";

type Props = {
  teamId?: string;
  number?: string | number;
  compound?: string;
  moving?: boolean;
  flip?: boolean;
  width?: number | string;
  className?: string;
  title?: string;
};

function Wheel({ cx, cy, r, ring, moving }: { cx: number; cy: number; r: number; ring: string; moving?: boolean }) {
  const spokes = [0, 72, 144, 216, 288];
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#121215" />
      <circle cx={cx} cy={cy} r={r - 1.5} fill="none" stroke="#26272c" strokeWidth={2} />
      <g className={moving ? "wheel-spin" : undefined}>
        <circle cx={cx} cy={cy} r={r * 0.74} fill="none" stroke={ring} strokeWidth={2.6} />
        <circle cx={cx} cy={cy} r={r * 0.6} fill="#2a2c33" />
        {spokes.map((a) => {
          const rad = (a * Math.PI) / 180;
          return <line key={a} x1={cx} y1={cy} x2={cx + Math.cos(rad) * r * 0.56}
                       y2={cy + Math.sin(rad) * r * 0.56} stroke="#4a4d57" strokeWidth={2.4} />;
        })}
        <circle cx={cx} cy={cy} r={r * 0.16} fill="#b9bcc6" />
      </g>
    </g>
  );
}

/** Side-profile single-seater painted in a team's livery. Faces right; `flip` faces left. */
export default function F1Car({ teamId, number, compound = "SOFT", moving, flip, width = "100%",
  className, title }: Props) {
  const t = team(teamId);
  const ring = compoundOf(compound).color;
  const uid = useId().replace(/:/g, "");
  const shade = `shade-${uid}`;

  const body = `M44 84 L44 66 C80 60 120 54 150 44 C168 36 180 28 190 24 L214 22 Q220 22 220 30
    L222 42 L268 44 C300 48 340 60 404 82 L404 88 L340 90 L44 94 Z`;

  return (
    <svg viewBox="0 0 420 116" width={width} className={className} role="img"
         aria-label={title ?? `${t.name} car`}
         style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <defs>
        <linearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      <ellipse cx="214" cy="110" rx="196" ry="5" fill="#000" opacity="0.55" />

      {/* rear wing */}
      <polygon points="14,18 56,18 58,70 26,74" fill="#0e0e12" />
      <rect x="10" y="12" width="50" height="9" rx="1.5" fill={t.body} />
      <rect x="10" y="21" width="50" height="3" fill={t.accent} />
      <rect x="50" y="44" width="10" height="32" fill="#18181d" />

      {/* floor */}
      <polygon points="50,94 362,92 362,98 50,101" fill="#08080a" />

      {/* chassis */}
      <path d={body} fill={t.body} />
      <path d="M140 62 C180 56 240 56 272 60 L284 66 L276 86 L150 90 C130 86 128 70 140 62 Z"
            fill="#000" opacity="0.18" />
      <polygon points="272,60 285,66 285,79 276,81" fill="#050507" />
      <path d="M70 64 C110 50 150 36 188 26 L190 33 C150 44 110 56 74 69 Z" fill={t.accent} opacity="0.92" />
      <path d="M58 78 C150 70 260 66 402 85" stroke={t.accent} strokeWidth="3.5" fill="none" />
      <path d={body} fill={`url(#${shade})`} />
      <ellipse cx="217" cy="29" rx="2.6" ry="5" fill="#050507" />

      {/* driver + halo */}
      <circle cx="240" cy="36" r="10" fill={t.helmet} />
      <rect x="240" y="31.5" width="11" height="5.5" rx="2.5" fill="#0b0b0e" />
      <path d="M218 42 C226 23 264 22 286 45" stroke="#141418" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <rect x="284" y="39" width="13" height="5" rx="1.5" fill={t.body} />

      {number != null && (
        <text x="205" y="82" fontSize="17" fontWeight="900" fontStyle="italic" textAnchor="middle"
              fill={t.accent} stroke="#000" strokeOpacity="0.35" strokeWidth="0.6"
              style={flip ? { transform: "scaleX(-1)", transformOrigin: "205px 76px", transformBox: "view-box" } : undefined}>
          {number}
        </text>
      )}

      {/* suspension */}
      <g stroke="#1d1d22" strokeWidth="2.2">
        <line x1="300" y1="64" x2="322" y2="84" /><line x1="296" y1="82" x2="322" y2="84" />
        <line x1="132" y1="70" x2="96" y2="82" /><line x1="130" y1="86" x2="96" y2="82" />
      </g>

      {/* front wing */}
      <polygon points="350,96 414,91 416,100 346,104" fill="#0d0d10" />
      <polygon points="360,92 412,87 413,91 358,95" fill={t.accent} />
      <rect x="406" y="80" width="6" height="21" rx="1" fill="#0d0d10" />

      <Wheel cx={96} cy={82} r={26} ring={ring} moving={moving} />
      <Wheel cx={322} cy={84} r={24} ring={ring} moving={moving} />
    </svg>
  );
}
