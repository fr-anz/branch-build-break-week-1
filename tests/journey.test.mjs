import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith(".")) return next(specifier + ".ts", context);
      throw error;
    }
  },
});
const {
  YEARS,
  apply,
  chosen,
  cleanMoment,
  cleanProfile,
  contextFor,
  current,
  finished,
  start,
} = await import("../lib/journey.ts");

const world = (setting, extra = {}) => ({
  setting,
  biome: "city",
  architecture: "modern",
  time: "day",
  weather: "clear",
  mood: "calm",
  palette: ["#111111", "nope", "#ABCDEF"],
  prosperity: 140,
  density: -5,
  shot: "wide",
  landmarks: [{ kind: "tower", label: "Hall", scale: 9 }],
  characters: [],
  ...extra,
});
const choice = (label, cash, health = 0) => ({
  label,
  outcome: label + " happened",
  cash,
  health,
  joy: 0,
  skill: 0,
  world: world(label),
});
const moment = (title, converges = []) => ({
  title,
  story: "A decision.",
  world: world(title),
  choices: [choice("A", 100), choice("B", -50, 50), choice("C", 0)],
  converges,
});
const profile = cleanProfile({
  name: "Ana",
  age: 19,
  currency: "php",
  savings: 1000,
  focus: "Code",
});

test("world descriptors from the model are clamped and repaired", () => {
  const m = cleanMoment(moment("Start"));
  assert.equal(m.world.prosperity, 100);
  assert.equal(m.world.density, 0);
  assert.deepEqual(m.world.palette, ["#111111", "#c8b6a6", "#abcdef"]);
  assert.equal(m.world.landmarks[0].scale, 3);
  assert.equal(profile.currency, "PHP");
});

test("stats compound deterministically and stay bounded", () => {
  const s = apply(
    { cash: 1000, health: 75, joy: 65, skill: 25 },
    choice("B", -50, 50),
  );
  assert.deepEqual(s, { cash: 950, health: 100, joy: 65, skill: 25 });
});

test("a run lasts exactly seven decisions", () => {
  let run = start("p", profile, cleanMoment(moment("Y1")));
  for (let y = 1; y <= YEARS; y++) {
    assert.equal(finished(run), false);
    const turns = run.turns.map((t, i) =>
      i === y - 1 ? { ...t, pick: 0 } : t,
    );
    run = { ...run, turns };
    if (y < YEARS)
      run = {
        ...run,
        turns: [
          ...run.turns,
          {
            moment: cleanMoment(moment("Y" + (y + 1)), run.turns),
            stats: current(run),
          },
        ],
      };
  }
  assert.equal(finished(run), true);
  assert.equal(current(run).cash, 1000 + 100 * YEARS);
  assert.equal(contextFor(run).history.length, YEARS);
});

test("convergence only links to alternatives that were actually not taken", () => {
  const run = start("p", profile, cleanMoment(moment("Y1")));
  const turns = [{ ...run.turns[0], pick: 1 }];
  const m = cleanMoment(
    moment("Y2", [
      { year: 1, choice: 0 },
      { year: 1, choice: 1 },
      { year: 5, choice: 2 },
    ]),
    turns,
  );
  assert.deepEqual(m.converges, [{ year: 1, choice: 0 }]);
  const custom = [{ ...run.turns[0], custom: choice("Own idea", 5) }];
  assert.equal(chosen(custom[0]).label, "Own idea");
  assert.equal(
    cleanMoment(moment("Y2", [{ year: 1, choice: 1 }]), custom).converges
      .length,
    1,
  );
});

test("generation receives committed consequences and only valid alternate edges", () => {
  const run = start("p", profile, cleanMoment(moment("One")));
  const ctx = contextFor(run, 1);
  assert.equal(ctx.stats.cash, 950);
  assert.equal(ctx.history[0].outcome, "B happened");
  assert.deepEqual(
    ctx.history[0].alternatives.map((a) => a.choice),
    [0, 2],
  );
  assert.equal(chosen(run.turns[0]), undefined);
  assert.equal(contextFor(run, "Leave").history[0].alternatives.length, 3);
  const edges = [2, 2, 4, -1, 0.5].map((choice) => ({ year: 1, choice }));
  assert.deepEqual(
    cleanMoment(moment("Two", edges), [{ ...run.turns[0], pick: 1 }]).converges,
    [edges[0]],
  );
});
