"use client";

import { useEffect, useMemo, useState } from "react";
import {
  START_YEAR,
  ageAtYear,
  chosen,
  type Run,
  type Stats,
} from "../lib/journey";

import { StateLine } from "./stats";
import { applyChanges, type Stage } from "../lib/stage";

type Node = {
  stage?: Stage;
  id: string;
  col: number;
  lane: number;
  kind: "trunk" | "alt" | "final";
  year: number;
  title: string;
  body: string;
  caption?: string;
  decision?: string;
};
function nodeAge(run: Run, node: Node) {
  return ageAtYear(run.profile.age, node.year + Number(node.kind === "final"));
}

type Edge = {
  from: string;
  to: string;
  kind: "trunk" | "alt" | "merge";
  label?: string;
};

function graph(run: Run) {
  const nodes: Node[] = [],
    edges: Edge[] = [];
  const n = run.turns.length;
  run.turns.forEach((t, k) => {
    const pick = chosen(t);
    nodes.push({
      decision: pick && `You chose “${pick.label}”. ${pick.outcome}`,
      stage: t.stage,
      id: `t${k}`,
      col: k,
      lane: 0,
      kind: "trunk",
      year: k + 1,
      title: t.moment.title,
      body: t.moment.story,
      caption: t.moment.world.setting,
    });
    const alts = t.moment.choices
      .map((c, j) => ({ c, j }))
      .filter(({ j }) => t.custom || j !== t.pick);
    alts.forEach(({ c, j }, i) => {
      nodes.push({
        stage: t.stage && applyChanges(t.stage, c.changes, run.cast),
        id: `a${k}-${j}`,
        col: k + 1,
        lane: [-1, 1, -2][i],
        kind: "alt",
        year: k + 1,
        title: c.label,
        body: c.outcome,
        caption: c.world.setting,
      });
      edges.push({ from: `t${k}`, to: `a${k}-${j}`, kind: "alt" });
    });
    if (pick)
      edges.push({
        from: `t${k}`,
        to: k + 1 < n ? `t${k + 1}` : "final",
        kind: "trunk",
        label: pick.label,
      });
    t.moment.converges.forEach(({ year, choice }) => {
      if (nodes.some((x) => x.id === `a${year - 1}-${choice}`))
        edges.push({
          from: `a${year - 1}-${choice}`,
          to: `t${k}`,
          kind: "merge",
        });
    });
  });
  const last = chosen(run.turns[n - 1]);
  if (last)
    nodes.push({
      stage:
        run.turns[n - 1].stage &&
        applyChanges(run.turns[n - 1].stage!, last.changes, run.cast),
      id: "final",
      col: n,
      lane: 0,
      kind: "final",
      year: n,
      title: last.label,
      body: last.outcome,
      caption: last.world.setting,
    });
  return { nodes, edges, cols: n + 1 };
}

export default function Timeline({
  run,
  final,
  onPreview,
}: {
  onPreview: (stage?: Stage) => void;
  run: Run;
  final: Stats;
}) {
  const [narrow, setNarrow] = useState(false);
  const [selected, setSelected] = useState("final");
  useEffect(() => {
    const q = matchMedia("(max-width: 720px)");
    const update = () => setNarrow(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  const { nodes, edges, cols } = useMemo(() => graph(run), [run]);
  const step = narrow ? 47 : 132,
    lane = narrow ? 65 : 72,
    pad = narrow ? 25 : 44;
  const extraLane = nodes.some((node) => node.lane === -2);
  const across = (extraLane ? 4 : 3) * lane,
    along = (cols - 1) * step + pad * 2;
  const pos = (node: Node) => {
    const a = pad + node.col * step,
      b = across / 2 + (node.lane + (extraLane ? 0.5 : 0)) * lane;
    return narrow ? { x: b, y: a } : { x: a, y: b };
  };
  const at = Object.fromEntries(nodes.map((node) => [node.id, pos(node)]));
  const curve = (p: { x: number; y: number }, q: { x: number; y: number }) => {
    if (narrow) {
      const m = (p.y + q.y) / 2;
      return `M${p.x},${p.y} C${p.x},${m} ${q.x},${m} ${q.x},${q.y}`;
    }
    const m = (p.x + q.x) / 2;
    return `M${p.x},${p.y} C${m},${p.y} ${m},${q.y} ${q.x},${q.y}`;
  };
  const focus = nodes.find((x) => x.id === selected) ?? nodes[nodes.length - 1];

  function select(node: Node) {
    setSelected(node.id);
    onPreview(node.stage);
  }
  return (
    <div className="timeline">
      <div className="timeline-head">
        <h2>Seven years of choices</h2>
        <StateLine run={run} stats={final} />
      </div>
      <div className="legend">
        <p>Select a point to revisit a scene.</p>
        <span>Your path</span>
        <span>Not taken</span>
        {edges.some((e) => e.kind === "merge") && <span>Converged</span>}
      </div>
      <div className="tree">
        <svg
          viewBox={narrow ? `0 0 ${across} ${along}` : `0 0 ${along} ${across}`}
          role="group"
          aria-label="Timeline of your choices"
        >
          {edges.map((e) => (
            <path
              key={e.from + e.to}
              d={curve(at[e.from], at[e.to])}
              className={`edge ${e.kind} ${e.to === focus.id || (e.kind === "merge" && e.from === focus.id) || (e.kind === "trunk" && nodes.find((n) => n.id === e.to)!.col < focus.col) ? "lit" : ""}`}
            >
              <title>
                {e.label ??
                  (e.kind === "merge" ? "Paths converge" : "Untaken path")}
              </title>
            </path>
          ))}
          {nodes.map((node) => {
            const { x, y } = at[node.id];
            const r = node.kind === "alt" ? 6 : node.kind === "final" ? 11 : 8;
            return (
              <g
                key={node.id}
                className={`node ${node.kind} ${node.id === focus.id ? "on" : ""}`}
                role="button"
                aria-pressed={node.id === focus.id}
                tabIndex={0}
                aria-label={`${node.kind === "alt" ? "Not taken in year " + node.year : node.kind === "final" ? "Ending" : "Year " + node.year}, age ${nodeAge(run, node)}: ${node.title}`}
                onClick={() => select(node)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    select(node);
                  }
                }}
              >
                <title>{node.title + " in " + node.caption}</title>
                <circle cx={x} cy={y} r={22} className="hit" />
                <circle cx={x} cy={y} r={r} />
                {node.kind !== "alt" && (
                  <text
                    x={narrow ? x + 18 : x}
                    y={narrow ? y + 4 : y + 28}
                    textAnchor={narrow ? "start" : "middle"}
                  >
                    {node.kind === "final"
                      ? START_YEAR + node.year
                      : START_YEAR + node.year - 1}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="focus" aria-live="polite">
        <span className="caption">
          {focus.kind === "alt"
            ? `A different choice in ${START_YEAR + focus.year - 1}`
            : focus.kind === "final"
              ? `Where you ended in ${START_YEAR + focus.year}`
              : `Year ${focus.year} in ${START_YEAR + focus.year - 1}`}
          {", age "}
          {nodeAge(run, focus)}
        </span>
        <b>{focus.title}</b>
        <p>{focus.body}</p>
        {focus.decision && <p>{focus.decision}</p>}
        {focus.caption && <small>{focus.caption}</small>}
      </div>
    </div>
  );
}
