import { START_YEAR, chosen, type Run } from "../lib/journey";

export function BranchMap({
  run,
  chapter,
  alternative,
  select,
}: {
  run: Run;
  chapter: number;
  alternative?: number;
  select: (chapter: number, alternative?: number) => void;
}) {
  const years = run.turns.map((t) => t.moment.title);
  years.push(chosen(run.turns.at(-1)!)!.label);
  const cols = years.length;
  const branches = run.turns.flatMap((turn, i) =>
    turn.moment.choices
      .map((choice, j) => ({ choice, j }))
      .filter(({ j }) => turn.custom || j !== turn.pick)
      .map(({ choice, j }, order) => ({
        i,
        j,
        label: choice.label,
        lane: [-1, 1, -2][order],
        x: order === 2 ? i + 0.5 : i + 1,
        selected: chapter === i && alternative === j,
        joins: run.turns.flatMap(({ moment }, k) =>
          moment.converges.some((c) => c.year === i + 1 && c.choice === j)
            ? [k]
            : [],
        ),
      })),
  );
  const rows = branches.some((b) => b.lane === -2) ? 4 : 3;
  const trunk = rows - 1.5;
  function position(x: number, lane = 0) {
    return {
      left: `${(100 * x) / cols}%`,
      top: `${(100 * (trunk + lane)) / rows}%`,
      width: `min(48px,${100 / cols}%)`,
      "--point-x": `${(100 * x) / cols}cqw`,
    };
  }
  function curve(x: number, y: number, to: number, end: number) {
    const mid = (x + to) / 2;
    return `M${x} ${y}C${mid} ${y} ${mid} ${end} ${to} ${end}`;
  }
  return (
    <section className="chapters" aria-label="Revisit your story">
      <header>
        <h3>Seven years of choices</h3>
        <div className="branch-key">
          <span>Your path</span>
          <span>Not taken</span>
          {branches.some((b) => b.joins.length > 0) && (
            <span>Rejoins your path</span>
          )}
        </div>
      </header>
      <div
        className="branch-map"
        style={{ height: `calc(${rows} * var(--lane))` }}
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${cols} ${rows}`}
          preserveAspectRatio="none"
        >
          {branches.map((b) => (
            <path
              key={`${b.i}-${b.j}`}
              className={b.selected ? "traced" : ""}
              d={curve(b.i + 0.5, trunk, b.x, trunk + b.lane)}
            />
          ))}
          {branches.flatMap((b) =>
            b.joins.map((k) =>
              b.selected || (alternative === undefined && chapter === k) ? (
                <path
                  className="merge"
                  key={`${b.i}-${b.j}-${k}`}
                  d={curve(b.x, trunk + b.lane, k + 0.5, trunk)}
                />
              ) : null,
            ),
          )}
          <path className="traced" d={`M0.5 ${trunk}H${cols - 0.5}`} />
        </svg>
        {years.map((title, i) => (
          <button
            className="year-point"
            key={i}
            style={position(i + 0.5)}
            aria-label={`${START_YEAR + i}: ${title}`}
            aria-pressed={chapter === i && alternative === undefined}
            data-preview={title}
            onClick={() => select(i)}
          >
            <span>{START_YEAR + i}</span>
          </button>
        ))}
        {branches.map((b) => (
          <button
            key={`${b.i}-${b.j}`}
            className={b.joins.length ? "fork rejoins" : "fork"}
            style={position(b.x, b.lane)}
            aria-label={`Not taken in ${START_YEAR + b.i}: ${b.label}${b.joins.length ? ", rejoins your path" : ""}`}
            aria-pressed={b.selected}
            data-preview={b.label}
            onClick={() => select(b.i, b.j)}
          />
        ))}
      </div>
    </section>
  );
}
