type Point = { percent: number; label: string };

const W = 600;
const H = 210;
const PADX = 30;
const PADY = 22;

function x(i: number, total: number) {
  if (total === 1) return W / 2;
  return PADX + (i * (W - PADX * 2)) / (total - 1);
}

function y(percent: number) {
  return H - PADY - (percent / 100) * (H - PADY * 2);
}

export function ScoreTrend({ points }: { points: Point[] }) {
  if (points.length === 0) return null;
  const n = points.length;
  const line = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(i, n).toFixed(1)},${y(p.percent).toFixed(1)}`)
    .join(" ");
  const area = `${line} L${x(n - 1, n).toFixed(1)},${H - PADY} L${x(0, n).toFixed(1)},${H - PADY} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Score trend chart">
      <defs>
        <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 50, 100].map((g) => (
        <g key={g}>
          <line
            x1={PADX}
            x2={W - PADX}
            y1={y(g)}
            y2={y(g)}
            stroke="#E2E8F0"
            strokeDasharray="4 6"
          />
          <text x={6} y={y(g) + 4} fontSize="10" fill="#94A3B8">
            {g}
          </text>
        </g>
      ))}

      {n === 1 ? (
        <line
          x1={PADX}
          x2={W - PADX}
          y1={y(points[0].percent)}
          y2={y(points[0].percent)}
          stroke="#4F46E5"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
      ) : (
        <>
          <path d={area} fill="url(#scoreGrad)" />
          <path
            d={line}
            fill="none"
            stroke="#4F46E5"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {points.map((p, i) => (
        <g key={i}>
          <circle
            cx={x(i, n)}
            cy={y(p.percent)}
            r={i === n - 1 ? 7 : 5}
            fill={i === n - 1 ? "#D9F99D" : "#FFFFFF"}
            stroke={i === n - 1 ? "#0B0F1A" : "#4F46E5"}
            strokeWidth="2.5"
          />
          <text
            x={x(i, n)}
            y={y(p.percent) - 12}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#0B0F1A"
          >
            {p.percent}%
          </text>
          {(n <= 6 || i % 2 === 0 || i === n - 1) && (
            <text x={x(i, n)} y={H - 4} textAnchor="middle" fontSize="10" fill="#94A3B8">
              {p.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}