import test from "node:test";
import assert from "node:assert/strict";
import { start, play, opening, compare, simulation, lineage, demo } from "../lib/simulation.ts";
const choose = (game, index = 0, provider) => play(game, { type: "choose", index }, provider);
async function advance(game, count) {
  for (let i = 0; i < count; i++) game = await choose(game);
  return game;
}
test("the offer arrives before May and salary is paid twice across isolated futures", async () => {
  const offer = await advance(start(), 4);
  assert.equal(offer.nodes[4].title, "A job offer");
  assert.equal(offer.nodes[4].balance, 52000);
  const accepted = await advance(offer, 2);
  const saved = structuredClone(accepted.nodes[6]);
  const declined = await choose(await choose({...accepted, selected: 4}, 1));
  const diff = compare(declined, 6, 8);
  assert.equal(diff.money, 90000);
  assert.equal(diff.hours, -35);
  assert.deepEqual(diff.shared, offer.nodes);
  assert.deepEqual(declined.nodes[6], saved);
  assert.deepEqual(lineage(declined, 8).map(n=>n.month), [0,1,2,3,4,5,6]);
  const replay = await advance({...declined, selected: 4}, 2);
  assert.equal(replay.selected, 6);
  assert.equal(replay.nodes.length, 9);
  assert.deepEqual(simulation.parse(JSON.parse(JSON.stringify(replay))), replay);
  const part = await choose(await choose(offer, 2));
  assert.equal(part.nodes[6].balance - declined.nodes[8].balance, 45000);
});
test("all starting options reach month six", async () => {
  for (let i = 0; i < 3; i++) {
    const end = await advance(await choose(start(), i), 5);
    assert.equal(end.nodes[6].choices.length, 0);
    await assert.rejects(choose(end));
  }
});
test("custom events fork without charging a month or overwriting history", async () => {
  const game = await advance(start(), 3);
  const fork = await play({...game, selected: 1}, {type:"event", description:"Client left", change:-5000, hours:30});
  assert.equal(fork.nodes[4].balance, 83000);
  assert.equal(fork.nodes[4].month, 1);
  assert.equal((await choose(fork)).nodes[5].balance, 71000);
  assert.deepEqual(fork.nodes.slice(0,4), game.nodes);
  fork.nodes[4].balance++;
  assert.equal(simulation.safeParse(fork).success, false);
});
test("unseen steps request once, replay never calls, malformed and failed responses preserve history", async () => {
  const game = start(demo, "ai");
  let calls = 0;
  const provider = async () => { calls++; return opening(); };
  const next = await choose(game, 0, provider);
  const again = await choose({...next, selected:0}, 0, provider);
  assert.equal(calls, 1);
  assert.deepEqual(again, next);
  const copy = structuredClone(next);
  await assert.rejects(choose(next, 0, async () => { throw Error("quota"); }));
  await assert.rejects(choose(next, 0, async () => ({choices:[]})));
  assert.deepEqual(copy, next);
});
test("an event at the offer preserves all three choices and adjusted time", async () => {
  const offer = await advance(start(), 4);
  const event = await play(offer, { type: "event", description: "New commitment", hours: 40, change: -1000 });
  assert.equal(event.nodes[5].choices.length, 3);
  const result = await choose(await choose(event, 2));
  assert.equal(result.nodes[7].balance, 72000);
  assert.equal(result.nodes[7].hours, 20);
});
test("custom starting assumptions change the result without changing the fixture", async () => {
  const game = start({...demo, expenses: 10000, salary: 30000});
  assert.equal((await advance(game, 6)).nodes[6].balance, 100000);
  assert.equal((await advance(start(), 6)).nodes[6].balance, 118000);
});
test("reject invalid sources, past-end selections and links to future nodes", async () => {
  const game = await choose(start());
  assert.equal(simulation.safeParse({...game, selected: 5}).success, false);
  assert.equal(simulation.safeParse({...game, sources: [{ title:"Invalid", url:"javascript:alert(1)" }]}).success, false);
  game.nodes[1].parent = 1;
  assert.equal(simulation.safeParse(game).success, false);
});

test("each local world completes offline, preserves its setting and survives serialization", async () => {
  const { themes, story, worldAt } = await import("../lib/simulation.ts");
  for (const [world, theme] of Object.entries(themes)) {
    const game = start({ ...demo, world, question: theme.question }, "story", story(world));
    const end = await advance(game, 6);
    assert.equal(worldAt(end), world);
    assert.equal(end.nodes[6].choices.length, 0);
    assert.deepEqual(simulation.parse(JSON.parse(JSON.stringify(end))), end);
    assert.equal(end.nodes[6].balance, demo.savings + 6 * (game.nodes[0].choices[0].income - demo.expenses));
  }
});

test("revisiting a fork restores the original 3D environment", async () => {
  const { worldAt } = await import("../lib/simulation.ts");
  const accepted = await advance(start(), 6);
  const fork = await choose(await choose({ ...accepted, selected:4 }, 1));
  assert.equal(worldAt(fork, 0), "campus");
  assert.equal(worldAt(fork, 4), "studio");
  assert.equal(worldAt(fork, 6), "city");
  assert.equal(worldAt(fork, 8), "studio");
});

test("suggested environments are validated, replayable and overridable", async () => {
  const { inferWorld, worldAt } = await import("../lib/simulation.ts");
  assert.equal(inferWorld("How would a world crisis affect school?"), "earth");
  assert.equal(inferWorld("Should I build a startup?"), "studio");
  assert.equal(inferWorld("Can I afford college?"), "campus");
  const game = start(demo, "ai", { ...opening(), environment:"earth" });
  const changed = await choose(game, 0, async () => ({ ...opening(), environment:"city" }));
  assert.equal(worldAt(changed), "city");
  assert.equal(worldAt(changed, 0), "earth");
  assert.equal(worldAt({...changed, settings:{ ...demo, world:"studio" }}), "studio");
  await assert.rejects(choose(game, 0, async () => ({ ...opening(), environment:"unknown" })));
});
