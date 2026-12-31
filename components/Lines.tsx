/** Each person gets a color, used for their badge and their line. Order matches globals.css. */
const COLORS = 7;
const colorClass = (index: number) => `person-${index % COLORS}`;

/** A round badge with someone's initial. The name is always written next to it. */
export function Badge({ name, index }: { name: string; index: number }) {
  return (
    <span className={`badge ${colorClass(index)}`} aria-hidden="true">
      {Array.from(name.trim())[0]?.toUpperCase()}
    </span>
  );
}

const WIDTH = 360;
const HEIGHT = 150;
const STATION_X = 306;
const SPACING = 9;

/** One line per person, meeting at a single stop, drawn like a transit map. Decoration only. */
export function Lines({ count }: { count: number }) {
  const middle = HEIGHT / 2;
  const lines = Array.from({ length: count }, (_, i) => {
    const offset = i - (count - 1) / 2;
    const startY = 10 + (i * (HEIGHT - 20)) / Math.max(1, count - 1);
    const endY = middle + offset * SPACING;
    // Bends are at 45 degrees. Outer lines finish turning later, which keeps an even gap.
    const turnEnd = 230 + Math.abs(offset) * SPACING * 0.414;
    const turnStart = turnEnd - Math.abs(endY - startY);
    return `M-8 ${startY}H${turnStart}L${turnEnd} ${endY}H${STATION_X}`;
  });
  const stationHeight = (count - 1) * SPACING + 22;

  return (
    <svg className="lines" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {lines.map((d, i) => (
        <path key={i} d={d} pathLength={1} className={colorClass(i)} />
      ))}
      <rect x={STATION_X - 11} y={middle - stationHeight / 2} width={22} height={stationHeight} rx={11} />
    </svg>
  );
}
