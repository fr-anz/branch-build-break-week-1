import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try { return next(specifier, context); }
    catch (error) { if (specifier.startsWith(".")) return next(specifier + ".ts", context); throw error; }
  },
});
const { reconcile, merges, settingFrom, judgeMoves, judgeMerges } = await import("../lib/snap.ts");

const stay = { outcome: "You stay on the pier and repaint the trawler with Mina.", changes: [{ op: "actor", id: "you", action: "work" }] };
const shack = { outcome: "You move into a derelict shack by the water; it is humble and drafty.", changes: [{ op: "add", id: "hammer", noun: "hammer" }] };

test("a confident move adds a relocation with the destination and biome", () => {
  const r = reconcile(shack, 0.9, "coast");
  assert.deepEqual(r.changes[0], { op: "relocate", setting: "derelict shack by the water", biome: "coast" });
  assert.equal(r.changes.length, 2);
});

test("a confident stay removes a spurious relocation", () => {
  const spurious = { ...stay, changes: [{ op: "relocate", setting: "Murky shoreline" }, ...stay.changes] };
  assert.deepEqual(reconcile(spurious, 0.05, "coast").changes, stay.changes);
});

test("uncertain answers and missing answers leave the story model's changes alone", () => {
  assert.equal(reconcile(shack, 0.5, "coast"), shack);
  assert.equal(reconcile(shack, undefined, undefined), shack);
});

test("an existing relocation only gains a missing biome", () => {
  const moving = { ...shack, changes: [{ op: "relocate", setting: "Shore shack" }] };
  assert.deepEqual(reconcile(moving, 0.95, "coast").changes, [{ op: "relocate", setting: "Shore shack", biome: "coast" }]);
  assert.deepEqual(reconcile(moving, 0.95, "volcano").changes, moving.changes);
});

test("destinations are extracted from common movement phrasing", () => {
  assert.equal(settingFrom("You sign tonight and ship out to Dubai in March"), "Dubai in March");
  assert.equal(settingFrom("You return to Lagos where the band began"), "Lagos");
  assert.equal(settingFrom("You keep working late"), undefined);
});

test("only confident convergences become merges, capped at three", () => {
  const alts = [0, 1, 2, 3, 4].map(i => ({ year: 1 + i, choice: i % 3, outcome: "x" }));
  const answers = { merge_0: { noul: 0.9 }, merge_1: { noul: 0.6 }, merge_2: { noul: 0.8 }, merge_3: { noul: 1 }, merge_4: { noul: 0.99 } };
  assert.deepEqual(merges(alts, answers), [{ year: 1, choice: 0 }, { year: 3, choice: 2 }, { year: 4, choice: 0 }]);
});

test("without SUBQ_API_KEY Snap is skipped and nothing changes", async () => {
  const saved = process.env.SUBQ_API_KEY;
  delete process.env.SUBQ_API_KEY;
  try {
    const outcomes = [stay, shack];
    assert.equal(await judgeMoves("Cebu pier", outcomes), outcomes);
    assert.equal(await judgeMerges({ title: "t", story: "s" }, [{ year: 1, choice: 0, outcome: "x" }]), null);
  } finally {
    if (saved !== undefined) process.env.SUBQ_API_KEY = saved;
  }
});
