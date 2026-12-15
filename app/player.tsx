"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpLeft, Check, GitFork, GitCompare, Share2, Bookmark, X, Plus, Trash2 } from "lucide-react";
import { compare, demo, generatedScene, knownChild, lineage, play, simulation, sources, start,
  type Game, type Action, type Step, type Settings, type Provider } from "../lib/simulation";
import { listGames, loadGame, removeGame, saveGame, locationLabel, readLink, shareLink, type Entry } from "../lib/library";
import { EventForm, Setup } from "./player-forms";
import Viewer, { type View } from "./world/viewer";
import "./player.css";

const dates = ["Jan 1", "Jan 31", "Feb 28", "Mar 31", "Apr 30", "May 31", "Jun 30"];
const draftKey = "branch.drafts.v1";
type Panel = "new" | "settings" | "event" | "library" | "compare" | "share";
type Draft = { id: string; date: number; game: Game };

function storedDrafts(): Draft[] {
  const items: Draft[] = JSON.parse(localStorage.getItem(draftKey) ?? "[]");
  return items.filter(item => simulation.safeParse(item.game).success);
}

async function generateScene(body: object) {
  const response = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error("Generation unavailable. Check quota or credentials. Your map is unchanged.");
  const data = await response.json();
  return { scene: generatedScene.parse(data.scene), links: sources.parse(data.sources) };
}
const expand: Provider = async context => (await generateScene({ kind: "expand", ...context })).scene;

function Modal({ close, children }: { close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onCancel={e => { e.preventDefault(); close(); }} aria-label="Simulation controls">
    <button className="close" aria-label="Close" onClick={close}><X size={18} /></button>{children}
  </dialog>;
}

function MapTree({ game, jump, preview }: { game: Game; jump: (id: number) => void; preview?: (index: number) => void }) {
  const path = new Set(lineage(game, game.selected).map(n => n.id));
  function branch(n: Step): ReactNode {
    const children = game.nodes.filter(c => c.parent === n.id);
    return <li key={n.id} className={path.has(n.id) ? "traced" : ""}>
      <button onClick={() => jump(n.id)} aria-current={game.selected === n.id ? "step" : undefined}>
        <span>{dates[n.month]} · #{n.id + 1}</span>
        {n.incoming?.type === "event" ? n.event : n.parent !== null && game.nodes[n.parent].choices.length > 1 ? n.label : n.title}
        {n.month === 6 && <span>{currency(game, n.balance)} · {n.hours} h/week</span>}
      </button>
      {children.length > 0 && <ul className={children.length > 1 ? "split" : ""}>{children.map(branch)}</ul>}
      {preview && n.id === game.selected && !children.length && n.choices.length > 1 &&
        <ul className="split preview">{n.choices.map((c, i) => <li key={i}>
          <button onClick={() => preview(i)}>
            <span>Option {String.fromCharCode(65 + i)} · {dates[n.month + 1]}</span>{c.label}
          </button>
        </li>)}</ul>}
    </li>;
  }
  return <nav aria-label="Timeline map" className="tree"><ul>{branch(game.nodes[0])}</ul></nav>;
}

function currency(game: Game, amount: number, signed = false) {
  return (signed && amount > 0 ? "+" : "") + game.settings.currency + " " + amount.toLocaleString("en-US");
}

function Comparison({ game, other, setOther, jump }: {
  game: Game; other: number; setOther: (id: number) => void; jump: (id: number) => void;
}) {
  const a = game.nodes[game.selected], b = game.nodes[other];
  const diff = compare(game, a.id, b.id);
  const fork = diff.shared.at(-1)!;
  return <>
    <h2>Compare futures</h2>
    <p>Shared history through {dates[fork.month]}</p>
    <p className="trail">{diff.shared.map(n => n.title).join(" → ")}</p>
    <label>Compare the current step with<select value={other} onChange={e => setOther(+e.target.value)}>
      {game.nodes.filter(n => n.id !== a.id).map(n => <option key={n.id} value={n.id}>#{n.id + 1} · {dates[n.month]} · {n.label} · {currency(game, n.balance)}</option>)}
    </select></label>
    <div className="pair outcomes">
      {[a, b].map((node, i) => <div key={node.id}>
        <small>{dates[node.month]} · #{node.id + 1}</small>
        <b>{(i ? diff.right : diff.left)[0]?.label ?? "Shared step"}</b>
        <p>{currency(game, node.balance)}</p><p>{node.hours} h/week</p>
        <button onClick={() => jump(node.id)}>Open step</button>
      </div>)}
    </div>
    <h3>Current minus comparison</h3>
    <p>{currency(game, diff.money, true)} · {diff.hours > 0 ? "+" : ""}{diff.hours} h/week for {game.settings.focus}</p>
    {a.month !== b.month && <p>These steps cover different lengths of time.</p>}
    <p>Starting savings {currency(game, game.settings.savings)}. Monthly expenses {currency(game, game.settings.expenses)}. Hours are weekly schedules at each endpoint.</p>
    {[diff.left, diff.right].map((steps, i) => <div key={i} className="ledger">
      <b>{i ? "Comparison" : "Current"} · changes since the fork</b>
      {!steps.length && <p>No further changes</p>}
      {steps.map(n => <p key={n.id}>{dates[n.month]} · {n.incoming?.type === "event" ? n.label + " · " + currency(game, n.incoming.change, true) :
        n.label + " · income " + currency(game, n.income)} · {n.hours} h/week</p>)}
    </div>)}
  </>;
}

export default function Player({ generate, research, children }: { generate: boolean; research: boolean; children: ReactNode }) {
  const [game, setGame] = useState(() => start());
  const [view, setView] = useState<View>("world");
  const [draft, setDraft] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [saved, setSaved] = useState<Entry[]>([]);
  const [panel, setPanel] = useState<Panel>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [shared, setShared] = useState(false);
  const [link, setLink] = useState("");
  const [other, setOther] = useState(0);
  const current = game.nodes[game.selected];
  const parent = current.parent === null ? null : game.nodes[current.parent];
  const config = game.settings;
  const path = lineage(game, current.id);
  const previous = path.slice(0, -1).reverse().find(n => n.choices.length > 1) ?? parent;
  const money = (value: number, signed = false) => currency(game, value, signed);

  useEffect(() => {
    function refresh() { location.reload(); }
    window.addEventListener("hashchange", refresh);
    return () => window.removeEventListener("hashchange", refresh);
  }, []);

  useEffect(() => {
    if (location.hash.startsWith("#view=")) {
      setShared(true);
      readLink(location.hash).then(setGame).catch(() => setNotice("This shared map is invalid or incomplete. Showing the sample."));
      return;
    }
    try {
      const valid = storedDrafts();
      setDrafts(valid);
      if (valid.length) { setGame(valid[0].game); setDraft(valid[0].id); }
    } catch { setNotice("Browser storage is unavailable. Keep this tab open."); }
  }, []);

  function open(panel?: Panel) { setNotice(""); setPanel(panel); }
  function update(next: Game, id = draft || crypto.randomUUID()) {
    setGame(next);
    setView("world");
    open();
    if (shared) return;
    try {
      const stored = storedDrafts();
      // If another tab advanced this map, keep its history and fork our draft.
      const latest = stored.find(item => item.id === id);
      const previous = drafts.find(item => item.id === id);
      if (latest && latest.date !== previous?.date) id = crypto.randomUUID();
      const items = [{ game: next, id, date: Date.now() }, ...stored.filter(item => item.id !== id)];
      localStorage.setItem(draftKey, JSON.stringify(items));
      setDraft(id);
      setDrafts(items);
    } catch { setNotice("Autosave failed. Save a copy before closing this tab."); }
  }
  function jump(id: number) {
    update({ ...game, selected: id });
    if (window.innerWidth <= 780) document.querySelector(".workspace")?.scrollIntoView();
  }

  async function attempt(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try { await task(); }
    catch (error) { setNotice(error instanceof Error && error.name === "Error" ? error.message : "Could not finish. Your current timeline is unchanged."); }
    finally { setBusy(false); }
  }

  function run(move: Action) {
    void attempt(async () => {
      const next = await play(game, move, generate ? expand : undefined);
      update(next);
      if (window.innerWidth <= 780) document.querySelector(".workspace")?.scrollIntoView();
    });
  }
  function begin(settings: Settings, manual?: Game, search = false) {
    void attempt(async () => {
      if (manual) return update(manual, crypto.randomUUID());
      const result = await generateScene({ kind: "start", settings, research: search });
      update(start(settings, "ai", result.scene, result.links), crypto.randomUUID());
    });
  }
  function compareWith() {
    const candidates = game.nodes.filter(n => n.id !== current.id).reverse();
    const match = candidates.find(n => n.month === current.month) ?? candidates[0];
    setOther(match.id);
    open("compare");
  }

  const status = <div role="status" className="notice">{busy ? "Working…" : notice}</div>;
  return <main className="player">
    <header>
      <strong><GitFork size={25} />Branch</strong>
      {shared ? <a href="/">Open my workspace</a> : <>
        <a href="/">Life simulator</a><a href="/runway">USD explorer</a>{children}
        <button disabled={busy} onClick={() => { open("library"); void attempt(async () => setSaved(await listGames())); }}>My maps</button>
        <button disabled={busy} onClick={() => open("new")} className="primary"><Plus size={16} />New situation</button>
      </>}
    </header>
    <div className="intro">
      <small>{shared ? "Read-only snapshot" : game.mode === "demo" ? "Student founder · Philippines" : game.mode === "ai" ? "AI scenario" : game.mode === "story" ? "Local story" : "Your scenario"} / Six months</small>
      <h1>{config.question}</h1>
      <div className="tools">
        {!shared && <>
          <button disabled={busy} onClick={() => open("settings")}>Edit assumptions</button>
          <button disabled={busy} onClick={() => void attempt(async () => { await saveGame(game); setNotice("Saved a snapshot to " + locationLabel + "."); })}><Bookmark size={15} />Save</button>
          <button disabled={busy} onClick={() => void attempt(async () => { setLink(await shareLink(game)); open("share"); })}><Share2 size={15} />Share</button>
        </>}
        <button disabled={busy || game.nodes.length < 2} onClick={compareWith}><GitCompare size={16} />Compare</button>
      </div>
      {!panel && status}
    </div>
    <div className="workspace" inert={busy}>
      <Viewer game={game} jump={jump} view={view} change={setView}
        choose={shared ? undefined : index => run({ type:"choose",index })}>
      <div className="map">
        <div className="map-head"><small>Timeline map</small><span>{game.nodes.length} {game.nodes.length === 1 ? "step" : "steps"}</span></div>
        <MapTree game={game} jump={jump} preview={shared || game.mode === "ai" ? undefined : index => run({ type: "choose", index })} />
        {game.nodes.length === 1 && <p>Choose a path to grow your map. Revisit any step to try another choice.</p>}
      </div>
      </Viewer>
      <article>
        <div className="now"><b>{dates[current.month]} · {current.month ? "Month " + current.month + " of 6" : "Starting point"}</b>
          {parent && <button onClick={() => { jump(previous!.id); setView("timeline"); }}><ArrowUpLeft size={16} />Rewind to {previous!.title}</button>}
        </div>
        <div className="metrics">
          <div><small>Savings</small><b>{money(current.balance)}</b>
            <span>{parent ? money(current.balance - parent.balance, true) + " this step" : "Starting balance"}</span></div>
          <div><small>{config.focus} time</small><b>{current.hours} h/week</b>
            <span>{parent ? (current.hours - parent.hours > 0 ? "+" : "") + (current.hours - parent.hours) + " h/week this step" : "Before choosing"}</span></div>
        </div>
        <div className="scene" aria-live="polite">
          <small>{current.incoming?.type === "event" ? "Player event" : game.mode === "ai" && current.month < 6 ? "Fictional AI event" : "Hypothetical scenario"}</small>
          <h2>{current.title}</h2><p>{current.event}</p>
        </div>
        <div className="actions">
          {current.choices.map((choice, index) => {
            const move = { type: "choose", index } as const;
            const child = knownChild(game, move);
            const ai = game.mode === "ai" && current.month < 5 && !child;
            if (shared && !child) return null;
            return <button key={index} onClick={() => child ? jump(child.id) : run(move)}>
              <span className="letter">{String.fromCharCode(65 + index)}</span>
              <span><b>{choice.label}</b><span>{choice.detail}</span>
                <em>{money(choice.income - config.expenses, true)}/mo · {choice.hours} h/week{child ? " · Revisit" : ai ? " · Generate with Gemini" : ""}</em>
              </span>{child ? <Check size={18} /> : <ArrowRight size={18} />}
            </button>;
          })}
          {current.month === 6 && <button className="primary" onClick={compareWith}>Compare this outcome <GitCompare size={18} /></button>}
        </div>
        {!shared && <button className="event" onClick={() => open("event")}><Plus size={16} />Introduce an event</button>}
        <details><summary>How this is calculated</summary>
          <p>{game.mode === "ai" ? "You set the starting amounts. Gemini suggests income and time." : game.mode === "manual" ? "Your inputs determine the initial options." : "Income and hours are fictional assumptions."} {money(config.savings)} initially. Every full month adds the chosen income and subtracts {money(config.expenses)} for expenses. Events can add a one-time adjustment. No interest or taxes.</p>
          {path.slice(1).map(n => <p key={n.id}>{dates[n.month]} · {n.incoming?.type === "event" ? "Player adjustment " + money(n.incoming.change, true) : "Income " + money(n.income)} · {n.hours} h/week</p>)}
        </details>
        {game.sources.length > 0 && <div className="sources"><small>Research context · events remain fictional</small>
          {game.sources.map((s, i) => <a key={i} href={s.url} target="_blank" rel="noreferrer">{s.title}</a>)}</div>}
      </article>
    </div>
    <footer>Hypothetical outcomes, not predictions or advice. {!shared && "Drafts stay in this browser. Save creates a separate snapshot."}</footer>
    {panel && <Modal close={() => { if (!busy) open(); }}>
      <div inert={busy}>
        {(panel === "new" || panel === "settings") && <Setup current={game} custom={panel === "new"} generate={generate} research={research} begin={begin} />}
        {panel === "event" && <EventForm hours={current.hours} run={run} />}
        {panel === "compare" && <Comparison game={game} other={other} setOther={setOther} jump={jump} />}
        {panel === "share" && <>
          <h2>Share a read-only map</h2>
          <p>Anyone with the link can read every branch, amount and custom event. The link contains a copy. It cannot be revoked and won’t update. On localhost it opens only where this app is running.</p>
          <input readOnly aria-label="Snapshot link" value={link} onFocus={e => e.target.select()} />
          <button className="primary" onClick={() => void attempt(async () => { await navigator.clipboard.writeText(link); setNotice("Link copied."); })}>Copy link</button>
        </>}
        {panel === "library" && <>
          <h2>My maps</h2>
          <button onClick={() => update(start(demo), crypto.randomUUID())}>Play the student demo</button>
          <h3>Browser drafts</h3>
          {drafts.map(item => <div key={item.id} className="entry"><button onClick={() => update(item.game, item.id)}>{item.game.settings.question} · {dates[item.game.nodes[item.game.selected].month]} · {item.game.nodes.length} steps</button>
            {item.id !== draft && <button aria-label="Delete draft" onClick={() => {
              if (!confirm("Delete this draft?")) return;
              const rest = storedDrafts().filter(d => d.id !== item.id);
              localStorage.setItem(draftKey, JSON.stringify(rest)); setDrafts(rest);
            }}><Trash2 size={16} /></button>}</div>)}
          <h3>Saved snapshots · {locationLabel}</h3>
          {!saved.length && !busy && <p>No snapshots loaded.</p>}
          {saved.map(item => <div key={item.id} className="entry">
            <button onClick={() => void attempt(async () => update(await loadGame(item.id), crypto.randomUUID()))}>{item.question} · {new Date(item.date).toLocaleString()}</button>
            <button aria-label="Delete snapshot" onClick={() => { if (confirm("Delete this snapshot?")) void attempt(async () => { await removeGame(item.id); setSaved(await listGames()); }); }}><Trash2 size={16} /></button>
          </div>)}
        </>}
      </div>
      {status}
    </Modal>}
  </main>;
}
