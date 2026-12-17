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
  ageAtYear,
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
          id: "journal",
          noun: "Reef notebook",
          relation: "held_by",
          anchor: "you",
        },
      ],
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
    model: "unknown",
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
  assert.equal(stage.props.length, 1);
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
  assert.deepEqual(lightStage(world("Lab"), registry).props, []);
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
  assert.ok(positions.get("journal").y > 0.5);
  assert.ok(Math.abs(positions.get("two").x - positions.get("desk").x) >= 1.8);
  for (const point of positions.values())
    assert.ok(Object.values(point).every(Number.isFinite));
});
test("ghost and real edits start independently and relocation clears the previous props", () => {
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
      id: "journal",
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
    { op: "remove", id: "journal" },
    { op: "remove", id: "you" },
  ]);
  assert.equal(moved.backdrop.setting, "Lab");
  assert.equal(moved.actors[0].id, "you");
  assert.deepEqual(
    moved.props.map((p) => p.noun),
    ["microscope"],
  );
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
test("stage failure restores the light descriptor while preserving cast", async (t) => {
  const snapshots = [];
  const first = pier();
  const cast = remember({}, first);
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        '{"partial":{"actors":[{"id":"you","action":"work"}]}}\n{"error":504}\n',
      ),
  );
  const direct = director(2, cast, profile, new AbortController().signal, (s) =>
    snapshots.push(s),
  );
  const reading = {
    story: "Your mentor returns.",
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
  assert.deepEqual(restored.props, []);
  assert.equal(restored.backdrop.setting, "Test");
});

test("coast layout floats boats beyond the pier and keeps a notebook off the player's head", () => {
  const s = cleanStage(world("Cebu", { biome: "coast" }), {
    props: [
      { id: "journal", noun: "Reef notebook", relation: "on", anchor: "you" },
      { id: "boat", noun: "Motorboat", relation: "near", anchor: "you" },
    ],
  });
  const map = layout(s);
  assert.ok(map.get("boat").z < -4);
  assert.ok(map.get("journal").y < map.get("you").h);
  assert.equal(s.actors[0].holding, "");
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
test("legacy saves discard the old token and its prop while preserving location", () => {
  const run = sampleRun();
  run.profile = cleanProfile({ ...profile, home: "  São Paulo  " });
  run.turns[0].moment.token = "Reef notebook";
  run.turns[0].stage.token = "journal";
  const restored = decode(serialize(JSON.stringify(run)));
  assert.equal(contextFor(restored).profile.home, "São Paulo");
  assert.ok(!("token" in restored.turns[0].moment));
  assert.ok(!("token" in restored.turns[0].stage));
  assert.deepEqual(
    restored.turns[0].stage.props.map((p) => p.id),
    ["ride"],
  );
  assert.ok(!("token" in contextFor(restored)));
});

test("a custom decision carries its own outcome, location and balance forward", () => {
  const run = start("Set up a workshop", profile, cleanMoment(moment("Pier")));
  run.turns[0].custom = choice("Rent the shed", -200);
  const ctx = contextFor(run);
  assert.equal(ctx.prompt, run.prompt);
  assert.equal(ctx.stats.cash, 800);
  assert.equal(ctx.history[0].custom, true);
  assert.equal(ctx.history[0].destination, "Rent the shed");
  assert.equal(ctx.history[0].outcome, "Rent the shed happened");
  assert.equal(ctx.history[0].alternatives.length, 3);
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
test("destinations replace scenery while retaining cast", () => {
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
    [],
  );
  assert.equal(
    cleanStage(stage.backdrop, {
      props: [{ id: "x", noun: "murky shoreline" }],
    }).props.length,
    0,
  );
  assert.equal(directions([{ op: "add", noun: "office chair" }])[0].op, "add");
});
test("projected labels prioritize people and hide low priority overlaps", () => {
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

test("farm scenes use real crops and tools and reject filler even during streaming", () => {
  const stage = cleanStage(
    world("Quiet provincial farmstead"),
    {
      props: [
        { id: "junk", noun: "Mystery equipment" },
        { id: "filler", noun: "Orange crate" },
        { id: "pc", noun: "Laptop", relation: "held_by" },
      ],
    },
    {},
    "You till the soil, sow seeds and repair the irrigation.",
  );
  assert.equal(stage.backdrop.architecture, "natural");
  assert.deepEqual(
    stage.props.map((p) => matchNoun(p.noun).model),
    ["rows", "seeds", "irrigation", "rake"],
  );
  assert.equal(stage.actors[0].action, "work");
  const map = layout(stage);
  assert.equal(map.get("rake").y, map.get("you").y);
  assert.ok(map.get("rake").z > map.get("you").z + 0.4);
});
test("crowded layouts separate people, floor objects and supported items", () => {
  const stage = cleanStage(
    world("Office"),
    {
      actors: ["you", "Lee", "Sam", "Ari", "May"].map((id) => ({
        id,
        action: "hug",
        target: "you",
      })),
      props: [
        { id: "pc", noun: "Laptop", relation: "held_by", anchor: "you" },
        { id: "screen", noun: "Monitor", relation: "on", anchor: "desk" },
        { id: "desk", noun: "Desk" },
        ...Array.from({ length: 8 }, (_, i) => ({
          id: "chair" + i,
          noun: "chair",
          relation: "inside",
          anchor: "you",
        })),
      ],
    },
    {},
    "You check the laptop.",
  );
  const map = layout(stage),
    desk = map.get("desk");
  assert.equal(stage.backdrop.biome, "interior");
  for (const [id, a] of map) {
    assert.equal(
      a.y,
      ["pc", "screen"].includes(id) ? desk.y + desk.h : map.get("you").y,
    );
    for (const [other, b] of map) {
      if (id === other) continue;
      assert.ok(
        a.y + a.h <= b.y ||
          b.y + b.h <= a.y ||
          Math.abs(a.x - b.x) >= (a.w + b.w) / 2 ||
          Math.abs(a.z - b.z) >= (a.d + b.d) / 2,
        id + " intersects " + other,
      );
    }
  }
});

test("the stage keeps exactly one player even when the model invents 'self'", async () => {
  const { identifyPlayer } = await import("../lib/stage.ts");
  const staged = identifyPlayer(
    {
      actors: [
        { id: "self", action: "talk" },
        { id: "you", action: "listen" },
        { id: "Leo", action: "talk", target: "me" },
      ],
      focal: "Kenji",
    },
    "Kenji",
  );
  assert.deepEqual(
    staged.actors.map((a) => a.id),
    ["you", "Leo"],
  );
  assert.equal(staged.actors[1].target, "you");
  assert.equal(staged.focal, "you");
});

test("cafés and offices labelled as city are staged indoors", async () => {
  const { indoorBiome } = await import("../lib/world.ts");
  assert.equal(indoorBiome("Quiet Shibuya cafe", "city"), "interior");
  assert.equal(indoorBiome("Open-plan office in Makati", "city"), "interior");
  assert.equal(indoorBiome("Izakaya in Shibuya", "city"), "interior");
  assert.equal(indoorBiome("Street market outside the cafe", "city"), "city");
  assert.equal(indoorBiome("Batangas hillside farm", "village"), "village");
});

test("a café has a supported cup and one player through fallback and outcome", async () => {
  const { cleanWorld } = await import("../lib/world.ts");
  const w = cleanWorld(
    world("Shibuya café", {
      characters: [{ name: "User", role: "Owner", mood: "neutral" }],
      landmarks: [{ kind: "vehicle", label: "Delivery truck", scale: 1 }],
    }),
  );
  const stage = lightStage(w, {}, "You arrange the tables.");
  assert.equal(stage.backdrop.biome, "interior");
  assert.deepEqual(
    stage.actors.map((a) => a.id),
    ["you"],
  );
  const map = layout(stage);
  assert.equal(map.size, 3);
  assert.equal(map.get("mug").y, map.get("table").y + map.get("table").h);
  const changed = applyChanges(stage, [
    { op: "actor", id: "User", action: "talk" },
  ]);
  assert.equal(changed.actors.length, 1);
  assert.equal(changed.actors[0].action, "talk");
});

test("remove a closing instruction while preserving the actual pressure", () => {
  const scene = "You open the café. Only two tables fit.";
  assert.equal(
    cleanMoment({
      ...moment("Rent"),
      story: scene + " You must now choose how to grow.",
    }).story,
    scene,
  );
  assert.equal(
    cleanMoment({
      ...moment("Rent"),
      story: scene + " You must pay rent by Friday.",
    }).story,
    scene + " You must pay rent by Friday.",
  );
});

test("age advances from the starting snapshot through the end of year seven", () => {
  assert.deepEqual(
    Array.from({ length: YEARS + 1 }, (_, i) => ageAtYear(24, i + 1)),
    [24, 25, 26, 27, 28, 29, 30, 31],
  );
});

test("a seated player faces a supported laptop, with a chair, flat papers and space under the desk", () => {
  const scene = cleanStage(
    world("Office"),
    {
      actors: [{ id: "you", action: "sit", target: "pc" }],
      props: [
        { id: "bag", noun: "briefcase", relation: "under", anchor: "desk" },
        { id: "pc", noun: "laptop", relation: "on", anchor: "desk" },
        { id: "paper", noun: "invoice", relation: "on", anchor: "desk" },
        { id: "desk", noun: "desk" },
        { id: "seat", noun: "chair", anchor: "you" },
      ],
    },
    {},
    "You sit at the laptop to review an invoice.",
  );
  const boxes = layout(scene);
  const actor = boxes.get("you"),
    desk = boxes.get("desk"),
    pc = boxes.get("pc");
  const seat = boxes.get("seat"),
    bag = boxes.get("bag"),
    paper = boxes.get("paper");
  assert.equal(seat.seatFor, "you");
  assert.equal(seat.yaw, actor.yaw);
  assert.ok(Math.hypot(seat.x - actor.x, seat.z - actor.z) < 0.1);
  assert.ok(desk.z > actor.z && pc.z > actor.z && pc.z < desk.z);
  assert.ok(
    Math.abs(Math.atan2(pc.x - actor.x, pc.z - actor.z) - actor.yaw) < 0.2,
  );
  assert.equal(pc.y, desk.y + desk.h);
  assert.equal(pc.yaw, Math.PI);
  assert.ok(paper.flat && paper.h < paper.d && paper.y === pc.y);
  assert.equal(bag.x, desk.x);
  assert.equal(bag.z, desk.z);
  assert.ok(bag.h < desk.h);
});

test("two people can each keep a mug through a scene change", () => {
  const scene = cleanStage(
    world("Café"),
    {
      actors: [
        { id: "you", action: "talk", holding: "a" },
        { id: "Kim", action: "listen", holding: "b" },
      ],
      props: [
        { id: "a", noun: "mug" },
        { id: "b", noun: "mug" },
      ],
    },
    {},
    "You and Kim each hold a mug.",
  );
  const boxes = layout(applyChanges(scene, [{ op: "backdrop", time: "dusk" }]));
  for (const [id, prop] of [
    ["you", "a"],
    ["Kim", "b"],
  ]) {
    const person = boxes.get(id),
      mug = boxes.get(prop);
    assert.ok(Math.hypot(person.x - mug.x, person.z - mug.z) < 0.7);
    assert.ok(mug.y > person.y + 0.7);
  }
});

test("pointing follows a prop target, and a forward reference lands in front of its anchor", () => {
  const boxes = layout(
    cleanStage(world("Hall"), {
      actors: [{ id: "you", action: "point", target: "board" }],
      props: [
        {
          id: "award",
          noun: "trophy",
          relation: "in_front_of",
          anchor: "board",
        },
        { id: "board", noun: "whiteboard", relation: "left_of", anchor: "you" },
      ],
    }),
  );
  const board = boxes.get("board"),
    award = boxes.get("award"),
    person = boxes.get("you");
  assert.ok(board.x < person.x && award.z > board.z);
  assert.equal(person.yaw, Math.atan2(board.x - person.x, board.z - person.z));
});

test("a custom tool keeps its long, narrow silhouette instead of a generic hammer", () => {
  const scene = cleanStage(world("Studio"), {
    props: [{ id: "stylus", noun: "stylus", category: "tool" }],
    prefabs: [
      {
        id: "stylus",
        parts: [
          {
            shape: "cylinder",
            position: [0, 0, 0],
            size: [0.1, 1, 0.1],
            color: "#111111",
          },
        ],
      },
    ],
  });
  const stylus = layout(scene).get("stylus");
  assert.equal(stylus.h / stylus.w, 10);
});

test("AI blocking preserves valid positions across a public replay and resets on relocation", () => {
  const scene = cleanStage(world("Market street"), {
    actors: [
      { id: "you", action: "listen", position: { x: -1.2, z: 0.42 } },
      {
        id: "Lin",
        action: "talk",
        position: { x: 1.1, z: 1.2 },
        appearance: { hairstyle: "bun", outfit: "blazer" },
      },
    ],
    props: [{ id: "bike", noun: "bicycle", position: { x: 2.1, z: -2.25 } }],
  });
  const run = sampleRun();
  run.turns[0].stage = scene;
  const saved = decode(serialize(JSON.stringify(run), true), true).turns[0]
    .stage;
  assert.equal(saved.actors[1].appearance.style, "blazer");
  assert.equal(saved.actors[1].appearance.hairstyle, "bun");
  const boxes = layout(saved);
  assert.equal(boxes.get("you").x, -1.2);
  assert.equal(boxes.get("Lin").z, 1.2);
  assert.equal(boxes.get("bike").z, -2.25);
  const next = applyChanges(saved, [
    { op: "relocate", setting: "Hotel lobby", biome: "interior" },
  ]);
  assert.ok(next.actors.every((a) => !a.position));
});

test("out-of-bounds and overlapping AI coordinates never stack people or suspend held objects", () => {
  const scene = cleanStage(world("Workshop"), {
    actors: ["you", "Lee", "Mai", "Ken", "Tao"].map((id) => ({
      id,
      action: "wait",
      position: { x: 999, z: 999 },
    })),
    props: [
      {
        id: "phone",
        noun: "phone",
        anchor: "you",
        relation: "held_by",
        position: { x: -999, z: -999 },
      },
    ],
  });
  const boxes = layout(scene);
  assert.equal(new Set(scene.actors.map((a) => boxes.get(a.id).x)).size, 5);
  assert.ok(Math.abs(boxes.get("phone").x - boxes.get("you").x) < 0.7);
  assert.equal(scene.actors[0].position.x, 3.5);
});

test("joint chains keep bone lengths, hand contact and stationary reduced-motion poses", async () => {
  const { workshop } = await import("../app/realm/models.ts");
  const { Vector3 } = await import("three");
  const kit = workshop();
  try {
    const keyboard = new Vector3(0, 1.01, 0.58);
    const actions = [
      "walk_toward",
      "walk_away",
      "sit",
      "work",
      "talk",
      "give",
      "hug",
      "celebrate",
      "slump",
      "point",
      "argue",
      "receive",
      "wait",
      "listen",
    ];
    for (const action of actions) {
      const actor = cleanStage(world("Office"), {
        actors: [{ id: "you", action }],
      }).actors[0];
      const person = kit.person(actor, false, keyboard, true);
      const matrices = () => {
        person.root.updateMatrixWorld(true);
        const m = [];
        person.root.traverse((o) => m.push(...o.matrixWorld.elements));
        return m;
      };
      person.animate(1, 1, true);
      const still = matrices();
      person.animate(43, 1, true);
      assert.deepEqual(matrices(), still);
      for (const t of [0, 0.25, 1.8, 5.3]) {
        person.animate(t, 1);
        assert.ok(matrices().every(Number.isFinite));
        for (const side of ["left", "right"]) {
          const shoulder = person.root.getObjectByName(side + " arm");
          const elbow = person.root.getObjectByName(side + " arm joint");
          const wrist = person.root.getObjectByName(side + " arm tip");
          const pos = (o) => o.getWorldPosition(new Vector3());
          assert.ok(shoulder.isBone && elbow.isBone && wrist.isBone);
          assert.ok(Math.abs(pos(wrist).distanceTo(pos(elbow)) - 0.354) < 1e-6);
          assert.ok(
            Math.abs(pos(elbow).distanceTo(pos(shoulder)) - 0.354) < 1e-6,
          );
          if (action === "sit")
            assert.ok(pos(wrist).distanceTo(keyboard) < 0.14);
          const ankle = pos(person.root.getObjectByName(side + " leg tip"));
          assert.ok(ankle.y >= 0.0939, action + " foot below floor");
        }
      }
    }
  } finally {
    kit.dispose();
  }
});

test("regional scenery is tied to the named location and kept outside the play floor", async () => {
  const { placeDetails, district } = await import("../app/realm/places.ts");
  assert.equal(district("Cebu City market"), "philippines");
  assert.equal(district("Shibuya street"), "japan");
  assert.equal(district("Montmartre"), "france");
  const sets = ["Cebu City", "Kyoto", "Paris", "Unspecified street"].map(
    (setting) => {
      const items = [];
      placeDetails(world(setting), (...args) => items.push(args));
      assert.ok(
        items.every(
          ([, x, y, z]) => [x, y, z].every(Number.isFinite) && z < -3.2,
        ),
      );
      return items;
    },
  );
  assert.deepEqual(sets[3], []);
  assert.ok(sets.slice(0, 3).every((s) => s.length > 0));
  assert.notDeepEqual(sets[0], sets[1]);
  assert.notDeepEqual(sets[1], sets[2]);
});

const { cleanWorld } = await import("../lib/world.ts");
test("music room remains indoors even when the story model labels it city", () => {
  assert.equal(
    cleanWorld(world("São Paulo neighborhood music room")).biome,
    "interior",
  );
});
test("the opening piano, seat and score survive staging and layout", () => {
  const s = cleanStage(
    cleanWorld(world("Apartment living room")),
    {
      actors: [
        { id: "you", action: "teach", target: "Marina" },
        { id: "Marina", action: "listen" },
      ],
      props: [
        { id: "main", catalog: "piano_upright", noun: "black upright piano" },
        {
          id: "notes",
          noun: "lesson notebook",
          relation: "on",
          anchor: "main",
        },
      ],
    },
    {},
    "You teach Marina at home.",
    "I'm sitting at a black upright piano, teaching Marina, who is beside me holding sheet music.",
  );
  const boxes = layout(s);
  assert.ok(boxes.has("main"));
  assert.ok([...boxes.values()].some((p) => p.seatFor === "you"));
  assert.equal(s.actors[0].target, "main");
  assert.ok(
    s.props.some(
      (p) =>
        p.anchor === "Marina" &&
        p.relation === "held_by" &&
        /sheet music/i.test(p.noun),
    ),
  );
  assert.equal(boxes.get("notes").y, boxes.get("main").y + boxes.get("main").h);
});
test("a missing model for a focal object does not erase it", () => {
  const s = cleanStage(
    world("Observatory"),
    {
      props: [
        { id: "optic", noun: "brass refracting telescope", catalog: "made_up" },
      ],
      focal: "optic",
    },
    {},
    "You calibrate the telescope.",
  );
  assert.ok(layout(s).has("optic"));
});

test("custom geometry outranks misleading catalog hints and stays in the hand", () => {
  for (const [noun, catalog] of [
    ["blue glass vase", "case"],
    ["brass telescope handle", "custom"],
  ]) {
    const stage = cleanStage(
      world("Glass workshop"),
      {
        actors: [{ id: "you", action: "work", holding: "piece" }],
        props: [{ id: "piece", noun, catalog, category: "tool" }],
        prefabs: [
          {
            id: "piece",
            parts: [
              {
                shape: "cylinder",
                position: [0, 0, 0],
                size: [0.1, 0.3, 0.1],
                color: "#123456",
              },
            ],
          },
        ],
      },
      {},
      "You examine the piece.",
    );
    assert.equal(stage.actors[0].holding, "piece");
    const item = layout(stage).get("piece");
    assert.ok(item.y > 0.5 && Math.abs(item.h / item.w - 3) < 0.001);
  }
});
test("public events in an observatory do not turn the room into a pub", () => {
  const s = cleanStage(
    cleanWorld(world("Manila observatory")),
    {},
    {},
    "You plan public stargazing nights.",
  );
  assert.ok(!s.props.some((p) => p.noun === "Mug"));
});

test("opening context reaches the stage request without corrupting long JSON", async () => {
  const { stageBrief } = await import("../app/director.ts");
  const premise = "I'm holding a silver compass at the pier.";
  const people = Array.from({ length: 4 }, (_, i) => ({
    name: "Crew " + i,
    role: "\n".repeat(900),
  }));
  const brief = stageBrief(
    3,
    "You return to the harbor.",
    world("Pier", { characters: people }),
    {},
    profile,
    premise,
  );
  assert.ok(brief.length <= 5000);
  assert.equal(JSON.parse(brief).premise, premise);
});

test("sheet-music notebook and sheet music represent a single hand prop", () => {
  const s = cleanStage(
    cleanWorld(world("Living room")),
    {
      actors: [
        { id: "you", action: "sit" },
        { id: "Marina", action: "listen", holding: "score" },
      ],
      props: [
        {
          id: "score",
          noun: "open sheet-music notebook",
          catalog: "book",
          relation: "held_by",
          anchor: "Marina",
        },
      ],
    },
    {},
    "You teach Marina.",
    "Marina is beside me holding sheet music.",
  );
  assert.equal(s.props.filter((p) => /sheet/i.test(p.noun)).length, 1);
  assert.equal(s.actors[1].holding, "score");
});

test("100 scene variations retain the subject through layout, geometry and replay", async () => {
  const { workshop } = await import("../app/realm/models.ts");
  const { Box3, Vector3 } = await import("three");
  const kit = workshop();
  const cases = [
    ["São Paulo music room", "black upright piano", "piano"],
    ["Rooftop garden", "brass telescope", "telescope"],
    ["Seoul art studio", "oak easel", "easel"],
    ["Tailor's workshop", "sewing machine", "sewing_machine"],
    ["Ceramics classroom", "pottery wheel", "pottery_wheel"],
    ["Tidepool laboratory", "brass microscope", "microscope"],
    ["Teaching hospital ward", "hospital bed", "hospital_bed"],
    ["Rehearsal hall", "electric guitar", "guitar"],
    ["Conference room", "whiteboard", "whiteboard"],
    ["Tokyo recording studio", "microphone stand", "mic_stand"],
  ];
  try {
    for (const [setting, noun, model] of cases) {
      const w = cleanWorld(
        world(setting, {
          landmarks: [{ label: noun, scale: 1, kind: "monument" }],
        }),
      );
      for (const [variant, extra] of Object.entries({
        standard: {},
        wrongCatalog: { catalog: "case" },
        badCoordinates: { position: { x: 80, z: -999 } },
        behind: { relation: "behind" },
        orphan: { anchor: "missing", relation: "on" },
        self: { anchor: "subject" },
        crowded: { position: { x: 0, z: 1 } },
        mini: { scale: 0.2 },
        large: { scale: 9 },
        unfamiliarCategory: { category: "tool" },
      })) {
        const tag = setting + "/" + variant;
        const actors = Array.from(
          { length: variant === "crowded" ? 5 : 2 },
          (_, i) => ({
            id: i ? "guest" + i : "you",
            action: "listen",
            target: "subject",
          }),
        );
        const s = cleanStage(
          w,
          {
            actors,
            props: [{ id: "subject", noun, ...extra }],
            focal: "subject",
          },
          {},
          "You demonstrate the " + noun + ".",
        );
        const run = sampleRun();
        run.turns[0].stage = s;
        const saved = decode(serialize(JSON.stringify(run), true), true)
          .turns[0].stage;
        for (const scene of [s, saved]) {
          const prop = scene.props.find((p) => p.id === "subject");
          assert.ok(prop, tag);
          assert.equal(
            matchNoun(prop.noun, prop.category, prop.catalog).model,
            model,
            tag,
          );
          const boxes = layout(scene),
            b = boxes.get("subject");
          assert.ok(
            b && [b.x, b.y, b.z, b.yaw, b.w, b.d, b.h].every(Number.isFinite),
            tag,
          );
          assert.ok(b.w > 0 && b.d > 0 && b.h > 0, tag);
          for (const a of actors) {
            const actor = boxes.get(a.id);
            assert.ok(
              Math.abs(b.x - actor.x) >= (b.w + actor.w) / 2 ||
                Math.abs(b.z - actor.z) >= (b.d + actor.d) / 2,
              tag,
            );
          }
          const { root } = kit.model(prop, scene);
          const extent = new Box3().setFromObject(root).getSize(new Vector3());
          assert.ok(
            extent.toArray().every((x) => Number.isFinite(x) && x > 0),
            tag,
          );
        }
      }
    }
  } finally {
    kit.dispose();
  }
});

test("a display stand under a monitor stays a support, not a market stall", () => {
  const scene = cleanStage(
    cleanWorld(world("Living room")),
    {
      props: [
        { id: "s", noun: "wooden display stand", catalog: "table" },
        {
          id: "schedule",
          noun: "lesson schedule screen",
          relation: "on",
          anchor: "s",
        },
      ],
    },
    {},
    "You check the schedule.",
  );
  const boxes = layout(scene);
  assert.equal(boxes.get("schedule").y, boxes.get("s").y + boxes.get("s").h);
  assert.equal(matchNoun("fruit stand").model, "stall");
});

test("stands for instruments and sheet music do not spawn market stalls", () => {
  assert.equal(
    matchNoun("black metal music stand", "stand", "stand").model,
    "music_stand",
  );
  assert.notEqual(matchNoun("tripod stand").model, "stall");
  assert.equal(matchNoun("lemonade stand").model, "stall");
});
test("opening actions belong to the named subject and allow two separate copies", () => {
  const s = cleanStage(
    cleanWorld(world("Studio")),
    {
      actors: [
        { id: "you", action: "wait" },
        { id: "May", action: "listen" },
      ],
    },
    {},
    "You rehearse.",
    "May is seated at the piano, holding a book. I am holding a book.",
  );
  assert.equal(s.actors[0].action, "wait");
  assert.equal(s.actors[1].action, "sit");
  assert.ok(s.actors.every((a) => a.holding));
  assert.notEqual(s.actors[0].holding, s.actors[1].holding);
});

test("reciprocal proximity cannot displace a shared instrument behind its operator", () => {
  const scene = cleanStage(
    cleanWorld(world("Observatory")),
    {
      actors: [
        {
          id: "you",
          action: "work",
          target: "scope",
          position: { x: 0, z: 1 },
        },
        {
          id: "Sam",
          action: "work",
          target: "scope",
          position: { x: 2.2, z: 0.2 },
        },
      ],
      props: [
        {
          id: "scope",
          noun: "brass telescope",
          anchor: "deck",
          relation: "near",
          scale: 1.2,
          position: { x: 0, z: -2 },
        },
        {
          id: "deck",
          noun: "viewing deck",
          catalog: "platform",
          anchor: "scope",
          relation: "near",
          scale: 0.8,
          position: { x: 0, z: -1.4 },
        },
      ],
      focal: "scope",
    },
    {},
    "You adjust the telescope with Sam.",
  );
  const boxes = layout(scene);
  assert.equal(
    boxes.get("scope").x,
    (boxes.get("you").x + boxes.get("Sam").x) / 2,
  );
});
test("scene requests distinguish story turn from calendar year", async () => {
  const { stageBrief } = await import("../app/director.ts");
  const brief = JSON.parse(
    stageBrief(7, "Next year's program", world("School"), {}, profile),
  );
  assert.equal(brief.year, 7);
  assert.equal(brief.calendarYear, 2033);
});
test("unknown focal geometry survives a public replay with no invented catalogue match", () => {
  const s = cleanStage(
    world("Studio"),
    {
      props: [{ id: "fixture", noun: "iridescent heliostat" }],
      focal: "fixture",
    },
    {},
    "The mirror moves.",
  );
  const run = sampleRun();
  run.turns[0].stage = s;
  const saved = decode(serialize(JSON.stringify(run), true), true).turns[0]
    .stage;
  assert.equal(saved.focal, "fixture");
  assert.equal(saved.props[0].noun, "iridescent heliostat");
  assert.ok(layout(saved).has("fixture"));
});

test("stale dates on current schedules are dropped unless the narrative establishes them", async () => {
  const { stageBrief } = await import("../app/director.ts");
  const w = world("School", {
    landmarks: [
      { kind: "screen", label: "2027 program schedule", scale: 1 },
      { kind: "monument", label: "1992 memorial", scale: 1 },
    ],
  });
  const labels = (story) =>
    JSON.parse(stageBrief(7, story, w, {}, profile)).landmarks.map(
      (l) => l.label,
    );
  assert.deepEqual(labels("Plan next year's program."), [
    "program schedule",
    "1992 memorial",
  ]);
  assert.deepEqual(labels("Review the archived 2027 schedule."), [
    "2027 program schedule",
    "1992 memorial",
  ]);
});
