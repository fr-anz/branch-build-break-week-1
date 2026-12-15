"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Box, GitFork, List, RotateCcw, Minus, Plus, RotateCw, Maximize2, Minimize2 } from "lucide-react";
import { lineage, play, themes, worldAt, type Game } from "../../lib/simulation";

const Scene = dynamic(() => import("./scene"), { ssr: false, loading: () => <p className="loading">Building world…</p> });
export type View = "world" | "timeline" | "list";

export class CanvasBoundary extends Component<{children: ReactNode; fail: () => void}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.fail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function Viewer({ game, jump, children, view, change, choose }: {
  game: Game; jump: (id: number) => void; children: ReactNode; view: View; change: (view: View) => void; choose?: (index: number) => void;
}) {
  const [failed,setFailed] = useState(false);
  const [reduced,setReduced] = useState(true);
  const [zoom,setZoom] = useState(1);
  const [yaw,setYaw] = useState(0);
  const [large,setLarge] = useState(false);
  const pointer = useRef<{ x:number; yaw:number } | null>(null);
  const world = worldAt(game), node = game.nodes[game.selected];
  const overview = view === "timeline";
  const list = failed || view === "list";
  const [preview,setPreview] = useState<Game>();
  const suggest = overview && !list && !!choose && game.mode !== "ai" && game.nodes.length === 1;
  useEffect(() => {
    if (!suggest) return;
    let active = true;
    // Show hypothetical first steps without writing them into the player's map.
    Promise.all(game.nodes[0].choices.map((_,index) => play(game,{type:"choose",index}))).then(paths => {
      if (active) setPreview({...game,nodes:[game.nodes[0],...paths.map((p,i)=>({...p.nodes[1],id:i+1}))]});
    });
    return () => { active = false; };
  },[game,suggest]);
  const projected = suggest && preview?.nodes[0] === game.nodes[0] ? preview : game;
  function enter(id: number) {
    setLarge(false);
    if (id >= game.nodes.length) choose?.(id-1);
    else jump(id);
  }
  const fail = useCallback(()=>setFailed(true),[]);
  useEffect(()=>{
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change",update);
    if (!document.createElement("canvas").getContext("webgl2")) fail();
    return () => motion.removeEventListener("change",update);
  },[fail]);
  useEffect(()=>{
    if (!large) return;
    function escape(e: KeyboardEvent) { if(e.key==="Escape") setLarge(false); }
    window.addEventListener("keydown",escape);
    return ()=>window.removeEventListener("keydown",escape);
  },[large]);
  const history = lineage(game,game.selected);
  const total = history.reduce((sum,n)=>sum+(n.incoming?.type==="choose"?n.hours*4:0),0);
  const extent = world==="earth" ? 0 : world==="studio" ? -.64 : -.59;
  const description = world==="earth" ? "Illustrative community hubs" : world==="studio" ? "Workspace grows with time invested" :
    world==="campus" ? "Campus life through the semester" : "City lights reflect your cash balance";
  return <div className={`viewer ${large?"enlarged":""} ${world} ${overview?"overview":""}`}>
    <div className="view-tools">
      <div className="modes">
        <button disabled={failed} aria-pressed={!list && !overview} onClick={()=>change("world")}><Box size={15}/>World</button>
        <button disabled={failed} aria-pressed={!list && overview} onClick={()=>change("timeline")}><GitFork size={15}/>Timeline</button>
        <button aria-pressed={list} onClick={()=>change("list")}><List size={15}/>List</button>
      </div>
      <button aria-label={large?"Shrink view":"Expand view"} onClick={()=>setLarge(!large)}>{large?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
    </div>
    {failed && <p className="fallback">3D unavailable. Use the timeline list to revisit steps.</p>}
    {list ? children : <>
      <div className="stage"
        onPointerDown={e => {
          if (overview || e.button!==0) return;
          pointer.current={x:e.clientX,yaw};
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e=>{ if(pointer.current) setYaw(pointer.current.yaw+(e.clientX-pointer.current.x)*.012); }}
        onLostPointerCapture={()=>{pointer.current=null;}}>
        <CanvasBoundary fail={fail}>
          <Scene game={projected} reduced={reduced} overview={overview} zoom={zoom} yaw={yaw+extent} fail={fail}
            visit={enter} />
        </CanvasBoundary>
      </div>
      {overview ? <div className="timeline-key">
        <b>{suggest ? "Preview · Choose a path to play month one" : "Choose a step to enter its world"}</b>
        <select aria-label="Visit timeline step" value={node.id} onChange={e=>enter(Number(e.target.value))}>
          {projected.nodes.map(n=><option key={n.id} value={n.id}>#{n.id+1} · {n.label} · {n.title}</option>)}
        </select>
      </div> : <>
        <div className="orbit">
          <button aria-label="Rotate left" onClick={()=>setYaw(yaw-.55)}><RotateCcw size={16}/></button>
          <button aria-label="Rotate right" onClick={()=>setYaw(yaw+.55)}><RotateCw size={16}/></button>
          <button disabled={zoom<=.71} aria-label="Zoom out" onClick={()=>setZoom(Math.max(.7,zoom-.15))}><Minus size={16}/></button>
          <button disabled={zoom>=1.59} aria-label="Zoom in" onClick={()=>setZoom(Math.min(1.6,zoom+.15))}><Plus size={16}/></button>
          <button onClick={()=>{setZoom(1);setYaw(0);}}>Reset view</button>
        </div>
        <div className="world-meta">
          <small>{themes[world].name} · Step {node.id+1}</small>
          <b>{description}</b>
          <span>{node.month ? `~${total} hours on ${game.settings.focus.toLowerCase()} · 4 weeks/month` : "Drag to rotate · Choose a path to begin"}</span>
        </div>
      </>}
    </>}
  </div>;
}
