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

export function StateLine({
  run,
  stats,
  before,
}: {
  run: Run;
  stats: Stats;
  before?: Stats;
}) {
  const items = [
    ["cash", "Balance", Wallet],
    ["health", "Health", Heart],
    ["joy", "Joy", Smile],
    ["skill", run.profile.focus, Sprout],
  ] as const;
  return (
    <dl className="state-line" aria-label="Current stats" aria-live="polite">
      {items.map(([key, name, Icon]) => {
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
