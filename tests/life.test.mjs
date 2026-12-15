import test from "node:test";
import assert from "node:assert/strict";
import { generated, readOpening, readTurn, alternatives, birth, dateOf, examples, forecast, historyFor, lifeSchema, localStart, pathTo, take } from "../lib/life.ts";

function setup(prompt=examples[0]) { return birth(prompt,localStart(prompt),"local"); }
const choose=(life,id,index,provider)=>take(life,id,life.nodes[id].moment.choices[index].label,provider);

test("an opening preview is exact and each decision keeps all three distinct futures",async()=>{
  const root=setup();
  const predictions=root.nodes[0].moment.choices.map(m=>forecast(root.nodes[0],m));
  let life=root;
  for(let i=0;i<3;i++) {
    life=await choose(life,0,i);
    assert.deepEqual(life.nodes[life.selected].state,predictions[i]);
  }
  assert.equal(root.nodes.length,1);
  assert.deepEqual(predictions.map(s=>s.cash),[50000,95000,115000]);
  assert.deepEqual(life.nodes.slice(1).map(p=>p.moment.place),["studio","campus","campus"]);
  assert.equal(new Set(life.nodes.slice(1).map(p=>p.moment.title)).size,3);
  const restored=await choose(life,0,0,()=>assert.fail("replay must be free"));
  assert.equal(restored.selected,1);
  assert.equal(restored.nodes,life.nodes);
  assert.deepEqual(lifeSchema.parse(JSON.parse(JSON.stringify(restored))),restored);
});

test("multiple years, stats and memories stay confined to a path",async()=>{
  let life=setup();
  const other=await choose(life,0,2);
  life=await choose(other,0,0);
  for(let i=0;i<36;i++)life=await choose(life,life.selected,i%3);
  const end=life.nodes[life.selected].state;
  assert(end.elapsed>=36);
  assert.equal(dateOf(life.profile,12),"Age 20 · Jan 2028");
  assert(!pathTo(life).includes(other.nodes[1]));
  assert.deepEqual(life.nodes[1],other.nodes[1]);
  assert(!JSON.stringify(historyFor(life,life.selected)).includes(other.nodes[1].via.outcome));
  assert(lifeSchema.safeParse(life).success);
});

test("a custom choice is persisted and can be replayed without invoking its provider",async()=>{
  const game=setup();
  const action="Spend a month studying";
  const next=await take(game,0,action);
  assert.equal(next.nodes[1].state.skill,40);
  assert.equal(alternatives(next,0).length,4);
  assert.deepEqual(await take(next,0,"  SPEND A MONTH studying ",()=>assert.fail()),next);
  assert.equal(game.nodes[0].state.skill,30);
});

test("provider cannot change a previously shown outcome or corrupt a failed turn",async()=>{
  const game=setup();
  const copy=structuredClone(game);
  const m=game.nodes[0].moment;
  const next=await choose(game,0,0,async()=>({via:m.choices[1],next:m}));
  assert.equal(next.nodes[1].state.cash,50000);
  await assert.rejects(choose(game,0,1,async()=>{throw Error("quota");}));
  await assert.rejects(choose(game,0,1,async()=>({via:m.choices[1],next:{...m,choices:[]}})));
  assert.deepEqual(game,copy);
  const tampered=structuredClone(next);
  tampered.nodes[1].state.cash=42;
  assert(!lifeSchema.safeParse(tampered).success);
  tampered.nodes[1].parent=1;
  assert(!lifeSchema.safeParse(tampered).success);
});
test("local scenarios apply age, location, money, skills and environments",()=>{
  const lives=examples.map(setup);
  assert.deepEqual(lives.map(l=>l.nodes[0].moment.place),["campus","court","earth","studio"]);
  assert.equal(lives[1].profile.age,21);
  assert.equal(lives[1].nodes[0].moment.location,"Tokyo");
  assert.equal(lives[3].profile.savings,800);
  assert.equal(lives[3].profile.currency,"GBP");
  assert.equal(setup("I am 32 with $25k saved").profile.savings,25000);
});
test("a custom action naming someone changes that person's relationship and memories",async()=>{
  const first=await choose(setup(),0,0);
  assert.equal(first.nodes[1].moment.person,1);
  const fork=await take(first,1,"Talk to Miguel about my share");
  assert.deepEqual(fork.nodes[2].state.bonds,[76,65]);
  assert.equal(historyFor(fork,2).memories[0].length,2);
  assert.equal(historyFor(fork,2).memories[1].length,0);
  assert.deepEqual(lifeSchema.parse(fork),fork);
});

test("Gemini may exceed prose limits on openings and follow-ups without losing the turn", async()=>{
  const start=localStart(examples[0]);
  start.moment.story="The rain rattled against the windows. ".repeat(22).trim();
  start.profile.focus="Midnight Bakery Operations";
  const opening=readOpening.parse(generated.beginning.parse(start));
  assert.equal(opening.moment.story,start.moment.story);
  assert.ok(opening.profile.focus.length<=24);
  const life=birth(examples[0],opening,"ai");
  const via=opening.moment.choices[0];
  const next=structuredClone(start.moment);
  next.story=next.story.repeat(4);
  next.choices[0].outcome="Sunrise. ".repeat(70);
  const turn=readTurn.parse(generated.turn.parse({via,next}));
  assert.ok(turn.next.story.length<=1600 && turn.next.story.endsWith("."));
  assert.ok(turn.next.choices[0].outcome.length<=340);
  const continued=await take(life,0,via.label,async()=>turn);
  assert.deepEqual(lifeSchema.parse(continued),continued);
  assert.equal(readTurn.safeParse({via,next:{...next,person:7}}).success,false);
  assert.equal(readTurn.safeParse({via,next:{...next,story:" "}}).success,false);
  assert.equal(readTurn.safeParse({via,next:{...next,choices:[]}}).success,false);
});
