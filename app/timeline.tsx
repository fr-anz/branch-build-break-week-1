"use client";

import { useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  GitFork,
  MapPin,
  Maximize2,
  Trophy,
  Undo2,
} from "lucide-react";
import {
  YEARS,
  START_YEAR,
  ageAtYear,
  apply,
  chosen,
  type Run,
} from "../lib/journey";
import { applyChanges, lightStage, type Stage } from "../lib/stage";
import { StateLine, StatChanges } from "./stats";
import { RecapDialog } from "./recap-dialog";
import { BranchMap } from "./branch-map";

export default function Timeline({
  run,
  onPreview,
  restart,
  children,
}: {
  run: Run;
  onPreview: (stage?: Stage) => void;
  restart: ReactNode;
  children: ReactNode;
}) {
  const result = useRef<HTMLElement>(null);
  const end = run.turns.length;
  const [chapter, setChapter] = useState(end);
  const [alternative, setAlternative] = useState<number>();
  const [expanded, setExpanded] = useState(false);
  const index = Math.min(chapter, end - 1);
  const turn = run.turns[index];
  const pick = chosen(turn)!;
  const ending = chapter === end && alternative === undefined;
  const other =
    alternative === undefined ? undefined : turn.moment.choices[alternative];
  const scene = other ?? (ending ? pick : turn.moment);
  const original = apply(turn.stats, pick);
  const stats = other
    ? apply(turn.stats, other)
    : ending
      ? original
      : turn.stats;
  const title = other?.label ?? (ending ? pick.label : turn.moment.title);
  const year = START_YEAR + chapter;
  const reunions = run.turns.flatMap(({ moment }, i) =>
    moment.converges.some(
      (c) => c.year === index + 1 && c.choice === alternative,
    )
      ? [START_YEAR + i]
      : [],
  );
  function select(next: number, alt?: number) {
    requestAnimationFrame(() => {
      if (next === end)
        result.current?.closest(".ending-view")?.scrollTo({ top: 0 });
      else result.current?.scrollIntoView({ block: "nearest" });
    });
    setChapter(next);
    setAlternative(alt);
    const t = run.turns[next];
    if (!t) {
      onPreview(undefined);
      return;
    }
    const base =
      t.stage ?? lightStage(t.moment.world, run.cast, t.moment.story);
    onPreview(
      alt === undefined
        ? base
        : applyChanges(base, t.moment.choices[alt].changes, run.cast),
    );
  }
  return (
    <div
      className={expanded ? "recap expanded" : "recap"}
      onKeyDown={(e) => {
        if (expanded && e.key === "Escape") setExpanded(false);
      }}
    >
      <div className="scene-tools">
        <button
          className="view-scene"
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? (
            <>
              <Undo2 size={17} />
              Back to story
            </>
          ) : (
            <>
              <Maximize2 size={17} />
              View scene
            </>
          )}
        </button>
      </div>
      <header className="recap-heading">
        <h2>
          {ending
            ? "Life complete"
            : other
              ? "What if?"
              : `Year ${chapter + 1} of ${end}`}
        </h2>
        <StateLine run={run} stats={stats} />
      </header>
      <BranchMap
        run={run}
        chapter={chapter}
        alternative={alternative}
        select={select}
      />
      <section ref={result} className="recap-hero">
        <div aria-live="polite" aria-atomic="true">
          <div key={chapter + "-" + alternative} className="scene-copy">
            <div className="chapter-meta">
              {ending ? (
                <Trophy size={16} />
              ) : other ? (
                <GitFork size={16} />
              ) : null}
              {ending ? "Ending" : other ? "Alternate path" : "Your path"} in{" "}
              {year}, age {ageAtYear(run.profile.age, chapter + 1)}
              <span className="scene-location">
                <MapPin size={15} />
                {scene.world.setting}
              </span>
            </div>
            <h3>{title}</h3>
            <p>
              {other?.outcome ?? (ending ? pick.outcome : turn.moment.story)}
            </p>
            {!ending && !other && (
              <p className="choice-recap">
                <strong>You chose “{pick.label}”</strong> {pick.outcome}
              </p>
            )}
            {other && (
              <div className="comparison">
                <span>Compared with “{pick.label}”</span>
                <StatChanges
                  run={run}
                  stats={stats}
                  before={original}
                  showNames
                />
              </div>
            )}
            {!!reunions.length && (
              <p>This path rejoins your story in {reunions.join(", ")}.</p>
            )}
          </div>
        </div>
        <div className="recap-actions">
          {ending ? (
            restart
          ) : (
            <button className="continue" onClick={() => select(end)}>
              Back to ending <ArrowRight size={18} />
            </button>
          )}
          <RecapDialog
            label={other ? "Try another choice" : "What if?"}
            title="What if?"
            icon={<GitFork size={19} />}
            className="what-if"
          >
            <p className="original-pick">
              In {START_YEAR + index}, you chose <strong>“{pick.label}”</strong>
            </p>
            <p>Preview another path without changing your story.</p>
            <h4>Compared with your choice</h4>
            <div className="alternate-list">
              {turn.moment.choices.map((choice, i) =>
                !turn.custom && i === turn.pick ? null : (
                  <button
                    key={i}
                    aria-pressed={i === alternative}
                    onClick={(e) => {
                      e.currentTarget.closest("dialog")?.close();
                      select(index, i);
                    }}
                  >
                    <span>
                      <span className="option-name">{choice.label}</span>
                      <StatChanges
                        run={run}
                        stats={apply(turn.stats, choice)}
                        before={original}
                      />
                    </span>
                    {i === alternative ? (
                      <span className="previewing">
                        <Check size={16} />
                        Viewing
                      </span>
                    ) : (
                      <ArrowRight size={18} aria-hidden />
                    )}
                  </button>
                ),
              )}
            </div>
          </RecapDialog>
        </div>
      </section>
      <p className="turn-limit">
        We limit each life to {YEARS} turns to stay within Gemini’s rate limits.{" "}
        <span>Sponsors welcome!</span>
      </p>
      {children}
    </div>
  );
}
