import { GitFork, ArrowRight } from "lucide-react";
import { alternatives, child, dateOf, forecast, participant, pathTo, type Life, type Stats, type Point } from "../lib/life";

export function amount(life: Life, value: number) {
  return new Intl.NumberFormat("en-US",{style:"currency",currency:life.profile.currency,maximumFractionDigits:0}).format(value);
}
const signed=(n:number)=>n>0?"+"+n:String(n);
export function Changes({life,from,to}:{life:Life;from:Stats;to:Stats}) {
  const items = [{title:"",value:to.cash-from.cash},
    {title:"Health",value:to.health-from.health},{title:"Happiness",value:to.joy-from.joy},
    {title:life.profile.focus,value:to.skill-from.skill},
    ...life.profile.people.map((person,i)=>({title:person.name,value:to.bonds[i]-from.bonds[i]}))];
  return <div className="changes">{items.map(({title,value},i)=>!!value&&<span key={i} className={value<0?"loss":"gain"}>
    {title ? title+" "+signed(value) : (value>0?"+":"")+amount(life,value)}
  </span>)}</div>;
}

export function WhatIf({life,source,enter,visit,shared}:{life:Life;source:Point;enter:(id:number,label:string)=>void;visit:(id:number)=>void;shared:boolean}) {
  const current = pathTo(life).find(p=>p.parent===source.id);
  const baseline=current?.state??source.state;
  return <>
    <small>Same starting point · {dateOf(life.profile,source.state.elapsed)}</small>
    <h2>{source.moment.title}</h2>
    <p>{source.moment.story}</p>
    <p className="caption">{source.moment.months} {source.moment.months===1?"month":"months"} later · {current?"Changes compared with your choice":"Changes from this decision"}</p>
    {alternatives(life,source.id).map(m=>{
      const next=child(life,source.id,m.label);
      const state=forecast(source,m);
      const chosen=next && next.id===current?.id;
      return <div key={m.label} className={"possible"+(chosen?" chosen":"")}>
        <small>{chosen?"Your choice":next?"Visited":"Possible outcome"} · {amount(life,state.cash)}</small>
        <h3>{m.label}</h3><p>{m.outcome}</p>
        {!chosen&&<Changes life={life} from={baseline} to={state}/>}
        {(next || !shared) && <button onClick={()=>next?visit(next.id):enter(source.id,m.label)}>
          {next?"Return to this life":"Live this instead"} <ArrowRight size={15}/>
        </button>}
      </div>;
    })}
  </>;
}

export function Journal({life,visit,peek}:{life:Life;visit:(id:number)=>void;peek:(id:number)=>void}) {
  const now=life.nodes[life.selected];
  const path=pathTo(life);
  return <>
    <small>Life journal</small><h2>{dateOf(life.profile,now.state.elapsed)}</h2>
    <p>{life.prompt}</p>
    <div className="people">{life.profile.people.map((person,i)=>{
      const last=path.filter(p=>participant(life,p)===i).at(-1);
      return <div key={i}><b>{person.name} · {now.state.bonds[i]}/100</b><p>{person.role}</p>
        {last?.via && <p>Remembers “{last.via.label}”</p>}</div>;
    })}</div>
    {path.slice().reverse().map(p=><div key={p.id} className="possible">
      <small>{dateOf(life.profile,p.state.elapsed)} · {p.moment.location}</small>
      <h3>{p.via?.label??p.moment.title}</h3><p>{p.via?.outcome??p.moment.story}</p>
      <div className="row"><button onClick={()=>visit(p.id)}>Revisit</button>
      <button onClick={()=>peek(p.id)}><GitFork size={14}/>See alternatives</button></div>
    </div>)}
  </>;
}

export function Compare({ life, other, setOther,visit }: { life: Life; other:number; setOther:(n:number)=>void;visit:(n:number)=>void }) {
  const a=pathTo(life),b=pathTo(life,other);
  let fork=0;
  while(a[fork]&&a[fork].id===b[fork]?.id) fork++;
  const shared=a[fork-1],left=a.at(-1)!,right=b.at(-1)!;
  return <>
    <small>Shared history through {dateOf(life.profile,shared.state.elapsed)}</small>
    <h2>{shared.moment.title}</h2>
    <label>Compare your current life with
      <select value={other} onChange={e=>setOther(+e.target.value)}>
        {life.nodes.filter(n=>n.id!==left.id).map(p=><option key={p.id} value={p.id}>#{p.id+1} · {dateOf(life.profile,p.state.elapsed)} · {p.via?.label??"Beginning"}</option>)}
      </select>
    </label>
    {[a,b].map((path,i)=>{
      const n=path.at(-1)!;
      return <div className="possible" key={n.id}>
        <small>{i?"Other life":"Current life"} · {dateOf(life.profile,n.state.elapsed)}</small>
        <h3>{path[fork]?.via?.label??"Before the fork"}</h3>
        <p>{n.via?.outcome??n.moment.story}</p>
        <p>{amount(life,n.state.cash)} · Health {n.state.health} · Happiness {n.state.joy} · {life.profile.focus} {n.state.skill}</p>
        {!!i && <button onClick={()=>visit(n.id)}>Enter this life</button>}
      </div>;
    })}
    <h3>Current life minus other life</h3>
    {left.state.elapsed!==right.state.elapsed && <p>These moments are {Math.abs(left.state.elapsed-right.state.elapsed)} months apart.</p>}
    <Changes life={life} from={right.state} to={left.state}/>
  </>;
}
