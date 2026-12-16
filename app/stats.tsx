import { Heart, Smile, Sprout, Wallet } from "lucide-react";
import { money, type Run, type Stats } from "../lib/journey";

export function Balance({ run, amount }: { run: Run; amount: number }) {
  return (
    <span className={amount > 0 ? "up" : amount < 0 ? "down" : ""}>
      {amount > 0 ? "+" : amount < 0 ? "−" : ""}
      {money(run, Math.abs(amount))}
    </span>
  );
}

function statItems(run: Run) {
  return [
    ["cash", "Balance", Wallet],
    ["health", "Health", Heart],
    ["joy", "Joy", Smile],
    ["skill", run.profile.focus, Sprout],
  ] as const;
}

export function StatChanges({
  run,
  stats,
  before,
  showNames = false,
}: {
  run: Run;
  stats: Stats;
  before: Stats;
  showNames?: boolean;
}) {
  const changed = statItems(run).filter(([key]) => stats[key] !== before[key]);
  return (
    <span className="stat-changes">
      {changed.length === 0 && "Same stats as your choice"}
      {changed.map(([key, name, Icon]) => {
        const delta = stats[key] - before[key];
        return (
          <span key={key} title={name} className={delta > 0 ? "up" : "down"}>
            <Icon size={15} aria-hidden />
            <span className={showNames ? undefined : "sr-only"}>{name} </span>
            {key === "cash" ? (
              <Balance run={run} amount={delta} />
            ) : delta > 0 ? (
              `+${delta}`
            ) : (
              `−${-delta}`
            )}
          </span>
        );
      })}
    </span>
  );
}

export function StateLine({
  run,
  stats,
  before,
}: {
  run: Run;
  stats: Stats;
  before?: Stats;
}) {
  return (
    <dl className="state-line" aria-label="Current stats" aria-live="polite">
      {statItems(run).map(([key, name, Icon]) => {
        const delta = before ? stats[key] - before[key] : 0;
        return (
          <div key={key}>
            <dt>
              <Icon aria-hidden size={15} />
              {name}
            </dt>
            <dd>
              {key === "cash" ? (
                money(run, stats.cash)
              ) : (
                <>
                  {stats[key]}
                  <small>/100</small>
                </>
              )}
              {before && (
                <strong>
                  {!delta ? (
                    "No change"
                  ) : key === "cash" ? (
                    <Balance run={run} amount={delta} />
                  ) : (
                    <span className={delta > 0 ? "up" : "down"}>
                      {delta > 0 ? "+" : ""}
                      {delta}
                    </span>
                  )}
                </strong>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
