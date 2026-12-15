import { useState, type FormEvent } from "react";
import { demo, opening, settings, start, themes, worlds, inferWorld, story, type World, type Game, type Action, type Settings } from "../lib/simulation";

export function Setup({ current, custom, generate, research, begin }: {
  current: Game; custom: boolean; generate: boolean; research: boolean;
  begin: (config: Settings, game?: Game, research?: boolean) => void;
}) {
  const defaults = custom ? { ...demo, question: "", focus: "My project" } : current.settings;
  const [mode, setMode] = useState<Game["mode"]>(custom ? "story" : current.mode === "ai" && !generate ? "manual" : current.mode);
  const [question, setQuestion] = useState(defaults.question);
  const [chosen, setChosen] = useState<World | "auto">(custom ? "auto" : defaults.world ?? "auto");
  const world = chosen === "auto" ? inferWorld(question) : chosen;
  const options = custom ? [
    { label: "Commit full-time", detail: "Spend savings to protect your time.", income: 0, hours: 40 },
    { label: "Run a small trial", detail: "Keep a part-time income while you test.", income: 10000, hours: 20 },
    { label: "Wait and prepare", detail: "Work and save before making the leap.", income: 20000, hours: 5 },
  ] : current.nodes[0].choices;
  const [error, setError] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const number = (key: string) => Number(data.get(key));
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const config = settings.safeParse({ world: mode === "demo" || (mode === "ai" && chosen === "auto") ? undefined : world, question: field("question"), focus: field("focus"), currency: field("currency"),
      salary: mode === "demo" ? number("salary") : 0, savings: number("savings"), expenses: number("expenses") });
    if (!config.success) return setError("Check your situation, focus and amounts.");
    if (mode === "ai") return begin(config.data, undefined, data.has("research"));
    const first = mode === "demo" ? opening() : mode === "story" ? story(world) : {
      title: "Your first decision", event: "Choose a path to play out the first month.",
      choices: options.map((_, i) => ({ label: field("label" + i), detail: field("detail" + i),
        income: number("income" + i), hours: number("hours" + i) })),
    };
    if (first.choices.some(c => !c.label || !c.detail)) return setError("Give each option a name and tradeoff.");
    begin(config.data, start(config.data, mode, first));
  }
  return <form onSubmit={submit} className="setup">
    <h2>{custom ? "Play your own situation" : "Starting assumptions"}</h2>
    <p>Starts a separate map. Your current map stays in this browser.</p>
    {mode !== "demo" && <label>What are you deciding?
      <textarea required maxLength={280} name="question" value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Should I take a year off to launch my studio?" />
    </label>}
    {mode !== "demo" && <>
      <div className="presets">{worlds.options.map(w => <button type="button" key={w}
        aria-pressed={world===w} onClick={()=>{
          setChosen(w);
          if (!question.trim() || worlds.options.some(k=>themes[k].question===question)) setQuestion(themes[w].question);
        }}>{themes[w].name}</button>)}</div>
      <p>{chosen === "auto" ? mode === "ai" ? "Gemini can change scenes as the story unfolds." : "World suggested from your question." : "Selected world. "}{chosen !== "auto" && <button type="button" onClick={()=>setChosen("auto")}>Auto-select</button>}</p>
    </>}
    {mode === "demo" && <input type="hidden" name="question" value={demo.question} />}
    <div className="pair">
      <label>Currency<select name="currency" defaultValue={defaults.currency}>
        {(mode === "demo" ? ["PHP"] : settings.shape.currency.options).map(c => <option key={c}>{c}</option>)}
      </select></label>
      <label>Time spent on<input key={world} name="focus" readOnly={mode === "demo"} defaultValue={custom ? themes[world].focus : defaults.focus} required maxLength={40} /></label>
      <label>Starting savings<input type="number" min="0" max="100000000" name="savings" defaultValue={defaults.savings} required /></label>
      <label>Monthly expenses<input type="number" min="0" max="1000000" name="expenses" defaultValue={defaults.expenses} required /></label>
      {mode === "demo" && <label>Monthly job offer<input type="number" min="0" max="1000000" name="salary" defaultValue={defaults.salary} required /></label>}
    </div>
    {mode !== "demo" && <label>Options<select value={mode} onChange={e => setMode(e.target.value as Game["mode"])}>
      <option value="story">Play a local story · no API</option>
      <option value="manual">Write my own · local</option>
      {generate && <option value="ai">Generate with Gemini</option>}
    </select></label>}
    {mode === "story" && <p>Use the fictional {themes[world].name.toLowerCase()} storyline with your question and starting amounts. Choose manual options for a custom path.</p>}
    {mode === "manual" && options.map((o, i) => <fieldset key={i}>
      <legend>Path {i + 1}</legend>
      <label>Action<input required maxLength={70} name={"label" + i} defaultValue={o.label} /></label>
      <label>Tradeoff<input required maxLength={180} name={"detail" + i} defaultValue={o.detail} /></label>
      <div className="pair">
        <label>Monthly income<input required type="number" min="-1000000" max="1000000" name={"income" + i} defaultValue={o.income} /></label>
        <label>Hours per week<input required type="number" min="0" max="168" name={"hours" + i} defaultValue={o.hours} /></label>
      </div>
    </fieldset>)}
    {mode === "ai" && <><p>Gemini receives this situation, assumptions and the selected history for new steps. Use fictional information only.</p>
      {research && <label><input type="checkbox" name="research" /> Send the opening question to Firecrawl for research</label>}</>}
    {error && <p role="alert">{error}</p>}
    <button className="primary">{mode === "ai" ? "Generate three choices" : "Start new map"}</button>
  </form>;
}

export function EventForm({ run, hours }: { run: (move: Action) => void; hours: number }) {
  return <form className="setup" onSubmit={e => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    run({ type: "event", description: String(data.get("description")), change: Number(data.get("change")), hours: Number(data.get("hours")) });
  }}>
    <h2>What if something changes?</h2>
    <p>Create a new branch at this date. Set the immediate impact yourself.</p>
    <label>Event<textarea name="description" required maxLength={220} placeholder="What if I lose my biggest client?" /></label>
    <div className="pair">
      <label>One-time cash change<input type="number" required min="-1000000" max="1000000" name="change" defaultValue="0" /></label>
      <label>New hours per week<input type="number" required min="0" max="168" name="hours" defaultValue={hours} /></label>
    </div>
    <button className="primary">Create event fork</button>
  </form>;
}
