import { useEffect, useMemo, useState } from "react";

const SLICE_COUNT = 12;
const WHEEL_TRANSITION_MS = 2900;
export const SPIN_DURATION_MS = 3000;

const PALETTE = [
  "#4f46e5",
  "#6366f1",
  "#7c3aed",
  "#8b5cf6",
  "#2563eb",
  "#3b82f6",
  "#0ea5e9",
  "#06b6d4",
  "#0d9488",
  "#14b8a6",
  "#0f766e",
  "#1d4ed8",
];

const SIZE = 260;
const CENTER = SIZE / 2;
const RADIUS = 108;

function polar(radius: number, angleDeg: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [CENTER + radius * Math.cos(rad), CENTER + radius * Math.sin(rad)];
}

function wedgePath(startAngle: number, endAngle: number): string {
  const [x1, y1] = polar(RADIUS, startAngle);
  const [x2, y2] = polar(RADIUS, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

interface RouletteWheelProps {
  slotName: string;
  title: string;
  remainingCount: number;
  spinning: boolean;
  revealedText: string | null;
  canSpin: boolean;
  onSpin: () => void;
}

export default function RouletteWheel({
  slotName,
  title,
  remainingCount,
  spinning,
  revealedText,
  canSpin,
  onSpin,
}: RouletteWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [targetIndex, setTargetIndex] = useState(0);

  const slices = useMemo(() => {
    const angle = 360 / SLICE_COUNT;
    return Array.from({ length: SLICE_COUNT }, (_, index) => {
      const start = index * angle;
      const end = start + angle;
      const mid = start + angle / 2;
      const [tx, ty] = polar(RADIUS * 0.7, mid);
      return {
        index,
        start,
        end,
        mid,
        tx,
        ty,
        fill: PALETTE[index % PALETTE.length],
        path: wedgePath(start, end),
      };
    });
  }, []);

  useEffect(() => {
    if (!spinning) {
      setAnimating(false);
      return;
    }

    const target = Math.floor(Math.random() * SLICE_COUNT);
    setTargetIndex(target);

    const sliceAngle = 360 / SLICE_COUNT;
    const targetMod = (360 - (target * sliceAngle + sliceAngle / 2)) % 360;

    setRotation((previous) => {
      const currentMod = ((previous % 360) + 360) % 360;
      const delta = (targetMod - currentMod + 360) % 360;
      return previous + 360 * 5 + delta;
    });
    setAnimating(true);

    const timer = window.setTimeout(() => {
      setAnimating(false);
    }, WHEEL_TRANSITION_MS);

    return () => window.clearTimeout(timer);
  }, [spinning]);

  const shown = revealedText !== null;
  const buttonLabel = spinning
    ? "回転中…"
    : canSpin
      ? "回す"
      : shown
        ? "抽選済み"
        : "待機中";

  return (
    <section className={`wheel-card ${spinning ? "is-spinning" : ""} ${shown ? "is-revealed" : ""}`}>
      <header className="wheel-header">
        <span className="slot-tag">{slotName}</span>
        <h2 title={title}>{title}</h2>
        <div className="wheel-count">
          残り <strong>{remainingCount}</strong> 件
        </div>
      </header>

      <div className="wheel-stage" aria-label={`${title} のルーレット`}>
        <div className="wheel-pointer" aria-hidden="true" />
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="wheel-svg"
          role="img"
          aria-label="秘匿ルーレット"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: animating
              ? `transform ${WHEEL_TRANSITION_MS}ms cubic-bezier(0.12, 0.78, 0.18, 1)`
              : "none",
          }}
        >
          <circle cx={CENTER} cy={CENTER} r={RADIUS + 8} fill="#111a38" stroke="#334155" strokeWidth="4" />
          {slices.map((slice) => {
            const highlighted = shown && slice.index === targetIndex;
            return (
              <path
                key={slice.index}
                d={slice.path}
                fill={highlighted ? "#fbbf24" : slice.fill}
                stroke="#0b1226"
                strokeWidth="1.5"
                className={highlighted ? "wheel-slice-highlight" : undefined}
              />
            );
          })}
          {slices.map((slice) => (
            <text
              key={`label-${slice.index}`}
              x={slice.tx}
              y={slice.ty}
              textAnchor="middle"
              dominantBaseline="central"
              transform={`rotate(${slice.mid} ${slice.tx} ${slice.ty})`}
              className="wheel-slice-text"
              fill={shown && slice.index === targetIndex ? "#422006" : "#e2e8f0"}
            >
              ?
            </text>
          ))}
          <circle cx={CENTER} cy={CENTER} r={40} fill="#0b1226" stroke="#475569" strokeWidth="3" />
          <circle cx={CENTER} cy={CENTER} r={30} fill="#172142" stroke="#6366f1" strokeWidth="2" />
          <text
            x={CENTER}
            y={CENTER + 1}
            textAnchor="middle"
            dominantBaseline="central"
            className="wheel-hub-text"
          >
            ?
          </text>
        </svg>
      </div>

      <button
        type="button"
        className="button spin-button"
        disabled={!canSpin || spinning}
        onClick={onSpin}
      >
        {buttonLabel}
      </button>

      <div className={`wheel-result ${shown ? "revealed" : ""}`} aria-live="polite">
        <span className="result-caption">{shown ? "確定" : "結果"}</span>
        <p>{shown ? revealedText : "—"}</p>
      </div>
    </section>
  );
}
