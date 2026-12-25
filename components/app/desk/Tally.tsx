const MOST = 10;
/** Pen strokes are never quite straight. */
const LEAN = [0.6, -0.5, 0.2, 0.9, 0, -0.7, 0.5, -0.2, 0.8, 0];
const APART = 6;
const FIVE = 4 * APART + 4;

/** The i-th stroke. The fifth goes across the four before it. */
function stroke(i: number) {
  const first = 3 + Math.floor(i / 5) * FIVE;
  if (i % 5 === 4) return `M${first - 2} 16L${first + 3 * APART + 3} 4`;
  const x = first + (i % 5) * APART;
  return `M${x + LEAN[i]} 2.500Q${x + LEAN[(i + 3) % 10]} 10 ${x - LEAN[i]} 18`;
}

/** A small number counted in pen strokes, five by five. Always beside words that say the number. */
export function Tally({ count }: { count: number }) {
  if (count === 0) return null;
  if (count > MOST) return <strong className="tabular-nums">{count}</strong>;
  const wide = Math.floor(count / 5) * FIVE + (count % 5) * APART + 2;
  return (
    <svg aria-hidden="true" className="tally" viewBox={`0 0 ${wide} 20`}>
      <path d={Array.from({ length: count }, (_, i) => stroke(i)).join("")} />
    </svg>
  );
}
