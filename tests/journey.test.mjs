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

const {
  cleanStage,
  layout,
  remember,
  applyChanges,
  lightStage,
  identifyPlayer,
  player,
} = await import("../lib/stage.ts");
const { matchNoun, catalogue } = await import("../lib/catalog.ts");
const pier = () =>
  cleanStage(
    world("Pier", { biome: "coast" }),
    {
      actors: [
        {
          id: "Dr. Aris",
          action: "point",
          target: "you",
          appearance: { outfit: "#ff3311" },
        },
      ],
      props: [
        {
          id: "ride",
          noun: "Black SUV",
          relation: "behind",
          anchor: "Dr. Aris",
        },
        {
          id: "token",
          noun: "Reef notebook",
          relation: "held_by",
          anchor: "you",
        },
      ],
      token: "token",
    },
    { you: player(profile) },
  );
test("catalogue matches compound nouns, synonyms, unknown labels and safe category fallbacks", () => {
  for (const [noun, model] of Object.entries({
    "Sleek black SUV": "car_suv",
    "Reef notebook": "book",
    "private jet": "jet",
    reef: "coral",
    "market crates": "crate",
    "notebook computer": "laptop",
  }))
    assert.equal(matchNoun(noun).model, model);
  assert.deepEqual(matchNoun("tachyon", "vehicle"), {
    model: "car",
    label: true,
  });
  assert.deepEqual(matchNoun("???", "constructor", "__proto__"), {
    model: "crate",
    label: true,
  });
  for (const id of Object.keys(catalogue))
    assert.equal(matchNoun("", "", id).model, id);
});
test("stage repairs aliases, invalid descriptors, oversized shapes and duplicate ids", () => {
  const input = identifyPlayer(
    {
      actors: [
        { id: "Ana", action: "fly" },
        { id: "you", action: "give" },
      ],
      props: [
        {
          id: "x",
          noun: "glass",
          scale: 12,
          anchor: "Ana",
          relation: "floating",
          color: "url(bad)",
        },
        { id: "x", noun: "duplicate" },
      ],
      prefabs: Array(7).fill({
        id: "x",
        parts: Array(10).fill({
          shape: "script",
          color: "bad",
          size: [-5, 9],
          position: [Infinity],
        }),
      }),
    },
    "Ana",
  );
  const stage = cleanStage(world("Lab"), input);
  assert.equal(stage.actors.length, 1);
  assert.equal(stage.actors[0].action, "wait");
  assert.equal(stage.props.length, 2);
  assert.equal(stage.props[0].scale, 2);
  assert.equal(stage.props[0].anchor, "you");
  assert.equal(stage.props[0].color, undefined);
  assert.equal(stage.prefabs.length, 3);
  assert.equal(stage.prefabs[0].parts.length, 8);
  assert.deepEqual(stage.prefabs[0].parts[0], {
    shape: "box",
    color: "#d79c52",
    size: [0.04, 2, 0.4],
    position: [0, 0, 0],
  });
});
test("cast and player look persist after absence and changed model suggestions", () => {
  const first = pier(),
    registry = remember({}, first);
  const later = cleanStage(
    world("Lab"),
    {
      actors: [
        { id: "dr. aris", action: "work", appearance: { outfit: "#004466" } },
      ],
    },
    registry,
  );
  assert.deepEqual(later.actors[1].appearance, first.actors[1].appearance);
  assert.deepEqual(later.actors[0].appearance, first.actors[0].appearance);
  assert.equal(
    lightStage(world("Lab"), registry, first.props[1]).props.at(-1).noun,
    "Reef notebook",
  );
});
test("relative layout resolves forward and cyclic anchors, scales hands and separates props", () => {
  const s = pier();
  s.props.push(
    { id: "screen", noun: "Laptop", relation: "on", anchor: "desk" },
    { id: "desk", noun: "Table", relation: "right_of", anchor: "Dr. Aris" },
    { id: "two", noun: "Table", relation: "right_of", anchor: "Dr. Aris" },
    { id: "a", noun: "Phone", anchor: "b" },
    { id: "b", noun: "Bag", anchor: "a" },
  );
  const positions = layout(s);
  assert.ok(positions.get("ride").z < positions.get("Dr. Aris").z);
  assert.equal(
    positions.get("screen").y,
    positions.get("desk").y + positions.get("desk").h,
  );
  assert.ok(positions.get("token").y > 0.5);
  assert.ok(Math.abs(positions.get("two").x - positions.get("desk").x) >= 1.8);
  for (const point of positions.values())
    assert.ok(Object.values(point).every(Number.isFinite));
});
test("ghost and real edits start independently and relocation preserves the token", () => {
  const s = pier(),
    snapshot = structuredClone(s);
  const ghost = applyChanges(s, [
    { op: "remove", id: "ride" },
    { op: "actor", id: "you", action: "slump" },
    { op: "backdrop", weather: "rain", prosperity: 900 },
  ]);
  const real = applyChanges(s, [
    {
      op: "transform",
      id: "token",
      state: "signed",
      color: "#ffddee",
      relation: "held_by",
      anchor: "Dr. Aris",
    },
    { op: "add", id: "bag", noun: "case" },
  ]);
  assert.deepEqual(s, snapshot);
  assert.equal(ghost.props.length, 1);
  assert.equal(ghost.backdrop.prosperity, 100);
  assert.equal(real.props.length, 3);
  assert.equal(real.actors[0].action, "wait");
  assert.equal(real.props[1].anchor, "Dr. Aris");
  const moved = applyChanges(real, [
    { op: "relocate", setting: "Lab", biome: "interior", noun: "microscope" },
    { op: "remove", id: "token" },
    { op: "remove", id: "you" },
  ]);
  assert.equal(moved.backdrop.setting, "Lab");
  assert.equal(moved.actors[0].id, "you");
  assert.equal(moved.props[0].state, "signed");
  assert.equal(moved.props.length, 2);
});

const { director, stream } = await import("../app/director.ts");
test("NDJSON preserves split multi-byte text and rejects an incomplete stream", async (t) => {
  const encoded = new TextEncoder().encode(
    '{"partial":{"story":"Cebu ₱"}}\n{"result":{"id":3}}\n',
  );
  const seen = [];
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of encoded) controller.enqueue(Uint8Array.of(byte));
            controller.close();
          },
        }),
      ),
  );
  const signal = new AbortController().signal;
  assert.deepEqual(await stream({}, signal, (v) => seen.push(v)), { id: 3 });
  assert.deepEqual(seen, [{ story: "Cebu ₱" }]);
  globalThis.fetch.mock.mockImplementation(
    async () => new Response('{"partial":{}}\n'),
  );
  await assert.rejects(
    stream({}, signal, () => {}),
    (e) => e === 502,
  );
});
test("stage failure restores the light descriptor while preserving cast and keepsake", async (t) => {
  const snapshots = [];
  const first = pier();
  const cast = remember({}, first);
  const token = first.props[1];
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        '{"partial":{"actors":[{"id":"you","action":"work"}]}}\n{"error":504}\n',
      ),
  );
  const direct = director(
    2,
    cast,
    profile,
    token,
    new AbortController().signal,
    (s) => snapshots.push(s),
  );
  const reading = {
    story: "Your mentor returns.",
    token: "another book",
    world: world("Test", {
      characters: [{ name: "Dr. Aris", role: "Mentor", mood: "happy" }],
    }),
  };
  direct(reading);
  direct(reading);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(globalThis.fetch.mock.callCount(), 1);
  assert.equal(snapshots.at(-2).stage.actors[0].action, "work");
  const restored = snapshots.at(-1).stage;
  assert.equal(restored.actors[1].appearance.outfit, "#ff3311");
  assert.equal(restored.props.at(-1).noun, "Reef notebook");
  assert.equal(restored.backdrop.setting, "Test");
});

test("coast layout floats boats beyond the pier and keeps a notebook off the player's head", () => {
  const s = cleanStage(world("Cebu", { biome: "coast" }), {
    token: "journal",
    props: [
      { id: "journal", noun: "Reef notebook", relation: "on", anchor: "you" },
      { id: "boat", noun: "Motorboat", relation: "near", anchor: "you" },
    ],
  });
  const map = layout(s);
  assert.ok(map.get("boat").z < -4);
  assert.ok(map.get("journal").y < map.get("you").h);
  assert.equal(s.actors[0].holding, "journal");
});

test("all catalogue models and six custom primitive shapes have finite nonzero bounds", async () => {
  const { workshop } = await import("../app/realm/models.ts");
  const { Box3, Vector3 } = await import("three");
  const kit = workshop();
  try {
    const stage = pier();
    function dimensions(prop) {
      const { root } = kit.model(prop, stage);
      const size = new Box3().setFromObject(root).getSize(new Vector3());
      assert.ok(
        size.toArray().every((n) => Number.isFinite(n) && n > 0),
        prop.id,
      );
    }
    for (const catalog of Object.keys(catalogue))
      dimensions({ id: catalog, noun: catalog, catalog });
    for (const shape of [
      "box",
      "cylinder",
      "sphere",
      "cone",
      "torus",
      "capsule",
    ]) {
      stage.prefabs = [
        {
          id: "custom",
          parts: [
            { shape, position: [0, 0, 0], size: [1, 1, 1], color: "#fafafa" },
          ],
        },
      ];
      dimensions({ id: "custom", noun: "fictional device" });
    }
  } finally {
    kit.dispose();
  }
});

const { serialize, decode, MAX_BYTES } = await import("../lib/library.ts");
const { allowed } = await import("../lib/limits.ts");
const { declutter } = await import("../lib/labels.ts");
const { directions } = await import("../lib/stage.ts");
function sampleRun() {
  const run = start("private premise", profile, cleanMoment(moment("Start")));
  run.turns = Array.from({ length: 7 }, () => ({
    ...run.turns[0],
    pick: 1,
    stage: pier(),
  }));
  return run;
}
test("autosave round trips a stage, profile, private premise and committed choices", () => {
  const run = sampleRun();
  run.turns.length = 3;
  delete run.turns[2].pick;
  const copy = decode(serialize(JSON.stringify(run)));
  assert.equal(copy.prompt, run.prompt);
  assert.deepEqual(copy.profile, profile);
  assert.equal(copy.turns[1].stage.actors[1].appearance.outfit, "#ff3311");
  assert.equal(copy.turns[0].pick, 1);
  assert.equal(chosen(copy.turns[2]), undefined);
  assert.throws(() => serialize(JSON.stringify(run), true));
});
test("public replay strips the premise and rejects invalid, incomplete or oversized snapshots", () => {
  const run = sampleRun();
  const publicRun = decode(serialize(JSON.stringify(run), true), true);
  assert.equal(publicRun.prompt, "");
  assert.equal(finished(publicRun), true);
  for (const patch of [
    { pick: 7 },
    { pick: undefined },
    { stage: null },
    { custom: run.turns[0].moment.choices[1] },
  ]) {
    const bad = structuredClone(run);
    Object.assign(bad.turns[1], patch);
    assert.throws(() => serialize(JSON.stringify(bad), true));
  }
  assert.throws(() => decode(" ".repeat(MAX_BYTES + 1)));
  assert.throws(() =>
    decode(JSON.stringify({ ...run, sources: ["javascript:alert(0)"] })),
  );
});
test("guest and signed-in caps share a hard daily ceiling", () => {
  assert.equal(allowed(false, 159, 1599), true);
  assert.equal(allowed(false, 160, 500), false);
  assert.equal(allowed(true, 160, 500), true);
  assert.equal(allowed(true, 320, 500), false);
  assert.equal(allowed(true, 0, 1600), false);
});
test("destinations replace scenery while retaining cast and keepsake", () => {
  const stage = pier();
  const move = directions(
    [{ op: "add", id: "background", noun: "murky shoreline" }],
    "You move into a dilapidated shoreline shack.",
  );
  const after = applyChanges(stage, move);
  assert.equal(after.backdrop.setting, "dilapidated shoreline shack");
  assert.equal(after.backdrop.biome, "coast");
  assert.deepEqual(
    after.actors.map((a) => a.id),
    stage.actors.map((a) => a.id),
  );
  assert.deepEqual(
    after.props.map((p) => p.noun),
    ["Reef notebook"],
  );
  assert.equal(
    cleanStage(stage.backdrop, {
      props: [{ id: "x", noun: "murky shoreline" }],
    }).props.length,
    1,
  );
  assert.equal(directions([{ op: "add", noun: "office chair" }])[0].op, "add");
});
test("projected labels prioritize people and keepsakes and hide low priority overlaps", () => {
  const tag = { x: 120, y: 70, w: 80, h: 20, priority: 1 };
  const offsets = declutter(
    [tag, { ...tag, priority: 4 }, { ...tag, priority: 3 }, { ...tag, x: 0 }],
    180,
    130,
  );
  assert.equal(offsets.get(1), 0);
  assert.equal(offsets.get(2), -25);
  assert.equal(offsets.has(0), false);
  assert.equal(offsets.has(3), false);
});
test("tabletop items fit side by side and missing anchors fall back to ground", () => {
  const s = cleanStage(world("Workshop"), {
    props: [
      { id: "t", noun: "desk" },
      ...["a", "b"].map((id) => ({
        id,
        noun: "laptop",
        relation: "on",
        anchor: "t",
      })),
      { id: "orphan", noun: "crate", relation: "on", anchor: "absent" },
    ],
  });
  const map = layout(s),
    a = map.get("a"),
    b = map.get("b"),
    desk = map.get("t");
  assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2);
  assert.equal(a.y, desk.y + desk.h);
  assert.equal(map.get("orphan").y, desk.y);
});

test("search requires opt-in, memory is scoped and optional service errors stay local", async (t) => {
  const { enrich, rememberLife } = await import("../lib/partners.ts");
  const { default: Firecrawl } = await import("@mendable/firecrawl-js");
  const { Supermemory } = await import("supermemory");
  const env = process.env;
  // Keep the service clients offline. No project credentials are needed.
  t.mock.property(process, "env", {
    ...env,
    FIRECRAWL_API_KEY: "",
    SUPERMEMORY_API_KEY: "",
  });
  const search = t.mock.method(Firecrawl.prototype, "search", async () => ({
    web: [
      { url: "https://example.org/", description: "local rent" },
      { url: "javascript:alert(1)" },
    ],
  }));
  const recall = t.mock.method(Supermemory.prototype, "search", async () => ({
    results: [{ memory: "prioritizes family" }],
  }));
  const save = t.mock.method(Supermemory.prototype, "add", async () => ({}));
  const empty = { facts: [], echoes: [] };
  assert.deepEqual(await enrich("premise", true, "player"), empty);
  process.env.FIRECRAWL_API_KEY = "test";
  process.env.SUPERMEMORY_API_KEY = "test";
  assert.deepEqual(await enrich("premise", false), empty);
  assert.equal(search.mock.callCount(), 0);
  assert.equal(recall.mock.callCount(), 0);
  const result = await enrich("premise", true, "player");
  assert.equal(result.facts.length, 1);
  assert.equal(result.echoes[0], "prioritizes family");
  assert.equal(search.mock.calls[0].arguments[1].limit, 3);
  assert.equal(save.mock.callCount(), 0);
  await rememberLife("player", sampleRun());
  assert.equal(
    save.mock.calls[0].arguments[0],
    recall.mock.calls[0].arguments[0],
  );
  assert.doesNotMatch(
    save.mock.calls[0].arguments[1].content,
    /private premise/,
  );
  search.mock.mockImplementation(async () => {
    throw Error();
  });
  recall.mock.mockImplementation(async () => {
    throw Error();
  });
  assert.deepEqual(await enrich("premise", true, "player"), empty);
});
