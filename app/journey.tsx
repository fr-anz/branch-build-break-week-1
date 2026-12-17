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
import {
  ArrowUp,
  Clock3,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowRight,
  MapPin,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  YEARS,
  finished,
  choiceSchema,
  START_YEAR,
  ageAtYear,
  chosen,
  cleanChoice,
  cleanMoment,
  cleanProfile,
  contextFor,
  current,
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
import { useSound } from "./sound";
import { Interlude } from "./interlude";
import { StateLine } from "./stats";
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
const reasons: Record<string, string> = {
  400: "That couldn't be read. Try rephrasing.",
  403: "The story model isn't available. Check STORY_MODEL and its API key.",
  422: "Branch can't write that story. Try a different direction.",
  429: "Branch has reached a daily request limit. Try again after midnight UTC.",
  502: "The story came back incomplete. Try again.",
  504: "The story took too long. Try again.",
  support:
    "It sounds like you might be going through something really hard. You don't have to face it alone. If you are thinking about suicide or self-harm, please reach out now: in the US, call or text 988. Elsewhere, find a free, confidential helpline at",
};
function Alert({ text }: { text: string }) {
  return (
    <p className="note error" role="alert">
      {text}
      {text === reasons.support && (
        <>
          {" "}
          <a href="https://findahelpline.com" target="_blank" rel="noreferrer">
            findahelpline.com
          </a>
          .
        </>
      )}
    </p>
  );
}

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
      reasons[String(code)] ?? "The story couldn't continue. Try again.",
    );
  }
}
const message = (e: unknown) =>
  e instanceof Error && e.name === "Error"
    ? e.message
    : "The story couldn't continue. Try again.";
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
      <button
        aria-label={autoFocus ? "Begin life" : "Submit your action"}
        disabled={disabled || !value.trim()}
      >
        <ArrowUp size={18} />
      </button>
    </form>
  );
}

function focusHeading(node: HTMLElement | null) {
  node?.focus({ preventScroll: true });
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
  const [showLimits, setShowLimits] = useState(ai && !replay);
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
  const [saveState, setSaveState] = useState<"saving" | "saved" | "error">(
    "saving",
  );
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
    sound.start();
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
          controller.signal,
          publish(restored.turns.length + 1, controller.signal),
          restored.prompt,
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
  const [custom, setCustom] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const finishFlash = useRef<((skip: boolean) => void) | null>(null);
  async function showPaths(choices: Choice[], selected?: number) {
    const paths = choices.filter((_, i) => i !== selected);
    for (const [index, choice] of paths.entries()) {
      setView({ kind: "flash", choice, index, total: paths.length });
      const skip = await new Promise<boolean>((resolve) => {
        finishFlash.current = resolve;
      });
      finishFlash.current = null;
      if (skip) break;
    }
  }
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
    if (showLimits || reduced || view.kind !== "landing" || prompt) return;
    const id = setInterval(() => setHint((h) => (h + 1) % hints.length), 4200);
    return () => clearInterval(id);
  }, [showLimits, reduced, view.kind, Boolean(prompt)]);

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
    sound.start();
    void guard(async (live) => {
      setView({ kind: "forming", note: "Writing your first year…" });
      try {
        requests.current?.abort();
        requests.current = new AbortController();
        setScenes({});
        runId.current = crypto.randomUUID();
        const signal = requests.current.signal;
        const direct = director(1, {}, undefined, signal, publish(1, signal), text);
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
      sound.play("choose");
      setCollapsed(false);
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
      // Once the model starts the next moment, via is closed. Validate and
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
              signal,
              publish(year + 1, signal),
              base.prompt,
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
      await showPaths(
        turn.moment.choices,
        typeof action === "number" ? action : undefined,
      );
      if (!live()) return;
      try {
        let via: Choice | undefined;
        if (isCustom) {
          setView({
            kind: "forming",
            note: `Writing the outcome of your decision…`,
          });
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
    setCollapsed(false);
    if (!next.current) {
      setView({ kind: "ending" });
      return;
    }
    sound.play("advance");
    const pending = next.current;
    void guard(async (live) => {
      setView({
        kind: "forming",
        note: `Writing the next year, ${START_YEAR + run.turns.length}…`,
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
    if (view.kind !== "idle" && view.kind !== "outcome") return;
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
      if (view.kind === "outcome") {
        if (
          e.key === "Enter" &&
          !(e.target as HTMLElement).closest("button,summary,a")
        )
          proceed();
        return;
      }
      if (collapsed) return;
      const i = ["a", "b", "c"].indexOf(e.key.toLowerCase());
      if (i >= 0) play(i);
    }
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  function restart() {
    lastWrite.current = "";
    session.current++;
    finishFlash.current?.(true);
    setCollapsed(false);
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
    setSaveState("saving");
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
      ? lightStage(turn.moment.world, run.cast, turn.moment.story)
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
    setSaveState("saving");
    queue.current = queue.current.then(async () => {
      try {
        await library({ op: "save", ...row });
        if (lastWrite.current === row.snapshot) setSaveState("saved");
      } catch {
        if (lastWrite.current === row.snapshot) {
          lastWrite.current = "";
          setSaveState("error");
        }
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
  const sound = useSound(
    preview?.backdrop ??
      (view.kind === "flash" ? base?.backdrop : world) ??
      null,
    view.kind !== "landing",
  );
  useEffect(() => {
    if (error) sound.play("error");
    else if (view.kind === "flash") sound.play("flash");
    else if (view.kind === "ending" && !replay) sound.play("ending");
    else if (view.kind === "outcome" && pick && turn && run) {
      const after = current(run);
      const score =
        after.health +
        after.joy +
        after.skill -
        turn.stats.health -
        turn.stats.joy -
        turn.stats.skill;
      sound.play((score || pick.cash) < 0 ? "loss" : "gain");
      sound.changes([
        pick.cash,
        after.health - turn.stats.health,
        after.joy - turn.stats.joy,
        after.skill - turn.stats.skill,
      ]);
    }
  }, [beat, error]);
  const fade = {
    initial: { opacity: 0, y: reduced ? 0 : 12 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduced ? 0 : -8 },
    transition: {
      duration: reduced ? 0.12 : 0.24,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  };

  return (
    <main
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
          transition={{ duration: reduced ? 0.2 : 0.55 }}
        >
          <Realm
            world={preview?.backdrop ?? world}
            base={preview ?? base}
            stage={preview ?? stage}
            phase={phase}
            vitals={
              run ? vitals(run) : { health: 70, joy: 60, skill: 30, wealth: 50 }
            }
            year={year}
            beat={beat}
          />
        </motion.div>
      )}
      <div className="toolbar" hidden={view.kind === "flash"}>
        {view.kind !== "landing" && view.kind !== "ending" && (
          <button title="Start over" onClick={restart} aria-label="Start over">
            <RotateCcw size={18} />
          </button>
        )}
        <div className="volume">
          <button
            onClick={sound.toggle}
            title={sound.volume ? "Mute sound" : "Turn on sound"}
            aria-label={sound.volume ? "Mute sound" : "Turn on sound"}
          >
            {sound.volume ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <input
            aria-label="Volume"
            type="range"
            min="0"
            max="100"
            value={sound.volume}
            onChange={(e) => sound.change(+e.target.value)}
          />
        </div>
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
            {saveState === "error" && view.kind !== "ending" && (
              <span role="status">Autosave unavailable</span>
            )}
            {account}
          </div>
        )}
      </div>
      <AnimatePresence initial={false} mode="sync">
        {view.kind === "landing" && showLimits && (
          <section key="limits" className="landing-view" aria-labelledby="limits-title">
            <div className="limit-notice">
              <p className="limit-label">
                <Clock3 size={17} aria-hidden="true" /> Shared API limits
              </p>
              <h1 className="ask" id="limits-title">Before you begin</h1>
              <p>
                Everyone shares a daily request limit. Writing your story and
                building each 3D scene can take several requests.
              </p>
              <p>
                If the app is busy, a new year or scene may take longer or fail
                to load. Wait a minute before trying again. If you see a daily
                limit message, come back after midnight UTC.
              </p>
              <button className="continue" onClick={() => setShowLimits(false)}>
                Continue to prompt <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          </section>
        )}
        {view.kind === "landing" && !showLimits && (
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
            <h1 className="ask">What life do you want to see?</h1>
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
                Send my premise to Firecrawl to look up real costs and places.
              </label>
            )}
            {latest && (
              <button className="resume" onClick={() => resume(latest)}>
                Continue your last life
              </button>
            )}
            {!ai && (
              <p className="note">
                Set OPENAI_API_KEY for Luna or GOOGLE_GENERATIVE_AI_API_KEY for Gemini.
              </p>
            )}
            {error && <Alert text={error} />}
          </motion.div>
        )}

        {view.kind === "forming" && !run && !forming?.reading.story && (
          <motion.p
            key="writing"
            className="forming-note"
            role="status"
            {...fade}
          >
            {view.note}
          </motion.p>
        )}
        {view.kind === "flash" && run && (
          <Interlude
            key={beat}
            {...view}
            age={ageAtYear(run.profile.age, year)}
            year={START_YEAR + year - 1}
            finish={finishFlash}
          />
        )}
        {view.kind !== "landing" &&
          view.kind !== "flash" &&
          view.kind !== "ending" &&
          (run || forming?.reading.story) && (
            <motion.section
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.14 : 0.32 }}
              key="sheet"
              className={`sheet ${collapsed ? "collapsed" : ""}`}
              aria-label="Story"
            >
              {run && turn && (
                <>
                  <StateLine
                    run={run}
                    stats={current(run)}
                    before={view.kind === "outcome" ? turn.stats : undefined}
                  />
                  <button
                    className="fold"
                    aria-expanded={!collapsed}
                    aria-controls="chapter"
                    aria-label={collapsed ? "Show story" : "Hide story"}
                    onClick={() => setCollapsed(!collapsed)}
                  >
                    {collapsed ? <ChevronUp /> : <ChevronDown />}
                  </button>
                </>
              )}
              <div key={beat} id="chapter" hidden={collapsed}>
                {run && turn && view.kind !== "forming" && (
                  <div className="when">
                    <span>
                      Year {year} of {YEARS}
                    </span>
                    <span>{START_YEAR + year - 1}</span>
                    <span>Age {ageAtYear(run.profile.age, year)}</span>
                    <span>
                      <MapPin size={16} aria-hidden />
                      {(pick ?? turn.moment).world.setting}
                    </span>
                  </div>
                )}
                {view.kind === "forming" && (
                  <div className="beat">
                    {forming?.reading.story && (!run || pick) ? (
                      <>
                        <h2>{forming.reading.title}</h2>
                        <p className="story">{forming.reading.story}</p>
                        <p className="waiting" role="status">
                          Preparing your choices…
                        </p>
                      </>
                    ) : (
                      <>
                        {draft && !pick && <p className="story">{draft}</p>}
                        <p className="waiting" role="status">
                          {view.note}
                        </p>
                      </>
                    )}
                  </div>
                )}
                {run && turn && view.kind === "idle" && (
                  <motion.div key={beat} className="beat" {...fade}>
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
                    <div className="decision">
                      <h3>What will you do?</h3>
                    </div>
                    <div
                      className="choices"
                      role="group"
                      aria-label="Choose an action"
                    >
                      {turn.moment.choices.map((c, i) => (
                        <button
                          key={i}
                          aria-keyshortcuts={String.fromCharCode(65 + i)}
                          onPointerEnter={(e) => {
                            if (e.pointerType === "mouse") sound.play("hover");
                          }}
                          onClick={() => play(i)}
                        >
                          <kbd>{String.fromCharCode(65 + i)}</kbd>
                          <span>{c.label}</span>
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
                    {error && <Alert text={error} />}
                  </motion.div>
                )}

                {run && turn && pick && view.kind === "outcome" && (
                  <motion.div key={beat} className="beat outcome" {...fade}>
                    <h2 tabIndex={-1} ref={focusHeading}>
                      You chose “{pick.label}”
                    </h2>
                    <p className="story" aria-live="polite">
                      {pick.outcome}
                    </p>
                    <button className="continue" onClick={proceed}>
                      {error
                        ? "Retry next year"
                        : year >= YEARS
                          ? "See your timeline"
                          : `Continue to ${START_YEAR + year}`}{" "}
                      <ArrowRight size={19} />
                    </button>
                    {pendingNext && (
                      <p className="waiting" role="status">
                        Writing next year’s story…
                      </p>
                    )}
                    <button
                      className="alternatives"
                      onClick={async () => {
                        const id = session.current;
                        await showPaths(turn.moment.choices, turn.pick);
                        if (id === session.current)
                          setView({ kind: "outcome" });
                      }}
                    >
                      <RotateCcw size={16} aria-hidden />
                      Revisit the paths you didn’t take
                    </button>
                    {error && <Alert text={error} />}
                  </motion.div>
                )}
              </div>
            </motion.section>
          )}
        {run && view.kind === "ending" && (
          <motion.div
            key="ending"
            className="ending-view"
            tabIndex={-1}
            ref={focusHeading}
            aria-label="Your timeline"
            role="region"
            {...fade}
            transition={{
              duration: reduced ? 0.2 : 0.45,
            }}
          >
            <Timeline
              run={run}
              onPreview={setPreview}
              restart={
                replay ? (
                  <a className="continue" href="/">
                    Play your own life <ArrowRight size={18} />
                  </a>
                ) : (
                  <button className="continue" onClick={restart}>
                    Start a new life <ArrowRight size={18} />
                  </button>
                )
              }
            >
              <Archive
                saveState={saveState}
                run={run}
                replay={!!replay}
                storage={storage}
                memory={memory}
              />
            </Timeline>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
