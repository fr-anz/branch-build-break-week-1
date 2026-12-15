"use client";

import { useState, useEffect, useRef, useEffectEvent, type FormEvent } from "react";
import { ReactFlow, Controls, Position, Background, useReactFlow } from "@xyflow/react";
import { ConvexReactClient } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { GitFork, RotateCcw } from "lucide-react";
import { example, scenario, projectBalance, type Scenario } from "../lib/scenario";

const usd = (value: number) => value.toLocaleString("en-US", {
  style: "currency", currency: "USD", maximumFractionDigits: 0,
});
const latest = makeFunctionReference<"query">("examples:latest");

const fitOptions = { padding: 16, maxZoom: 1.2 };

function FitOnResize({ container }: { container: React.RefObject<HTMLDivElement | null> }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    if (!container.current) return;
    let frame: number;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => void fitView(fitOptions));
    });
    observer.observe(container.current);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [container, fitView]);
  return null;
}

export default function Explorer({ generate, research, children }: { generate: boolean; research: boolean; children: React.ReactNode }) {
  const graph = useRef<HTMLDivElement>(null);
  const [canPan, setCanPan] = useState(false);
  useEffect(() => {
    const pointer = window.matchMedia("(pointer: fine)");
    const update = () => setCanPan(pointer.matches);
    update();
    pointer.addEventListener("change", update);
    return () => pointer.removeEventListener("change", update);
  }, []);

  const [links, setLinks] = useState<{title: string; url: string}[]>([]);
  const [sample, setSample] = useState(example);
  const [custom, setCustom] = useState<Scenario>();
  const [cash, setCash] = useState(12000);
  const [months, setMonths] = useState(6);
  const [selected, select] = useState(1);
  const [status, setStatus] = useState("");
  const plan = custom ?? sample;
  const [edits, setEdits] = useState<Record<number, number>>({});
  const paths = plan.paths.map((path, i) => {
    const monthlyNet = edits[i] ?? path.monthlyNet;
    return { ...path, monthlyNet, ...projectBalance(cash, monthlyNet, months) };
  });
  const active = paths[selected];

  function edit(index: number, value: number) {
    select(index);
    setEdits(current => ({ ...current, [index]: value }));
  }

  const receiveSample = useEffectEvent((next: Scenario) => {
    if (JSON.stringify(next) === JSON.stringify(sample)) return;
    setSample(next);
    if (!custom) setEdits({});
  });

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!url) return;
    const client = new ConvexReactClient(url);
    const watch = client.watchQuery(latest, {});
    const unsubscribe = watch.onUpdate(() => {
      const result = scenario.safeParse(watch.localQueryResult());
      if (result.success) receiveSample(result.data);
    });
    return () => { unsubscribe(); void client.close(); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus("Generating...");
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: form.get("question"), research: form.has("research") }),
      });
      if (!response.ok) throw new Error();
      const result = await response.json();
      setCustom(scenario.parse(result));
      setLinks(result.sources);
      setEdits({});
      setStatus("");
    } catch {
      setStatus("Could not generate. Check configuration and quota.");
    }
  }

  const nodes = [
    { id: "root", type: "input", position: { x: 0, y: 140 },
      sourcePosition: Position.Right, data: { label: <><small>Today</small>{usd(cash)}</> } },
    ...paths.map((path, i) => ({
      id: String(i), type: "output", position: { x: 200, y: i * 140 },
      targetPosition: Position.Left, className: selected === i ? "active" : "",
      data: { label: <><small>{path.title}</small><span className={path.balance < 0 ? "gap" : ""} data-large={Math.abs(path.balance) >= 1000000}>{usd(path.balance)}</span>
        <em>{path.firstShortfall ? `Gap from month ${path.firstShortfall}` : `After ${months} ${months === 1 ? "month" : "months"}`}</em></> },
    })),
  ];
  const edges = plan.paths.map((_, i) => ({
    id: `to-${i}`, source: "root", target: String(i),
    style: { stroke: selected === i ? "#20664e" : "#a4afa4", strokeWidth: selected === i ? 3 : 1.5 },
  }));

  return <main>
    <header className="flex flex-wrap gap-3 items-center justify-between">
      <strong className="flex items-center gap-2"><GitFork size={24} /><a href="/">Branch · Player</a></strong>
      {children}
      <button onClick={() => { setEdits({}); setCustom(undefined); setCash(12000); setMonths(6); select(1); setStatus(""); }}>
        <RotateCcw size={15} /> Reset example
      </button>
    </header>
    <small>{custom ? "AI scenario" : "Sample scenario"} / Runway explorer</small>
    <h1>{plan.question}</h1>
    {generate && <form onSubmit={submit} className="flex flex-wrap items-center gap-4 mb-6">
      <input name="question" required minLength={5} maxLength={100} aria-label="Career decision" placeholder="Ask a career question" />
      {research && <label><input type="checkbox" name="research" /> Send question to Firecrawl for research</label>}
      <button disabled={status === "Generating..."}>Generate with Gemini</button>
      <span role="status">{status}</span>
    </form>}
    {custom && links.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer" className="block underline">{link.title}</a>)}
    <section>
      <aside>
        <label>Starting savings <b>{usd(cash)}</b>
          <input type="range" min="0" max="50000" step="500" value={cash} onChange={e => setCash(+e.target.value)} />
        </label>
        <label>Time horizon <b>{months} mo</b>
          <input type="range" min="1" max="24" value={months} onChange={e => setMonths(+e.target.value)} />
        </label>
        <small>Monthly net change · USD</small>
        <div className="rates">
          {paths.map((path, i) => {
            const negative = path.monthlyNet < 0 || Object.is(path.monthlyNet, -0);
            const amount = Math.abs(path.monthlyNet);
            return <div className="rate" key={i}>
              <button aria-pressed={selected === i} onClick={() => select(i)}>{path.title}</button>
              <button className="sign" onClick={() => edit(i, -path.monthlyNet)}
                aria-label={`${path.title} – switch to monthly ${negative ? "gain" : "loss"}`}>
                {negative ? "−" : "+"}
              </button>
              <input type="number" min="0" max="100000" step="1" inputMode="numeric"
                aria-label={`${path.title} monthly ${negative ? "loss" : "gain"} in dollars`}
                onFocus={event => { select(i); event.target.select(); }}
                value={amount} onChange={event => {
                  const value = event.target.valueAsNumber;
                  if (event.target.value === "") edit(i, negative ? -0 : 0);
                  else if (event.target.validity.valid) edit(i, negative ? -value : value);
                }} />
            </div>;
          })}
        </div>
        <p className="hint">Enter whole dollars up to $100,000. Tap − or + to switch between loss and gain.</p>
        <div className="detail" aria-live="polite">
          <b>{active.title} · {usd(active.balance)} {active.firstShortfall ? "balance" : "left"}</b>
          {active.firstShortfall && <p className="gap">First funding gap in month {active.firstShortfall}.</p>}
          {active.monthlyNet !== plan.paths[selected].monthlyNet && <p>
            {usd((active.monthlyNet - plan.paths[selected].monthlyNet) * months)} change from the original estimate.
          </p>}
          <p>{active.monthlyNet !== plan.paths[selected].monthlyNet && <b>Original tradeoff · </b>}{active.tradeoff}</p>
        </div>
      </aside>
      <div className="graph" ref={graph}>
        <ReactFlow nodes={nodes} edges={edges} fitView fitViewOptions={fitOptions}
          minZoom={0.3} nodesDraggable={false} nodesConnectable={false} zoomOnScroll={false}
          panOnDrag={canPan} zoomOnPinch={canPan} preventScrolling={false} elementsSelectable={false}
          onNodeClick={(_, node) => { if (node.id !== "root") select(Number(node.id)); }}>
          <FitOnResize container={graph} />
          <Controls showInteractive={false} /><Background gap={20} color="#b9c1b4" />
        </ReactFlow>
      </div>
    </section>
    <footer>Ending balance = starting savings + monthly net change × {months} {months === 1 ? "month" : "months"}. These scenarios assume constant rates. Negative balances indicate a funding gap.</footer>
  </main>;
}
