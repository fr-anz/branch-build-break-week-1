"use client";

import dynamic from "next/dynamic";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, RotateCcw } from "lucide-react";
import {
  YEARS,
  finished,
  choiceSchema,
  START_YEAR,
  apply,
  chosen,
  cleanChoice,
  cleanMoment,
  cleanProfile,
  contextFor,
  current,
  money,
  start,
  vitals,
  type Choice,
  type Moment,
  type Run,
} from "../lib/journey";
import type { RealmPhase } from "../lib/world";
import { director, stream, type Scene } from "./director";
import { applyChanges, lightStage, remember, type Stage } from "../lib/stage";
import { Archive, library } from "./archive";
import { decode } from "../lib/library";
import Timeline from "./timeline";
import "./journey.css";

const Realm = dynamic(() => import("./realm"), { ssr: false });

const hints = [
  "I'm 19 in Manila with ₱100,000 and want to leave college to build a startup",
  "I'm 24, a nurse in Lagos, offered a job in London",
  "I'm a deep-sea welder on Europa who just found something under the ice",
  "I'm 21 and I want to play professional basketball in Tokyo",
  "I'm 35, burned out in Berlin, and I just inherited a vineyard in Portugal",
  "I'm 17 and my band just went viral overnight",
];
const reasons: Record<number, string> = {
  400: "That couldn't be read. Try rephrasing.",
  403: "The story model isn't available. Check STORY_MODEL and its API key.",
  429: "Today's Gemini request limit was reached. It resets at midnight UTC.",
  502: "The story came back incomplete. Try again.",
  504: "The story took too long. Try again.",
};

type Opening = {
  sources?: string[];
  recalled?: boolean;
  profile: Run["profile"];
  moment: Moment;
};
type TurnResult = { via: Choice | null; next: Moment | null };
async function post<T>(
  payload: object,
  signal: AbortSignal,
  partial: (data: unknown) => void,
  retry = true,
): Promise<T> {
  try {
    return await stream<T>(payload, signal, partial);
  } catch (code) {
    if (code === 502 && retry) return post<T>(payload, signal, partial, false);
    throw Error(
      reasons[Number(code)] ?? "The story couldn't continue. Try again.",
    );
  }
}
const message = (e: unknown) =>
  e instanceof Error && e.name === "Error"
    ? e.message
    : "The story couldn't continue. Try again.";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type View =
  | { kind: "landing" }
  | { kind: "forming"; note: string }
  | { kind: "idle" }
  | { kind: "flash"; choice: Choice; index: number; total: number }
  | { kind: "outcome" }
  | { kind: "ending" };

function Composer({
  value,
  set,
  submit,
  placeholder,
  disabled,
  label,
  autoFocus,
}: {
  value: string;
  set: (v: string) => void;
  submit: () => void;
  placeholder: string;
  disabled?: boolean;
  label: string;
  autoFocus?: boolean;
}) {
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }
  return (
    <form
      className="composer"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        submit();
      }}
    >
      <textarea
        aria-label={label}
        rows={1}
        maxLength={autoFocus ? 600 : 200}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        disabled={disabled}
        onChange={(e) => set(e.target.value)}
        onKeyDown={onKey}
      />
      <button aria-label="Submit" disabled={disabled || !value.trim()}>
        <ArrowUp size={18} />
      </button>
    </form>
  );
}

function focusHeading(node: HTMLElement | null) {
  node?.focus({ preventScroll: true });
}

function Delta({
  label,
  n,
  format,
}: {
  label: string;
  n: number;
  format?: (n: number) => string;
}) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduced || !n) return;
    const start = performance.now();
    const id = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / 650);
      setValue(Math.round(Math.abs(n) * (1 - (1 - t) ** 3)));
      if (t === 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [n, reduced]);
  const amount = reduced ? Math.abs(n) : value;
  if (!n) return null;
  return (
    <span className={n > 0 ? "up" : "down"}>
      {label} {n > 0 ? "+" : "−"}
      {format ? format(amount) : amount}
    </span>
  );
}

export default function Journey({
  ai,
  account,
  replay,
  grounding = false,
  memory = false,
  storage = false,
}: {
  ai: boolean;
  account?: React.ReactNode;
  replay?: Run;
  grounding?: boolean;
  memory?: boolean;
  storage?: boolean;
}) {
  const reduced = useReducedMotion() ?? false;
  const [prompt, setPrompt] = useState("");
  const [hint, setHint] = useState(0);
  const [run, setRun] = useState<Run | undefined>(replay);
  const [view, setView] = useState<View>({
    kind: replay ? "ending" : "landing",
  });
  const [error, setError] = useState("");
  const [scenes, setScenes] = useState<Record<number, Scene>>({});
  const [ground, setGround] = useState(false);
  const [draft, setDraft] = useState("");
  const [saveError, setSaveError] = useState(false);
  const [latest, setLatest] = useState<{
    snapshot: string;
    runId: string;
  } | null>(null);
  const runId = useRef("");
  const lastWrite = useRef("");
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    if (replay) return;
    if (account) {
      try {
        const pending = sessionStorage.getItem("branch.signin");
        if (pending) {
          const row = JSON.parse(pending);
          decode(row.snapshot);
          setLatest(row);
          sessionStorage.removeItem("branch.signin");
          runId.current = row.runId;
        }
      } catch {
        /* Storage is optional. */
      }
    }
    if (!storage) return;
    let live = true;
    const load = window.setTimeout(
      () =>
        void library<typeof latest>({ op: "latest" })
          .then((row) => {
            if (live && row && !runId.current) {
              decode(row.snapshot);
              setLatest(row);
            }
          })
          .catch(() => {}),
      0,
    );
    return () => {
      clearTimeout(load);
      live = false;
    };
  }, [storage, replay]);
  function resume(row: NonNullable<typeof latest>) {
    const restored = decode(row.snapshot);
    const last = restored.turns.at(-1)!;
    runId.current = row.runId;
    const controller = new AbortController();
    requests.current = controller;
    setRun(restored);
    setError("");
    if (finished(restored)) setView({ kind: "ending" });
    else if (chosen(last)) {
      const retry = async () => {
        const direct = director(
          restored.turns.length + 1,
          restored.cast,
          restored.profile,
          last.stage?.props.find((p) => p.id === last.stage?.token),
          controller.signal,
          publish(restored.turns.length + 1, controller.signal),
        );
        const result = await post<TurnResult>(
          {
            kind: "turn",
            context: contextFor(restored),
            action: last.pick ?? "resolved",
            resolved: true,
          },
          controller.signal,
          direct,
        );
        return cleanMoment(result.next!, restored.turns);
      };
      next.current = { promise: retry(), retry };
      next.current.promise.catch(() => {});
      setView({ kind: "outcome" });
    } else setView({ kind: "idle" });
  }
  const publish = (year: number, signal: AbortSignal) => (scene: Scene) => {
    if (!signal.aborted)
      setScenes((previous) => ({ ...previous, [year]: scene }));
  };
  const [preview, setPreview] = useState<Stage>();
  function returnToTree() {
    setPreview(undefined);
    requestAnimationFrame(() =>
      document.querySelector<SVGGElement>(".node.on")?.focus(),
    );
  }
  useEffect(() => {
    if (!preview) return;
    function close(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") returnToTree();
    }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [preview]);
  const [custom, setCustom] = useState("");
  const [pendingNext, setPendingNext] = useState(false);
  const busy = useRef(false);
  const session = useRef(0);
  const requests = useRef<AbortController | null>(null);
  useEffect(() => () => requests.current?.abort(), []);
  const next = useRef<{
    promise: Promise<Moment>;
    retry: () => Promise<Moment>;
  } | null>(null);

  useEffect(() => {
    void import("./realm");
  }, []);
  useEffect(() => {
    if (reduced || view.kind !== "landing" || prompt) return;
    const id = setInterval(() => setHint((h) => (h + 1) % hints.length), 4200);
    return () => clearInterval(id);
  }, [reduced, view.kind, Boolean(prompt)]);

  /** Runs one step at a time. `live()` turns false once the player restarts, so stale steps stop. */
  async function guard(fn: (live: () => boolean) => Promise<void>) {
    if (busy.current) return;
    const id = session.current;
    busy.current = true;
    setError("");
    try {
      await fn(() => id === session.current);
    } finally {
      if (id === session.current) busy.current = false;
    }
  }

  function begin() {
    const text = prompt.trim();
    if (!text || !ai) return;
    void guard(async (live) => {
      setView({ kind: "forming", note: "Imagining your world…" });
      try {
        requests.current?.abort();
        requests.current = new AbortController();
        setScenes({});
        runId.current = crypto.randomUUID();
        const signal = requests.current.signal;
        const direct = director(
          1,
          {},
          undefined,
          undefined,
          signal,
          publish(1, signal),
        );
        const data = await post<Opening>(
          { kind: "open", prompt: text, ground },
          signal,
          direct,
        );
        if (!live()) return;
        direct({ ...data.moment, profile: data.profile });
        setRun({
          ...start(text, cleanProfile(data.profile), cleanMoment(data.moment)),
          sources: data.sources,
          recalled: data.recalled,
        });
        setView({ kind: "idle" });
      } catch (e) {
        if (!live()) return;
        setError(message(e));
        setView({ kind: "landing" });
      }
    });
  }

  function play(action: number | string) {
    if (!run) return;
    void guard(async (live) => {
      const snapshot = activeStage!;
      const base = {
        ...run,
        cast: remember(run.cast, snapshot),
        turns: run.turns.map((t, i) =>
          i === run.turns.length - 1 ? { ...t, stage: snapshot } : t,
        ),
      };
      setRun(base);
      const year = base.turns.length;
      const last = year >= YEARS;
      const turn = base.turns[year - 1];
      const isCustom = typeof action === "string";
      const payload = {
        kind: "turn",
        context: contextFor(base, action),
        action,
      };
      const signal = requests.current!.signal;
      const resolve = (choice?: Choice) =>
        choice ? applyChanges(snapshot, choice.changes, base.cast) : snapshot;
      setDraft("");
      // Once Gemini starts the next moment, via is closed. Validate and
      // present it while the remaining choices are still in flight.
      let reveal: (choice: Choice) => void;
      const early = new Promise<Choice>((resolve) => {
        reveal = resolve;
      });
      const fetchTurn = (committed?: Run) => {
        let direct: ReturnType<typeof director> | undefined;
        function partial(value: unknown) {
          const via = (value as { via?: Choice }).via;
          if (isCustom && live() && via?.outcome) setDraft(via.outcome);
          if (last || !(value as { story?: string }).story) return;
          if (
            isCustom &&
            via &&
            !committed &&
            choiceSchema.safeParse(via).success
          )
            reveal(via);
          if (!direct) {
            const visible = resolve(
              isCustom
                ? committed
                  ? chosen(committed.turns.at(-1)!)
                  : via?.changes
                    ? via
                    : undefined
                : turn.moment.choices[action as number],
            );
            direct = director(
              year + 1,
              remember(base.cast, visible),
              base.profile,
              visible.props.find((p) => p.id === visible.token),
              signal,
              publish(year + 1, signal),
            );
          }
          direct(value);
        }
        return post<TurnResult>(
          committed
            ? { ...payload, resolved: true, context: contextFor(committed) }
            : payload,
          signal,
          partial,
          !isCustom,
        ).then((data) => {
          if (data.next) partial({ ...data.next, via: data.via });
          return data;
        });
      };
      const call = isCustom || !last ? fetchTurn() : null;
      call?.catch(() => {});
      setCustom("");
      const alts = isCustom
        ? turn.moment.choices
        : turn.moment.choices.filter((_, i) => i !== action);
      for (const [index, choice] of alts.entries()) {
        setView({ kind: "flash", choice, index, total: alts.length });
        await wait(reduced ? 850 : isCustom ? 1250 : 1650);
        if (!live()) return;
      }
      try {
        let via: Choice | undefined;
        if (isCustom) {
          setView({ kind: "forming", note: `Year ${year} unfolds…` });
          via = cleanChoice(
            await Promise.race([early, call!.then((r) => r.via!)]),
            turn.moment.world,
          );
          if (!live()) return;
        }
        const turns = base.turns.map((t, i) =>
          i === year - 1
            ? isCustom
              ? { ...t, stage: snapshot, custom: via }
              : { ...t, stage: snapshot, pick: action as number }
            : t,
        );
        const updated = {
          ...base,
          cast: remember(base.cast, resolve(chosen(turns[year - 1]))),
          turns,
        };
        setRun(updated);
        setView({ kind: "outcome" });
        if (last) {
          next.current = null;
          return;
        }
        const toMoment = (p: Promise<TurnResult>) =>
          p.then((r) => cleanMoment(r.next!, turns));
        next.current = {
          promise: toMoment(call!),
          retry: () => toMoment(fetchTurn(updated)),
        };
        next.current.promise.catch(() => {});
        setPendingNext(true);
        next.current.promise
          .finally(() => live() && setPendingNext(false))
          .catch(() => {});
      } catch (e) {
        if (!live()) return;
        if (isCustom) setCustom(action);
        setError(message(e));
        setView({ kind: "idle" });
      }
    });
  }

  function proceed() {
    if (!run || view.kind !== "outcome") return;
    if (!next.current) {
      setView({ kind: "ending" });
      return;
    }
    const pending = next.current;
    void guard(async (live) => {
      setView({
        kind: "forming",
        note: `${START_YEAR + run.turns.length} is taking shape…`,
      });
      try {
        const moment = await (error ? pending.retry() : pending.promise);
        if (!live()) return;
        next.current = null;
        setRun(
          (r) =>
            r && { ...r, turns: [...r.turns, { moment, stats: current(r) }] },
        );
        setView({ kind: "idle" });
      } catch (e) {
        if (!live()) return;

        setError(message(e));
        setView({ kind: "outcome" });
      }
    });
  }

  useEffect(() => {
    if (view.kind !== "idle") return;
    function onKey(e: globalThis.KeyboardEvent) {
      if (
        e.repeat ||
        e.isComposing ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as HTMLElement).closest("textarea, input")
      )
        return;
      const i = ["a", "b", "c"].indexOf(e.key.toLowerCase());
      if (i >= 0) play(i);
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  function restart() {
    session.current++;
    requests.current?.abort();
    busy.current = false;
    next.current = null;
    setPendingNext(false);
    setScenes({});
    setPreview(undefined);
    setRun(undefined);
    setPrompt("");
    setGround(false);
    setDraft("");
    setSaveError(false);
    setError("");
    setCustom("");
    setView({ kind: "landing" });
  }

  const turn = run?.turns.at(-1);
  const year = run?.turns.length ?? 1;
  const pick = turn && chosen(turn);
  const activeStage =
    turn?.stage ??
    scenes[year]?.stage ??
    (turn && run
      ? lightStage(turn.moment.world, run.cast, {
          id: "token",
          noun: turn.moment.token,
          relation: "held_by",
        })
      : undefined);
  useEffect(() => {
    if (
      replay ||
      !storage ||
      !run ||
      !(
        view.kind === "idle" ||
        view.kind === "outcome" ||
        view.kind === "ending"
      )
    )
      return;
    const stage = activeStage;
    if (!stage) return;
    const row = {
      runId: runId.current,
      snapshot: JSON.stringify({
        ...run,
        turns: run.turns.map((t, i) =>
          i === run.turns.length - 1 ? { ...t, stage } : t,
        ),
      }),
    };
    if (lastWrite.current === row.snapshot) return;
    lastWrite.current = row.snapshot;
    setLatest(row);
    queue.current = queue.current.then(async () => {
      try {
        await library({ op: "save", ...row });
        setSaveError(false);
      } catch {
        lastWrite.current = "";
        setSaveError(true);
      }
    });
  }, [run, storage, replay, view.kind, Boolean(scenes[year]?.complete)]);
  const forming = scenes[run && pick ? year + 1 : year];
  const phase: RealmPhase = view.kind === "landing" ? "forming" : view.kind;
  const choice = view.kind === "flash" ? view.choice : pick;
  const base =
    phase === "forming" && forming?.stage ? forming.stage : activeStage;
  const stage =
    base && choice && phase !== "forming"
      ? applyChanges(base, choice.changes, run?.cast)
      : base;
  const world = stage?.backdrop ?? null;
  const beat =
    view.kind === "flash"
      ? `${year}-flash-${view.index}`
      : `${year}-${view.kind}`;
  const fade = {
    initial: { opacity: 0, y: reduced ? 0 : 12 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduced ? 0 : -8 },
    transition: {
      duration: reduced ? 0.12 : 0.38,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };

  return (
    <div
      data-stage={
        scenes[year]?.complete ? "complete" : stage ? "assembling" : "waiting"
      }
      className={`journey ${view.kind}`}
    >
      {view.kind !== "landing" && (
        <motion.div
          className="realm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0.2 : 1.6 }}
        >
          <Realm
            world={preview?.backdrop ?? world}
            base={preview ?? base}
            stage={preview ?? stage}
            phase={preview ? "idle" : phase}
            vitals={
              run ? vitals(run) : { health: 70, joy: 60, skill: 30, wealth: 50 }
            }
            year={year}
            beat={beat}
          />
        </motion.div>
      )}
      {view.kind !== "landing" && view.kind !== "ending" && (
        <button className="restart" onClick={restart} aria-label="Start over">
          <RotateCcw size={15} />
        </button>
      )}

      {run && !replay && (
        <div
          className="corner"
          onSubmitCapture={(e) => {
            if (
              !(e.target as HTMLFormElement).hasAttribute("data-signin") ||
              !activeStage
            )
              return;
            try {
              const snapshot = JSON.stringify({
                ...run,
                turns: run.turns.map((t, i) =>
                  i === year - 1 ? { ...t, stage: activeStage } : t,
                ),
              });
              sessionStorage.setItem(
                "branch.signin",
                JSON.stringify({ snapshot, runId: runId.current }),
              );
            } catch {
              /* Continue to AuthKit even if storage is disabled. */
            }
          }}
        >
          {saveError && <span role="status">Autosave unavailable</span>}
          {account}
        </div>
      )}
      <AnimatePresence initial={false} mode="sync">
        {view.kind === "landing" && (
          <motion.div
            key="landing"
            className="landing-view"
            {...fade}
            exit={{
              opacity: 0,
              scale: reduced ? 1 : 0.98,
              filter: reduced ? "none" : "blur(6px)",
            }}
          >
            <p className="ask">What life do you want to see?</p>
            <Composer
              value={prompt}
              set={setPrompt}
              submit={begin}
              placeholder={hints[hint]}
              label="Describe a life"
              disabled={!ai}
              autoFocus
            />
            {grounding && prompt.trim() && (
              <label className="note">
                <input
                  type="checkbox"
                  checked={ground}
                  onChange={(e) => setGround(e.target.checked)}
                />{" "}
                Look up real costs and places · Sends this premise to Firecrawl
              </label>
            )}
            {latest && (
              <button className="resume" onClick={() => resume(latest)}>
                Continue your last life
              </button>
            )}
            {!ai && (
              <p className="note">
                Branch needs a story model. Set STORY_MODEL and its API key,
                or GEMINI_MODEL with GOOGLE_GENERATIVE_AI_API_KEY.
              </p>
            )}
            {error && (
              <p className="note error" role="alert">
                {error}
              </p>
            )}
          </motion.div>
        )}

        {view.kind === "forming" && forming?.reading.story && (!run || pick) ? (
          <div className="beat" role="status">
            <h2>{forming.reading.title}</h2>
            <p className="story">{forming.reading.story}</p>
          </div>
        ) : (
          view.kind === "forming" && (
            <motion.p
              key={"forming" + view.note}
              className="forming-note"
              role="status"
              {...fade}
            >
              {draft && !pick ? draft : view.note}
            </motion.p>
          )
        )}

        {run && turn && view.kind === "idle" && (
          <motion.div key={`idle-${year}`} className="beat" {...fade}>
            <div className="when">
              <span>
                Year {year} of {YEARS}
              </span>
              <span>{START_YEAR + year - 1}</span>
              <span>{turn.moment.world.setting}</span>
            </div>
            <div className="years" aria-hidden>
              {Array.from({ length: YEARS }, (_, i) => (
                <i key={i} className={i < year ? "passed" : ""} />
              ))}
            </div>
            <h2 tabIndex={-1} ref={focusHeading}>
              {turn.moment.title}
            </h2>
            <p className="story" aria-live="polite">
              {turn.moment.story}
            </p>
            {year === 1 && run.recalled && (
              <p className="note">
                An echo of a past life shaped this opening.
              </p>
            )}
            <div className="choices">
              {turn.moment.choices.map((c, i) => (
                <button
                  key={i}
                  aria-keyshortcuts={String.fromCharCode(65 + i)}
                  onClick={() => play(i)}
                >
                  <kbd>{String.fromCharCode(65 + i)}</kbd>
                  {c.label}
                </button>
              ))}
            </div>
            <Composer
              value={custom}
              set={setCustom}
              submit={() => custom.trim() && play(custom.trim())}
              placeholder="Or do something else…"
              label="Your own action"
            />
            {error && (
              <p className="note error" role="alert">
                {error}
              </p>
            )}
          </motion.div>
        )}

        {view.kind === "flash" && (
          <motion.div
            key={beat}
            className="flash-card"
            role="status"
            {...fade}
            transition={{ duration: reduced ? 0.08 : 0.2 }}
          >
            <span className="tag">
              The path not taken · {view.index + 1}/{view.total}
            </span>
            <b>{view.choice.label}</b>
            <p>{view.choice.outcome}</p>
          </motion.div>
        )}

        {run && turn && pick && view.kind === "outcome" && (
          <motion.div
            key={`outcome-${year}`}
            className="beat outcome"
            {...fade}
          >
            <div className="when">
              <span>You chose</span>
              <span>{START_YEAR + year - 1}</span>
              <span>{pick.world.setting}</span>
            </div>
            <h2 tabIndex={-1} ref={focusHeading}>
              {pick.label}
            </h2>
            <p className="story" aria-live="polite">
              {pick.outcome}
            </p>
            <div className="deltas">
              <Delta
                label="Money"
                n={pick.cash}
                format={(n) => money(run, n)}
              />
              <Delta
                label="Health"
                n={current(run).health - turn.stats.health}
              />
              <Delta label="Joy" n={current(run).joy - turn.stats.joy} />
              <Delta
                label={run.profile.focus}
                n={current(run).skill - turn.stats.skill}
              />
            </div>
            <button className="continue" onClick={proceed}>
              {error
                ? "Retry next year"
                : year >= YEARS
                  ? "See your timeline"
                  : pendingNext
                    ? `${START_YEAR + year} is forming…`
                    : `Continue to ${START_YEAR + year}`}
            </button>
            {error && (
              <p className="note error" role="alert">
                {error}
              </p>
            )}
          </motion.div>
        )}

        {run && view.kind === "ending" && (
          <motion.div
            key="ending"
            className={preview ? "ending-view inspecting" : "ending-view"}
            tabIndex={-1}
            ref={focusHeading}
            aria-label="Your timeline"
            role="region"
            {...fade}
            transition={{
              duration: reduced ? 0.2 : 1.2,
              delay: reduced ? 0 : 0.8,
            }}
          >
            <Timeline
              onPreview={setPreview}
              run={run}
              final={apply(
                run.turns[YEARS - 1].stats,
                chosen(run.turns[YEARS - 1])!,
              )}
            />
            {preview && (
              <button
                className="continue back"
                ref={focusHeading}
                onClick={returnToTree}
              >
                Back to timeline
              </button>
            )}
            <Archive
              run={run}
              replay={!!replay}
              storage={storage}
              memory={memory}
            />
            {replay ? (
              <a className="continue" href="/">
                Begin your own life
              </a>
            ) : (
              <button className="continue" onClick={restart}>
                Begin another life
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
