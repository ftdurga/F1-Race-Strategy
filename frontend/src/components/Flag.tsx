/** Simplified SVG flags (emoji flags don't render on Windows). */
export default function Flag({ circuit, size = 28 }: { circuit?: string; size?: number }) {
  const h = (size * 2) / 3;
  const body = (() => {
    switch (circuit) {
      case "bahrain":
        return <><rect width="30" height="20" fill="#ce1126" />
          <path d="M0 0h8l4 2-4 2 4 2-4 2 4 2-4 2 4 2-4 2 4 2-4 2H0Z" fill="#fff" /></>;
      case "monaco":
        return <><rect width="30" height="10" fill="#ce1126" /><rect y="10" width="30" height="10" fill="#fff" /></>;
      case "monza":
        return <><rect width="10" height="20" fill="#009246" /><rect x="10" width="10" height="20" fill="#fff" />
          <rect x="20" width="10" height="20" fill="#ce2b37" /></>;
      case "silverstone":
        return <><rect width="30" height="20" fill="#012169" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.5" />
          <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
          <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="3.5" /></>;
      default:
        return <rect width="30" height="20" fill="#444" />;
    }
  })();
  return (
    <svg viewBox="0 0 30 20" width={size} height={h} className="flag-svg" aria-hidden>
      {body}
    </svg>
  );
}
