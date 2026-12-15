"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, BookOpen, ChevronRight, Dices, GitFork, GitCompare, Library, Plus, Bookmark, Share2, Undo2, X, Trash2, PenLine, Eye } from "lucide-react";
import { beginning, birth, child, dateOf, examples, lifeSchema, localStart, take, type Advance, type Life } from "../lib/life";
import { listGames, loadLife, locationLabel, readLife, removeGame, saveGame, shareLink, type Entry } from "../lib/library";
import LifeStage, { Sound } from "./life-stage";
import { amount, Changes, Compare, Journal, WhatIf } from "./life-history";
import "./life.css";

const prefix="branch.life.";
type Panel = "journal" | "fork" | "library" | "share" | "compare";
const samples=["Start a company","Go pro","Global crisis","Chase music"];
const request = async (payload:object) => {
  const response=await fetch("/api/life",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(55000)});
  if (!response.ok) {
    const reasons:Record<number,string> = {
      400:"Branch couldn’t read this prompt or turn.",
      403:"Gemini is unavailable. Check the development server and API settings.",
      429:"Branch reached its daily limit of 24 Gemini requests. It resets at midnight UTC.",
      502:"Gemini returned an incomplete or invalid scene. Try again.",
      504:"Gemini took too long to respond. Try again.",
    };
    throw Error((reasons[response.status] ?? "Gemini couldn’t generate a scene. Try again later.") +
      " Your history is intact. You can switch to local play.");
  }
  return response.json();
};
const advance:Advance=(context,action)=>request({kind:"play",context,action});
function drafts() {
  const rows:Entry[]=[];
  for (const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))) {
    try {
      const {life,date}=JSON.parse(localStorage.getItem(key)!);
      rows.push({id:key,date,question:life.prompt});
    } catch { /* Ignore incomplete browser records. */ }
  }
  return rows.sort((a,b)=>b.date-a.date);
}
function Sheet({close,children,title}:{close:()=>void;children:ReactNode;title:string}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();close();}}>
    <button className="dismiss" aria-label="Close" onClick={close}><X size={18}/></button>{children}
  </dialog>;
}

export default function Lives({ai,children}:{ai:boolean;children:ReactNode}) {
  const [prompt,setPrompt]=useState("");
  const [game,setGame]=useState<Life>();
  const [draft,setDraft]=useState("");
  const [local,setLocal]=useState<Entry[]>([]);
  const [saved,setSaved]=useState<Entry[]>([]);
  const [shared,setShared]=useState(false);
  const [link,setLink]=useState("");
  const [map,setMap]=useState(false);
  const [panel,setPanel]=useState<Panel>();
  const [source,setSource]=useState(0);
  const [other,setOther]=useState(0);
  const [custom,setCustom]=useState("");
  const [writing,setWriting]=useState(false);
  const [useAI,setAI]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [sample,setSample]=useState(0);
  const preview=useMemo(()=>{
    const text=prompt.trim()||examples[sample];
    return birth(text,localStart(text),"local");
  },[prompt,sample]);
  const life=game??preview;
  const point=life.nodes[life.selected];
  const previous=point.parent===null?null:life.nodes[point.parent];
  const {moment,state}=point;
  const person=life.profile.people[moment.person];

  useEffect(()=>{
    function reload(){ location.reload(); }
    window.addEventListener("hashchange",reload);
    if(location.hash.startsWith("#view=")) location.replace("/classic"+location.hash);
    else if(location.hash.startsWith("#life=")) {
      setShared(true);
      readLife(location.hash).then(setGame).catch(()=>setMessage("This snapshot is invalid or incomplete."));
    } else {
      try {setLocal(drafts());} catch {setMessage("Browser storage is unavailable. Save before leaving.");}
    }
    return ()=>window.removeEventListener("hashchange",reload);
  },[]);

  function show(next?:Panel){setMessage("");setPanel(next);}
  function update(next:Life,id=draft) {
    setGame(next); setWriting(false); setCustom(""); setMap(false); show();
    if(!shared) {
      const key=id||prefix+crypto.randomUUID();
      setDraft(key);
      try {
        const existing=JSON.parse(localStorage.getItem(key)??"null")?.life;
        const conflict=existing && game && key===draft && JSON.stringify(existing.nodes)!==JSON.stringify(game.nodes);
        const dest=conflict?prefix+crypto.randomUUID():key;
        localStorage.setItem(dest,JSON.stringify({life:next,date:Date.now()}));
        setDraft(dest);
      } catch {setMessage("Autosave failed. Save a snapshot before leaving.");}
    }
    if (window.innerWidth<=840 && game && id===draft) {
      requestAnimationFrame(()=>document.querySelector(".episode")?.scrollIntoView({block:"start"}));
    } else window.scrollTo(0,0);
  }
  const lock=useRef(false);
  async function task(fn:()=>Promise<void>) {
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage("");
    try {await fn();}
    catch(e){ setMessage(e instanceof Error && e.name==="Error" ? e.message : "Something went wrong. Your existing life is unchanged. Try local play."); }
    finally {lock.current=false;setBusy(false);}
  }
  function begin(text:string) {
    if(shared||!text.trim())return;
    void task(async()=>{
      const start=useAI ? beginning.parse(await request({kind:"birth",prompt:text.trim()})) : localStart(text.trim());
      update(birth(text.trim(),start,useAI?"ai":"local"),"");
    });
  }
  function visit(id:number) { if(life.nodes[id])update({...life,selected:id}); }
  function enter(id:number,label:string) {
    if(shared)return;
    void task(async()=>update(await take(life,id,label,useAI?advance:undefined)));
  }
  function peek(id:number) {setSource(id);show("fork");}
  function resume(id:string) {
    void task(async()=>update(lifeSchema.parse(JSON.parse(localStorage.getItem(id)!).life),id));
  }
  function library() {
    show("library");
    void task(async()=>{setLocal(drafts());setSaved(await listGames(2));});
  }
  function compare() {
    const candidates=life.nodes.filter(n=>n.id!==point.id).reverse();
    setOther((candidates.find(n=>n.state.elapsed===state.elapsed)??candidates[0]).id);
    show("compare");
  }
  function home() {
    if(shared){location.assign("/");return;}
    setGame(undefined);setPrompt("");setDraft("");setMap(false);show();
    try{setLocal(drafts());}catch{setMessage("Could not load drafts.");}
  }
  const status=<div className="life-message" role="status">{busy?"Working…":message}</div>;
  const provider=ai&&!shared?<label className="provider"><input type="checkbox" checked={useAI} onChange={e=>setAI(e.target.checked)}/>
    Use Gemini {useAI && <span>· Sends your prompt, choices and story context externally. Requests may cost credits.</span>}</label>:null;
  return <main className={"lives "+(!game?"landing":"playing")+" sky-"+(state.elapsed%4)}>
    <div className="cosmos" aria-hidden="true"><div className="stars"/><div className="weather"/></div>
    <div className="shell" inert={busy}>
      <header>
        <button className="wordmark" onClick={home}><GitFork size={26}/>Branch</button>
        <Sound life={life}/>
        {shared?<a href="/">Start your own life</a>:<>
          {children}
          <button onClick={library}><Library size={17}/>My lives</button>
          {game?<button onClick={home}><Plus size={17}/>New life</button>:<a href="/classic">Classic</a>}
        </>}
      </header>
      {!game ? <div className="welcome">
        <div className="invitation">
          <small>Interactive life simulator</small>
          <h1>What if you chose <em>differently?</em></h1>
          <p>Describe a life. Make a choice. Come back and live the one you left behind.</p>
          {!shared&&<form onSubmit={e=>{e.preventDefault();begin(prompt||examples[sample]);}}>
            <div className="prompt">
              <textarea aria-label="Describe a life" rows={3} maxLength={600} value={prompt}
                onChange={e=>setPrompt(e.target.value)} placeholder={examples[sample]} />
              <div className="row">
                <button type="button" onClick={()=>{const i=(sample+1)%examples.length;setSample(i);setPrompt(examples[i]);}}><Dices size={18}/>Surprise me</button>
                <button className="main-action">Begin life <ArrowRight size={17}/></button>
              </div>
            </div>
            <div className="seeds">{samples.map((name,i)=><button key={name} type="button" aria-pressed={prompt===examples[i]}
              onClick={()=>{setPrompt(examples[i]);setSample(i);}}>{name}</button>)}</div>
            {provider}
            {!useAI&&<p className="fine">Free local play · Your prompt selects a fictional storyline. Recognized details set your starting age, city and savings.</p>}
            {local.length>0&&<button className="resume" type="button" onClick={()=>resume(local[0].id)}>Continue your last life <ChevronRight size={16}/></button>}
          </form>}
        </div>
        <LifeStage life={life} map={false} visit={visit} home/>
      </div> : <>
        <div className="play-grid">
          <div className="visual">
            <div className="switches">
              <button aria-pressed={!map} onClick={()=>setMap(false)}>World</button>
              <button aria-pressed={map} onClick={()=>setMap(true)}><GitFork size={15}/>Timelines · {life.nodes.length}</button>
              <button onClick={()=>show("journal")}><BookOpen size={16}/>Journal</button>
            </div>
            <LifeStage life={life} map={map} visit={visit} home={false}/>
            <div className="gauges">
              {(["Health","Happiness",life.profile.focus,person.name]).map((name,i)=>{
                const value=[state.health,state.joy,state.skill,state.bonds[moment.person]][i];
                return <div key={i}><span>{name} <b>{value}</b></span><meter min={0} max={100} value={value} aria-label={name}/></div>;
              })}
            </div>
          </div>
          <article className="episode">
            <div className="row heading"><small>{dateOf(life.profile,state.elapsed)}</small><b>{amount(life,state.cash)}</b></div>
            {previous&&point.via&&<div className="receipt" key={point.id}>
              <small>You chose · {point.via.label}</small>
              <p>{point.via.outcome}</p><Changes life={life} from={previous.state} to={state}/>
              <div className="row">
                <button className="whatif" onClick={()=>peek(previous.id)}><GitFork size={16}/>What if I’d chosen differently?</button>
                <button onClick={()=>{visit(previous.id);setMap(true); requestAnimationFrame(()=>window.scrollTo(0,0));}}><Undo2 size={14}/>Rewind</button>
              </div>
            </div>}
            <div aria-live="polite" className="moment">
              <h2>{moment.title}</h2>
              <p>{moment.story}</p>
              <div className="persona"><span>{person.name.slice(0,1)}</span><b>{person.name}</b> · {person.role}</div>
            </div>
            <div className="row direction"><small>Next {moment.months===1?"month":moment.months+" months"}</small>
              <button onClick={()=>peek(point.id)}><Eye size={15}/>Peek at outcomes</button>
            </div>
            <div className="moves">
              {moment.choices.map((m,i)=>{
                const existing=child(life,point.id,m.label);
                if(shared&&!existing)return null;
                return <button key={m.label} onClick={()=>existing?visit(existing.id):enter(point.id,m.label)}>
                  <span>{String.fromCharCode(65+i)}</span>{m.label}{existing&&<small>Revisit</small>}<ArrowRight size={16}/>
                </button>;
              })}
            </div>
            {!shared&&(!writing?<button className="write" onClick={()=>setWriting(true)}><PenLine size={16}/>Do something else…</button>:
              <form className="custom" onSubmit={e=>{e.preventDefault();if(custom.trim())enter(point.id,custom);}}>
                <textarea aria-label="Your action" placeholder="What do you try?" autoFocus required maxLength={160} value={custom} onChange={e=>setCustom(e.target.value)}/>
                {!useAI&&<p className="fine">Local play recognizes work, rest, study and social actions. Other ideas become small experiments.</p>}
                <div className="row"><button type="button" onClick={()=>setWriting(false)}>Cancel</button><button disabled={!custom.trim()} className="main-action">Try it <ArrowRight size={16}/></button></div>
              </form>)}
            {provider}
          </article>
        </div>
        <div className="row tray">
          <span>{shared?"Read-only snapshot":point.author==="ai"?"Gemini story":"Local story"} · Fictional outcomes</span>
          {life.nodes.length>1&&<button onClick={compare}><GitCompare size={16}/>Compare</button>}
          {!shared&&<>
            <button onClick={()=>void task(async()=>{await saveGame(life);setMessage("Snapshot saved to "+locationLabel+".");})}><Bookmark size={16}/>Save</button>
            <button onClick={()=>void task(async()=>{setLink(await shareLink(life));show("share");})}><Share2 size={16}/>Share</button>
          </>}
        </div>
      </>}
    </div>
    {!panel&&status}
    {panel&&<Sheet title={panel} close={()=>{if(!busy)show();}}>
      <div inert={busy}>
        {panel==="fork"&&<WhatIf life={life} source={life.nodes[source]} enter={enter} visit={visit} shared={shared}/>}
        {panel==="journal"&&<Journal life={life} visit={visit} peek={peek}/>}
        {panel==="compare"&&<Compare life={life} other={other} setOther={setOther} visit={visit}/>}
        {panel==="library"&&<>
          <small>Saved in this browser</small><h2>My lives</h2>
          <p>Drafts autosave on this device and remain after sign-out.</p>
          {[local,saved].map((rows,i)=><div key={i}>
            <h3>{i?"Snapshots · "+locationLabel:"Drafts"}</h3>
            {!rows.length&&<p className="fine">Nothing here yet.</p>}
            {rows.map(item=><div key={item.id} className="record">
              <button onClick={()=>i?void task(async()=>update(await loadLife(item.id),"")):resume(item.id)}>
                <small>{new Date(item.date).toLocaleString()}</small>{item.question}
              </button>
              <button aria-label="Delete life" onClick={()=>{if(confirm("Delete this copy?"))void task(async()=>{
                if(i){await removeGame(item.id);setSaved(await listGames(2));}
                else {localStorage.removeItem(item.id);setLocal(drafts());if(draft===item.id)setDraft("");}
              });}}><Trash2 size={15}/></button>
            </div>)}
          </div>)}
          <a href="/classic">Open classic simulations →</a>
        </>}
        {panel==="share"&&<>
          <h2>Share this life</h2>
          <p>The link includes your prompt, every branch, custom actions and unchosen outcomes. Anyone with it can read this copy. It cannot be revoked. Localhost links require the same local app.</p>
          <input readOnly aria-label="Snapshot link" value={link} onFocus={e=>e.target.select()}/>
          <button className="main-action" onClick={()=>void task(async()=>{await navigator.clipboard.writeText(link);setMessage("Copied.");})}>Copy read-only link</button>
        </>}
      </div>
      {status}
    </Sheet>}
  </main>;
}
