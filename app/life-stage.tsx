"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Minus, Plus, Volume2, VolumeX, MapPin } from "lucide-react";
import { CanvasBoundary } from "./world/viewer";
import { dateOf, type Life } from "../lib/life";

const Scene = dynamic(()=>import("./world/scene"),{ssr:false});
const tones = {court:146.83,city:164.81,campus:196,studio:130.81,earth:110};

export function Sound({ life }: {life: Life}) {
  const [audio,setAudio] = useState<AudioContext>();
  const note = tones[life.nodes[life.selected].moment.place];
  useEffect(()=>{
    if (!audio) return;
    const master = audio.createGain();
    master.connect(audio.destination);
    master.gain.setValueAtTime(0,audio.currentTime);
    master.gain.linearRampToValueAtTime(.045,audio.currentTime+1.2);
    const voices = [1,1.5,2,2.52].map((factor,i)=>{
      const osc = audio.createOscillator();
      osc.frequency.value = note*factor;
      const level=audio.createGain();
      const pulse=audio.createOscillator();
      const depth=audio.createGain();
      pulse.frequency.value=.056+i*.029;
      depth.gain.value=.07;
      pulse.connect(depth).connect(level.gain);
      level.gain.value=.27-i*.045;
      osc.connect(level).connect(master);
      pulse.start(); osc.start();
      return [osc,pulse];
    });
    return ()=>{
      master.gain.cancelScheduledValues(audio.currentTime);
      master.gain.setTargetAtTime(0,audio.currentTime,.08);
      voices.flat().forEach(o=>o.stop(audio.currentTime+.5));
      setTimeout(()=>master.disconnect(),600);
    };
  },[audio,note,life.selected]);
  useEffect(()=>()=>{ if (audio) void audio.close(); },[audio]);
  return <button aria-label={audio?"Mute ambience":"Play ambience"} aria-pressed={!!audio}
    onClick={()=>{ if(audio) setAudio(undefined); else { const ctx=new AudioContext(); void ctx.resume(); setAudio(ctx); } }}>
    {audio?<Volume2 size={18}/>:<VolumeX size={18}/>}
  </button>;
}

export default function LifeStage({ life, map, visit, home }: {life: Life; map:boolean; visit:(id:number)=>void; home:boolean}) {
  const node=life.nodes[life.selected];
  const [failed,setFailed]=useState(false);
  const [reduced,setReduced]=useState(true);
  const [zoom,setZoom]=useState(1);
  const [angle,setAngle]=useState(0);
  const pointer=useRef<{x:number;angle:number} | null>(null);
  const fail=useCallback(()=>setFailed(true),[]);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    function update(){setReduced(media.matches);}
    update();
    media.addEventListener("change",update);
    if(!document.createElement("canvas").getContext("webgl2")) fail();
    return ()=>media.removeEventListener("change",update);
  },[fail]);
  const place=node.moment.place;
  return <div className={"panorama "+place+(map?" chart":"")}>
    <div className="aura" />
    <div className="world-window"
      onPointerDown={e=>{
        if(map || e.button!==0) return;
        pointer.current={x:e.clientX,angle};
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{ if(pointer.current) setAngle(pointer.current.angle+(e.clientX-pointer.current.x)*.011); }}
      onLostPointerCapture={()=>{pointer.current=null;}}>
      {failed ? <div className="no-gpu">{map?"Use the step menu below to revisit a decision.":place}</div> :
        <CanvasBoundary fail={fail}>
          <Scene game={life} fail={fail} reduced={reduced} zoom={zoom} yaw={(place==="earth"?0:-.61)+angle}
            visit={visit} overview={map}/>
        </CanvasBoundary>}
    </div>
    {!home && (map ? <select className="jump" aria-label="Enter a timeline step" value={node.id} onChange={e=>visit(+e.target.value)}>
      {life.nodes.map(p=><option key={p.id} value={p.id}>#{p.id+1} · {dateOf(life.profile,p.state.elapsed)} · {p.via?.label ?? p.moment.title}</option>)}
    </select> : <div className="scene-tools">
      <span><MapPin size={14}/>{node.moment.location}</span>
      {!failed && <><button aria-label="Zoom out" onClick={()=>setZoom(Math.max(.65,zoom-.15))}><Minus size={15}/></button>
      <button aria-label="Reset view" onClick={()=>{setAngle(0);setZoom(1);}}><RotateCcw size={15}/></button>
      <button aria-label="Zoom in" onClick={()=>setZoom(Math.min(1.65,zoom+.15))}><Plus size={15}/></button></>}
    </div>)}
  </div>;
}
