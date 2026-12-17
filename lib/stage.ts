import { z } from "zod";
import { catalogue, matchNoun } from "./catalog";
import {
  biomes,
  characterMoods,
  indoorBiome,
  moods,
  shots,
  times,
  weathers,
  type World,
} from "./world";

const actions = [
  "talk",
  "listen",
  "give",
  "receive",
  "point",
  "walk_toward",
  "walk_away",
  "celebrate",
  "slump",
  "argue",
  "hug",
  "work",
  "sit",
  "wait",
] as const;
const relations = [
  "behind",
  "in_front_of",
  "left_of",
  "right_of",
  "near",
  "on",
  "under",
  "inside",
  "held_by",
  "far_background",
] as const;
const shapes = [
  "box",
  "cylinder",
  "sphere",
  "cone",
  "torus",
  "capsule",
] as const;
const s = z.string(),
  n = z.number();
export const appearance = z.object({
  age: s,
  build: s,
  outfit: s,
  hair: s,
  skin: s,
  accessory: s,
  style: s.optional(),
  hairstyle: s.optional(),
});
// Positions are floor coordinates in metres. Elevation follows the support.
const position = z.object({ x: n, z: n });
function bounded(pos: z.infer<typeof position> | undefined, actor = false) {
  if (!pos) return;
  return {
    x: clamp(pos.x, actor ? -3.5 : -5, actor ? 3.5 : 5, 0),
    z: clamp(pos.z, actor ? -0.6 : -3, actor ? 1.4 : 2, 0),
  };
}
const actor = z.object({
  position: position.optional(),
  id: s,
  action: s,
  target: s.optional(),
  holding: s.optional(),
  mood: s.optional(),
  appearance: appearance.partial().optional(),
});
const prop = z.object({
  position: position.optional(),
  id: s,
  noun: s,
  category: s.optional(),
  catalog: s.optional(),
  relation: s.optional(),
  anchor: s.optional(),
  scale: n.optional(),
  color: s.optional(),
  state: s.optional(),
});
const part = z.object({
  shape: s,
  position: z.array(n),
  size: z.array(n),
  color: s,
});
export const stageSchema = z.object({
  actors: z.array(actor),
  props: z.array(prop),
  focal: s,
  shot: s,
  prefabs: z.array(z.object({ id: s, parts: z.array(part) })).optional(),
});
export const changeSchema = z.object({
  op: s,
  id: s.optional(),
  noun: s.optional(),
  category: s.optional(),
  relation: s.optional(),
  anchor: s.optional(),
  scale: n.optional(),
  state: s.optional(),
  color: s.optional(),
  action: s.optional(),
  target: s.optional(),
  mood: s.optional(),
  weather: s.optional(),
  time: s.optional(),
  prosperity: n.optional(),
  setting: s.optional(),
  biome: s.optional(),
});
export type Change = z.infer<typeof changeSchema>;
export type Appearance = z.infer<typeof appearance>;
export type Cast = Record<string, Appearance>;
export type Draft = z.infer<typeof stageSchema>;
export type Prop = z.infer<typeof prop>;
const trim = (x: string | undefined, d = "") => x?.trim().slice(0, 44) || d;
const clamp = (x: number | undefined, min: number, max: number, d = 1) =>
  Number.isFinite(x) ? Math.max(min, Math.min(max, x!)) : d;
const color = (x?: string, d?: string) =>
  /^#[a-f0-9]{6}$/i.test(x ?? "") ? x! : d;
function pick<T extends string>(
  options: readonly T[],
  x: string | undefined,
  d: T,
): T {
  return options.find((v) => v === x?.toLowerCase()) ?? d;
}
export function look(name: string, a: Partial<Appearance> = {}): Appearance {
  const hash = Array.from(name).reduce(
    (x, c) => (x * 31 + c.charCodeAt(0)) >>> 0,
    0,
  );
  return {
    age: trim(a.age, "adult"),
    build: trim(a.build, "average"),
    outfit: color(
      a.outfit,
      ["#df7253", "#53ac97", "#dbab43", "#7482bc"][hash % 4],
    )!,
    hair: color(a.hair, "#342736")!,
    skin: color(a.skin, ["#db925b", "#955632", "#efba8e"][(hash >>> 4) % 3])!,
    accessory: trim(a.accessory),
    style: trim(
      /^(hoodie|blazer|jacket|apron|suit|coat)$/i.test(a.outfit ?? "")
        ? a.outfit
        : a.style,
    ),
    hairstyle: trim(a.hairstyle),
  };
}
export function player(p: { name: string; age: number; focus: string }) {
  return look(p.name + p.focus, {
    age: p.age < 16 ? "young" : p.age >= 60 ? "senior" : "adult",
    build: /sport|basket|athlet/i.test(p.focus) ? "athletic" : "average",
    outfit: "#218f9c",
    style: /food|cook|cafe/i.test(p.focus)
      ? "apron"
      : /business|finance|law/i.test(p.focus)
        ? "blazer"
        : "hoodie",
    hair: p.age >= 60 ? "#ccc5bd" : "#242033",
    accessory: /marine|div|ocean|bio/i.test(p.focus)
      ? "goggles"
      : /code|tech|engine|medicine|research/i.test(p.focus)
        ? "glasses"
        : /sport|basket|farm/i.test(p.focus)
          ? "cap"
          : "satchel",
  });
}
const place =
  /\b(shoreline|coastline|coast|shore|beach|waterfront|ocean|sea|harbou?r|bay|dock|pier|riverbank|river|water|sky|horizon|city|skyline|district|alley|road|street|village|valley|forest|mountains?|desert|island|landscape|room|interior|shack|workshop|studio|office|laboratory|lab|apartment|kitchen|warehouse|classroom|campus|library|hospital|clinic|airport|station|market|shop|cafe|restaurant|bakery|hotel|school|stadium|cabin|hut|garage|rooftop)\s*$/i;
export function isPlace(noun: string, category?: string) {
  return (
    place.test(noun.replaceAll("_", " ").trim()) ||
    /^(place|location|landscape|environment|scenery|backdrop|terrain)$/i.test(
      category ?? "",
    )
  );
}
export function directions(changes: Change[], outcome = "") {
  const result = changes.slice(0, 8).map((c) => {
    const noun = c.noun || c.id || "";
    if (
      (c.op === "add" || c.op === "transform") &&
      (c.setting || isPlace(noun, c.category))
    )
      return {
        ...c,
        op: "relocate",
        setting: c.setting || noun,
        noun: undefined,
      };
    if (c.op === "relocate" && c.noun && isPlace(c.noun, c.category))
      return { ...c, setting: c.setting || c.noun, noun: undefined };
    return c;
  });
  const match = outcome.match(
    /\b(?:move(?:s|d)?|relocate(?:s|d)?|settle(?:s|d)?|return(?:s|ed)?|arrive(?:s|d)?|flee|travel|retreat|migrate|shift)\s+(?:back )?(?:to|into|in|at)\s+(?:a |an |the )?([^.,;!?]{2,65})/i,
  );
  const destination = match?.[1].split(
    /\s+(?:and|where|with|to|for|but|as)\s+/i,
  )[0];
  if (destination && isPlace(destination)) {
    const move = result.find((c) => c.op === "relocate");
    if (move && !changes.some((c) => c.op === "relocate"))
      move.setting = destination;
    if (!move) result.unshift({ op: "relocate", setting: destination });
  }
  return result.slice(0, 8);
}
function destinationBiome(
  setting: string,
  previous: World["biome"],
): World["biome"] {
  if (
    /inside|interior|room|laboratory|library|office|studio|workshop|kitchen|apartment|clinic|garage|classroom|warehouse/i.test(
      setting,
    )
  )
    return "interior";
  if (/coast|shore|pier|beach|harbou?r|dock|island/i.test(setting))
    return "coast";
  if (/forest|desert|mountain|village/i.test(setting))
    return setting
      .match(/forest|desert|mountain|village/i)![0]
      .toLowerCase() as World["biome"];
  if (/city|street|district|station|airport|campus/i.test(setting))
    return "city";
  return previous;
}
function cleanProp(p: Prop): Prop {
  const noun = trim(p.noun, "Object");
  return {
    id: trim(p.id, noun),
    position: bounded(p.position),
    noun,
    category: trim(p.category).toLowerCase(),
    catalog: trim(p.catalog),
    relation: pick(relations, p.relation, "near"),
    anchor: trim(p.anchor, "you"),
    scale: clamp(p.scale, 0.35, 2),
    color: color(p.color),
    state: trim(p.state),
  };
}
const playerAliases = new Set([
  "you",
  "user",
  "the user",
  "me",
  "self",
  "myself",
  "player",
  "the player",
  "protagonist",
  "main character",
  "yourself",
]);
function playerId(value: string, name = "you") {
  const key = value.trim().toLowerCase();
  return playerAliases.has(key) || key === name.toLowerCase() ? "you" : value;
}
export function identifyPlayer(input: Partial<Draft>, name: string) {
  const id = (value?: string) => value && playerId(value, name);
  const seen = new Set<string>();
  return {
    ...input,
    focal: id(input.focal),
    // The stage model sometimes invents a second player ("self"); keep one actor per id.
    actors: input.actors
      ?.map((a) => ({ ...a, id: id(a.id)!, target: id(a.target) }))
      .filter((a) => !seen.has(a.id) && !!seen.add(a.id)),
    props: input.props?.map((p) => ({ ...p, anchor: id(p.anchor) })),
  };
}
const handheld = new Set([
  "rake",
  "book",
  "letter",
  "phone",
  "microphone",
  "hammer",
  "flask",
  "mug",
  "key",
  "medal",
  "compass",
  "pick",
  "trophy",
  "camera",
]);

export function cleanStage(
  world: World,
  input: Partial<Draft>,
  cast: Cast = {},
  story?: string,
  opening = "",
) {
  input = identifyPlayer(input, "you");
  const actors = [] as (Omit<Draft["actors"][number], "appearance"> & {
    appearance: Appearance;
  })[];
  const ids = new Set<string>();
  const list = input.actors ?? [];
  for (const a of [
    list.find((a) => a.id.toLowerCase() === "you") ?? {
      id: "you",
      action: "wait",
    },
    ...list,
  ]) {
    const id = a.id.toLowerCase() === "you" ? "you" : trim(a.id);
    if (!id || ids.has(id) || actors.length >= 5) continue;
    ids.add(id);
    const key = Object.keys(cast).find(
      (k) => k.toLowerCase() === id.toLowerCase(),
    );
    actors.push({
      id,
      action: pick(actions, a.action, "wait"),
      position: bounded(a.position, true),
      target: trim(a.target),
      holding: trim(a.holding),
      mood: pick(characterMoods, a.mood, "neutral"),
      appearance: key ? cast[key] : look(id, a.appearance),
    });
  }
  const props: Prop[] = [];
  const kind = (p: Prop) => matchNoun(p.noun, p.category, p.catalog).model;
  const location = world.setting;
  const farm =
    /\b(farm(?:stead|land)?|paddy|crop fields?|vegetable plot|rice field|orchard)\b/i.test(
      location,
    ) && !/office|kitchen|classroom|market|street|inside/i.test(location);
  const office =
    /\b(office|cubicle|coworking|conference room|computer lab)\b/i.test(
      location,
    ) && !/outside|street|plaza/i.test(location);
  const teaching = /classroom|lecture hall/i.test(location);
  if (farm && !["space", "underwater"].includes(world.biome))
    world = { ...world, biome: "village", architecture: "natural" };
  else if (office || teaching) world = { ...world, biome: "interior" };
  const venue =
    !office &&
    !teaching &&
    world.biome === "interior" &&
    /caf[eé]|coffee ?shop|izakaya|restaurant|diner|bistro|\bpub\b|ramen|tea ?house/i.test(
      location + " " + (story ?? ""),
    );
  const customIds = new Set(
    (input.prefabs ?? [])
      .slice(0, 3)
      .filter((f) => f.parts.length)
      .map((f) => trim(f.id)),
  );
  for (const raw of input.props ?? []) {
    const p = cleanProp(raw);
    // A generated recipe for a named part beats partial noun matches
    // ("telescope handle") and guesses such as catalog="case" for a vase.
    if (
      customIds.has(p.id) &&
      (matchNoun(p.noun).model === "unknown" ||
        /\b(handle|knob|valve|wheel|lens|strap|lid|pedal|dial|switch)$/i.test(
          p.noun,
        ))
    ) {
      p.catalog = "@prefab";
      p.category = "";
    } else if (p.catalog === "@prefab") p.catalog = "";
    const holder = actors.find((a) => a.holding === p.id);
    if (holder) Object.assign(p, { anchor: holder.id, relation: "held_by" });
    const model = kind(p);
    if (
      (!p.catalog && isPlace(p.noun, p.category)) ||
      ids.has(p.id) ||
      props.length >= 12
    )
      continue;
    if (model === "unknown" && !customIds.has(p.id)) {
      // Preserve named subjects even if the model invented a catalogue id.
      // Never turn a whole location or filler into a physical object.
      if (
        isPlace(p.noun, p.category) ||
        /^(?:mystery |generic )?(?:object|equipment|item|thing|prop|furniture|vehicle|hall|floor|wall|ceiling|sky)$/i.test(
          p.noun,
        )
      )
        continue;
      if (
        p.id !== input.focal &&
        !actors.some((a) => a.target === p.id || a.holding === p.id) &&
        !world.landmarks.some(
          (l) => l.label.toLowerCase() === p.id.toLowerCase(),
        ) &&
        !p.catalog &&
        !story?.toLowerCase().includes(p.noun.toLowerCase())
      )
        continue;
    }
    if (story !== undefined) {
      if (
        world.biome === "interior" &&
        ["truck", "car", "car_suv", "jet", "boat", "rocket"].includes(model) &&
        !/garage|hangar|showroom|workshop|warehouse/i.test(location)
      )
        continue;
      if (
        model === "crate" &&
        !/\b(crate|box|boxes|container|package|parcel)s?\b/i.test(story)
      )
        continue;
      if (["house", "tower", "hospital", "shop"].includes(model)) continue;
      if (
        farm &&
        ["laptop", "monitor", "table", "chair"].includes(model) &&
        !/computer|laptop|desk|chair|table/i.test(story)
      )
        continue;
      // A second person can have their own copy of the same object.
      if (
        model !== "unknown" &&
        props.some(
          (q) =>
            kind(q) === model &&
            q.anchor === p.anchor &&
            q.relation === p.relation &&
            q.noun.toLowerCase() === p.noun.toLowerCase() &&
            !actors.some((a) => a.holding === p.id || a.target === p.id),
        )
      )
        continue;
    }
    ids.add(p.id);
    props.push(p);
  }
  function ensure(noun: string, relation = "behind", owner?: string) {
    const model = matchNoun(noun).model;
    const existing = props.find(
      (p) =>
        kind(p) === model &&
        (!owner || p.relation !== "held_by" || p.anchor === owner),
    );
    if (existing) return existing;
    if (props.length >= 12) return;
    let id: string = model;
    while (ids.has(id)) id += "_";
    ids.add(id);
    const p = cleanProp({ id, noun, relation });
    props.push(p);
    return p;
  }
  if (story !== undefined) {
    // Recover omitted foreground objects from present landmarks. Never
    // import a previous year's action into a new location.
    for (const landmark of world.landmarks) {
      const model = matchNoun(landmark.label).model;
      if (
        [
          "piano",
          "easel",
          "telescope",
          "microscope",
          "guitar",
          "whiteboard",
          "sewing_machine",
          "pottery_wheel",
        ].includes(model)
      )
        ensure(landmark.label);
    }
    function subject(index: number) {
      const clause = opening
        .slice(0, index)
        .split(/[.!?;]/)
        .at(-1)!
        .toLowerCase();
      let actor = actors[0],
        last = -1;
      for (const word of clause.matchAll(/[\p{L}\p{N}_’-]+/gu)) {
        if (word[0] === "i" || word[0] === "i’m") last = word.index;
      }
      for (const other of actors.slice(1)) {
        const name = other.id.toLowerCase();
        const at = clause.lastIndexOf(name);
        if (
          at > last &&
          !/[\p{L}\p{N}_]/u.test(clause[at - 1] ?? "") &&
          !/[\p{L}\p{N}_]/u.test(clause[at + name.length] ?? "")
        ) {
          actor = other;
          last = at;
        }
      }
      return actor;
    }
    const seated =
      /\b(?:sit(?:ting)?|seated) (?:down )?(?:at|by|before|in front of) (?:an? |the |my )?([^,.;!?]{1,42})/i.exec(
        opening,
      );
    const stationNoun = seated?.[1]
      .split(/\b(?:and|while|in|beside|with|near|at|to)\b/i)[0]
      .trim();
    const target = stationNoun && matchNoun(stationNoun).model;
    if (
      stationNoun &&
      target &&
      [
        "piano",
        "table",
        "workbench",
        "laptop",
        "sewing_machine",
        "pottery_wheel",
      ].includes(target)
    ) {
      const station = ensure(stationNoun);
      if (station && seated) {
        Object.assign(subject(seated.index), {
          action: "sit",
          target: station.id,
        });
        if (
          /\b(black|white|red|green|blue|silver|yellow|gold|brown)\b/i.test(
            stationNoun,
          )
        ) {
          station.noun = stationNoun;
          station.color = undefined;
        }
      }
    }
    // Use explicit ownership if the scene planner omitted a hand prop.
    for (const hit of opening.matchAll(
      /\b(?:holding|holds?|carrying|carries) (?:an? |the |my )?([^,.;!?]{1,40})/gi,
    )) {
      const noun = hit[1]
        .split(/\b(?:and|while|beside|near|at|in|to|with)\b/i)[0]
        .trim();
      const model = matchNoun(noun).model;
      if (!handheld.has(model)) continue;
      const holder = subject(hit.index);
      const item =
        props.find(
          (p) =>
            p.relation === "held_by" &&
            p.anchor === holder.id &&
            (kind(p) === model ||
              (["book", "letter"].includes(model) &&
                ["book", "letter"].includes(kind(p)))),
        ) ?? ensure(noun, "near", holder.id);
      if (item)
        Object.assign(item, { noun, relation: "held_by", anchor: holder.id });
    }

    if (
      farm ||
      /\b(till(?:ing)? the soil|plow(?:ing)? the field|sow(?:ing)? seeds)\b/i.test(
        story,
      )
    ) {
      ensure("Crop rows");
      ensure("Seed sack", "right_of");
      if (/irrigat|water pipe/i.test(story)) ensure("Irrigation pipe");
      if (/till|soil|seed|rake|hoe|plant|sow|dig|plow|plough/i.test(story)) {
        const tool = ensure("Rake");
        if (tool) Object.assign(tool, { relation: "held_by", anchor: "you" });
        actors[0].action = "work";
      }
    } else if (venue) {
      ensure("Table");
      ensure("Mug");
      if (/greens|vegetables|tomatoes|fresh produce/i.test(story))
        ensure("Fresh produce");
    } else if (office) {
      ensure("Desk");
      if (!props.some((p) => kind(p) === "laptop")) ensure("Monitor");
    } else if (teaching) {
      ensure("Whiteboard");
      ensure("Classroom seats", "right_of");
      if (actors[0].action !== "sit" && /teach|present|explain/i.test(story))
        actors[0].action = "point";
    } else if (/hospital ward|patient room|bedside/i.test(location))
      ensure("Hospital bed");
    else if (/marketplace|market stall|street market/i.test(location))
      ensure("Market stall");
    else if (
      /workshop|repair shop/i.test(location) &&
      !/arts? center|music|dance|theat/i.test(location)
    )
      ensure("Workbench", "right_of");
    else if (/concert|music stage|performance stage/i.test(location)) {
      ensure("Stage");
      ensure("Mic stand", "right_of");
    }
  }
  if (
    story &&
    /\b(fresh produce|vegetables|tomatoes)\b/i.test(story) &&
    /\b(stall|table|market|sell|selling)\b/i.test(story)
  )
    ensure("Fresh produce");
  for (const a of actors) {
    a.holding = "";
    if (
      a.action === "sit" &&
      !props.some(
        (p) => kind(p) === "chair" && (p.anchor === a.id || p.id === a.target),
      ) &&
      props.length < 12
    ) {
      let id = a.id.slice(0, 32) + " seat";
      while (ids.has(id)) id += "_";
      ids.add(id);
      props.push(
        cleanProp({ id, noun: "Chair", anchor: a.id, relation: "behind" }),
      );
    }
  }
  for (const p of props) {
    const model = kind(p);
    const tableItem = [
      "mug",
      "produce",
      "book",
      "letter",
      "phone",
      "flask",
      "microscope",
      "sewing_machine",
    ].includes(model);
    if (
      tableItem &&
      p.relation !== "held_by" &&
      !(
        p.relation === "on" &&
        props.some(
          (q) =>
            q.id === p.anchor &&
            [
              "table",
              "workbench",
              "display_stand",
              "crate",
              "platform",
              "piano",
            ].includes(kind(q)),
        )
      )
    ) {
      const table =
        props.find((q) => kind(q) === "table" || kind(q) === "workbench") ??
        (story && world.biome === "interior"
          ? ensure("Table", "right_of")
          : undefined);
      if (table) Object.assign(p, { relation: "on", anchor: table.id });
    }
    if (model === "laptop" || model === "monitor") {
      const desk =
        props.find(
          (q) =>
            q.id === p.anchor &&
            ["table", "workbench", "display_stand"].includes(kind(q)),
        ) ??
        props.find((q) =>
          ["table", "workbench", "display_stand"].includes(kind(q)),
        ) ??
        ensure("Desk");
      if (desk) Object.assign(p, { relation: "on", anchor: desk.id });
    }
    if (p.relation !== "held_by") continue;
    const actor = actors.find((a) => a.id === p.anchor) ?? actors[0];
    if (
      actor.holding ||
      (!(model === "unknown" && customIds.has(p.id)) && !handheld.has(model))
    ) {
      p.relation = "near";
      continue;
    }
    p.anchor = actor.id;
    actor.holding = p.id;
  }
  // Break dangling references before layout and before serializing a replay.
  for (const p of props)
    if (!ids.has(p.anchor!) || p.anchor === p.id)
      Object.assign(p, { anchor: "you", relation: "near" });
  for (const a of actors) if (!ids.has(a.target!)) a.target = "";
  const prefabs = (input.prefabs ?? []).slice(0, 3).map((f) => ({
    id: trim(f.id),
    parts: f.parts.slice(0, 8).map((p) => ({
      shape: pick(shapes, p.shape, "box"),
      color: color(p.color, "#d79c52")!,
      position: [0, 1, 2].map((i) => clamp(p.position[i], -1, 1, 0)),
      size: [0, 1, 2].map((i) => clamp(p.size[i], 0.04, 2, 0.4)),
    })),
  }));
  return {
    backdrop: world,
    actors,
    props,
    focal: ids.has(input.focal ?? "") ? input.focal! : "you",
    shot: pick(shots, input.shot, world.shot),
    prefabs,
  };
}
export type Stage = ReturnType<typeof cleanStage>;
export function remember(cast: Cast, stage: Stage): Cast {
  return {
    ...Object.fromEntries(stage.actors.map((a) => [a.id, a.appearance])),
    ...cast,
  };
}
export function lightStage(w: World, cast: Cast, story = "", opening = "") {
  return cleanStage(
    w,
    {
      actors: w.characters.map((c) => ({
        id: c.name,
        action: "talk",
        target: "you",
        mood: c.mood,
      })),
      props: w.landmarks.map((l, i) => ({
        id: l.label || l.kind,
        noun: l.label || l.kind,
        category: l.kind,
        scale: l.scale,
        relation: i ? "right_of" : "behind",
      })),
    },
    cast,
    story,
    opening,
  );
}
export function shift(w: World, changes: Change[]) {
  for (const c of directions(changes)) {
    if (c.op === "relocate")
      w = {
        ...w,
        setting: trim(c.setting, w.setting),
        biome: indoorBiome(
          c.setting ?? "",
          pick(biomes, c.biome, destinationBiome(c.setting ?? "", w.biome)),
        ),
        landmarks: [
          { kind: "monument", label: trim(c.noun, c.setting), scale: 1 },
        ],
      };
    if (c.op === "backdrop" || c.op === "relocate")
      w = {
        ...w,
        time: pick(times, c.time, w.time),
        weather: pick(weathers, c.weather, w.weather),
        mood: pick(moods, c.mood, w.mood),
        prosperity: clamp(c.prosperity, 0, 100, w.prosperity),
      };
  }
  return w;
}
export function applyChanges(base: Stage, changes: Change[], cast: Cast = {}) {
  let { props, actors } = structuredClone(base);
  for (const c of directions(changes)) {
    let id = trim(c.id, c.op === "actor" ? "you" : trim(c.noun));
    if (c.op === "actor") id = playerId(id);
    const matching = props.find(
      (p) =>
        p.id.toLowerCase() === id.toLowerCase() ||
        p.noun.toLowerCase() === id.toLowerCase(),
    );
    if (matching) id = matching.id;
    else if (id && ["transform", "remove"].includes(c.op)) {
      // A streamed noun may be more specific than its light landmark label.
      const hint = matchNoun(id);
      const candidates = props.filter(
        (p) => matchNoun(p.noun, p.category, p.catalog).model === hint.model,
      );
      if (!hint.label && candidates.length === 1) id = candidates[0].id;
    }
    if (c.op === "relocate") {
      props = [];
      for (const actor of actors) {
        actor.holding = "";
        actor.position = undefined;
      }
    }
    if (c.op === "remove") {
      props = props.filter((p) => p.id !== id);
      if (id !== "you") actors = actors.filter((a) => a.id !== id);
    }
    if (c.op === "actor" && id) {
      const a = actors.find((a) => a.id === id);
      const patch = {
        action: c.action || "wait",
        target: c.target,
        mood: c.mood,
        holding: "",
      };
      if (a) Object.assign(a, patch);
      else actors.push({ ...patch, id, appearance: look(id) });
    }
    if (
      c.op === "transform" ||
      c.op === "add" ||
      (c.op === "relocate" && c.noun)
    ) {
      const p = props.find(
        (p) => p.id === id || p.noun.toLowerCase() === id.toLowerCase(),
      );
      if (p) {
        Object.assign(
          p,
          Object.fromEntries(
            Object.entries(c).filter(([k, v]) => k !== "id" && v !== undefined),
          ),
        );
        for (const a of actors) if (a.holding === p.id) a.holding = "";
      } else if (id) props.push({ ...c, id, noun: c.noun || id });
    }
  }
  return cleanStage(
    shift(base.backdrop, changes),
    { ...base, actors, props },
    remember(cast, base),
    changes.some((c) => c.op === "relocate") ? "" : undefined,
  );
}

export type Placement = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw: number;
  flat?: boolean;
  seatFor?: string;
};
// The figure's right palm, in the same 1.94 m coordinates as the rig.
export const grip = { x: 0.32, y: 1.04, z: 0.55 };
export const seatedDrop = 0.24;
export function layout(stage: Stage) {
  const map = new Map<string, Placement>();
  const { biome, weather } = stage.backdrop;
  const ground =
    biome === "coast"
      ? 0.09
      : biome === "interior"
        ? 0.0145
        : ["rain", "storm"].includes(weather)
          ? 0.004
          : -0.01;
  const cast = stage.actors;
  const slots = [
    [0],
    [-0.88, 0.88],
    [0, -1.75, 1.75],
    [-0.88, 0.88, -2.63, 2.63],
    [0, -1.75, 1.75, -3.5, 3.5],
  ][cast.length - 1];
  // Resolve the cast as a unit. If an AI plan cannot fit all the figures,
  // use the known collision-free formation instead of stacking the last actor.
  const planned = cast.map(
    (a, i) =>
      a.position ?? { x: slots[i], z: 1.05 - Math.abs(slots[i]) * 0.16 },
  );
  const fits = planned.every((a, i) =>
    planned
      .slice(0, i)
      .every((b) => Math.abs(a.x - b.x) >= 1.64 || Math.abs(a.z - b.z) >= 1.8),
  );
  const positions = fits
    ? planned
    : slots.map((x) => ({ x, z: 1.05 - Math.abs(x) * 0.16 }));
  cast.forEach((actor, i) => {
    const { x, z } = positions[i];
    const target = cast.findIndex((a) => a.id === actor.target);
    const face = positions[target >= 0 ? target : i ? 0 : 1];
    const yaw =
      face && face !== positions[i]
        ? Math.max(
            -1.1,
            Math.min(1.1, Math.atan2(face.x - x, face.z - z) * 0.6),
          )
        : 0.21;
    map.set(actor.id, {
      x,
      z,
      y: ground,
      w: 1.62,
      d: 1.76,
      h: actor.appearance.age === "young" ? 1.53 : 1.85,
      yaw:
        (actor.action === "walk_away" ? Math.PI : 0) +
        (actor.holding && target < 0 ? 0.18 : yaw),
    });
  });
  const kind = (p: Prop) => matchNoun(p.noun, p.category, p.catalog).model;
  const size = (p: Prop) => {
    const model = kind(p);
    if (model === "unknown") {
      const parts = stage.prefabs.find((f) => f.id === p.id)?.parts;
      if (parts?.length) {
        const extent = [0, 1, 2].map(
          (i) =>
            Math.max(...parts.map((q) => q.position[i] + q.size[i] / 2)) -
            Math.min(...parts.map((q) => q.position[i] - q.size[i] / 2)),
        );
        return extent.map((v) => v / Math.max(...extent));
      }
    }
    return model === "unknown"
      ? [0.66, 0.66, 0.66]
      : (catalogue[model].slice(0, 3) as number[]);
  };
  const pending = new Set(stage.props);
  // Keep working surfaces in reach. The local +Z axis is the front of a figure.
  const stations = new Map<string, Placement>();
  for (const actor of cast) {
    if (actor.action !== "sit" && actor.action !== "work") continue;
    const target = stage.props.find(
      (p) => p.id === actor.target && kind(p) !== "chair",
    );
    const desk = stage.props.find(
      (p) =>
        ["table", "workbench", "piano"].includes(kind(p)) &&
        !stations.has(p.id) &&
        (target
          ? target === p || target.anchor === p.id
          : p.anchor === actor.id),
    );
    if (!desk || (actor.holding && actor.action !== "sit")) continue;
    const person = map.get(actor.id)!;
    person.d = 0.62;
    person.yaw = kind(desk) === "piano" ? Math.PI : person.x > 0 ? 0.55 : -0.55;
    stations.set(desk.id, person);
  }

  for (const actor of cast) {
    if (actor.action !== "sit") continue;
    const chair = stage.props.find(
      (p) =>
        pending.has(p) &&
        kind(p) === "chair" &&
        (p.anchor === actor.id || p.id === actor.target),
    );
    if (!chair) continue;
    const a = map.get(actor.id)!;
    const rig = a.h / 1.94;
    pending.delete(chair);

    map.set(chair.id, {
      x: a.x - Math.sin(a.yaw) * 0.06 * rig,
      z: a.z - Math.cos(a.yaw) * 0.06 * rig,
      seatFor: actor.id,
      y: ground,
      w: 0.65 * rig,
      h: 0.96 * rig,
      d: 0.62 * rig,
      yaw: a.yaw,
    });
  }
  const slot = (q: Prop) => size(q)[0] * Math.min(q.scale ?? 1, 1.2);
  const span = (items: Prop[]) => items.reduce((sum, q) => sum + slot(q), 0);
  function surfaceOffset(items: Prop[], item: Prop, width: number) {
    const before = span(items.slice(0, items.indexOf(item)));
    return ((before + slot(item) / 2) / span(items) - 0.5) * width;
  }
  function place(p: Prop) {
    if (!pending.delete(p)) return;
    const model = kind(p);
    let [width, height, depth] = size(p);
    const parent = stage.props.find((q) => q.id === p.anchor && q !== p);
    const surface =
      p.relation === "on" &&
      parent &&
      [
        "table",
        "workbench",
        "display_stand",
        "platform",
        "crate",
        "piano",
      ].includes(kind(parent));
    // "Near" is symmetric. Placing its neighbor first can let a backdrop
    // take the space reserved for the focal object in a reciprocal pair.
    if (parent && p.relation !== "near") place(parent);
    const flat = surface && ["book", "letter", "phone"].includes(model);
    if (flat) [height, depth] = [depth, height];
    const a = map.get(p.anchor!) ?? map.get("you")!;
    const held =
      p.relation === "held_by" && cast.some((c) => c.id === p.anchor);
    const station = stations.get(p.anchor!);
    const siblings = surface
      ? stage.props.filter((q) => q.relation === "on" && q.anchor === p.anchor)
      : [];
    // Allocate tabletop space by width so a mug cannot squeeze a laptop
    // down to the same footprint as a sheet of paper.
    const totalWidth = span(siblings);
    const scale = held
      ? (a.h / 1.94) *
        (model === "rake"
          ? 1
          : Math.min(
              1,
              (model === "unknown" ? 0.4 * Math.min(1, p.scale ?? 1) : 0.4) /
                Math.max(width, height, depth),
            ))
      : Math.min(
          p.scale ?? 1,
          1.2,
          surface
            ? Math.min(
                (0.88 * a.d) / depth,
                (0.9 * a.w * Math.min(p.scale ?? 1, 1.2)) / totalWidth,
              )
            : Infinity,
        );
    const w = width * scale,
      h = height * scale,
      d = depth * scale;
    let x = a.x,
      y = ground,
      z = a.z,
      yaw = 0;
    if (held) {
      yaw = a.yaw;
      const rig = a.h / 1.94;
      x += rig * (grip.x * Math.cos(yaw) + grip.z * Math.sin(yaw));
      z += rig * (grip.z * Math.cos(yaw) - grip.x * Math.sin(yaw));
      if (model !== "rake")
        y +=
          rig *
            (grip.y -
              (cast.find((c) => c.id === p.anchor)?.action === "sit"
                ? seatedDrop
                : 0)) -
          h / 2;
    } else if (surface && map.has(parent.id)) {
      y = a.y + a.h;
      x += surfaceOffset(siblings, p, a.w);
      if (
        station &&
        ["monitor", "laptop", "book", "phone", "letter"].includes(model)
      ) {
        yaw = Math.PI;
        z -= (a.d - d) * 0.4;
      }
    } else if (
      p.relation === "under" &&
      parent &&
      map.has(parent.id) &&
      kind(parent) === "table" &&
      h < a.h * 0.8 &&
      w < a.w * 0.68 &&
      d < a.d * 0.85 &&
      ![...map.values()].some(
        (b) =>
          b !== a &&
          Math.abs(x - b.x) < (w + b.w) / 2 &&
          Math.abs(z - b.z) < (d + b.d) / 2 &&
          b.y < y + h,
      )
    ) {
      // Inside the clearance between the four table legs.
      z = a.z;
    } else {
      const side =
        p.relation === "left_of" ? -1 : p.relation === "right_of" ? 1 : 0;
      const boat = model === "boat" && biome === "coast";
      const back = boat ? -4.6 : p.relation === "far_background" ? -3.3 : -0.25;
      if (boat) y = 0;
      const worker = stations.get(p.id);
      if (worker) {
        const operator = cast.find((actor) => map.get(actor.id) === worker);
        const items = stage.props.filter(
          (q) => q.relation === "on" && q.anchor === p.id,
        );
        const active =
          items.find((q) => q.id === operator?.target) ??
          items.find((q) => ["laptop", "monitor"].includes(kind(q)));
        const offset = active ? surfaceOffset(items, active, w) : 0;
        if (model === "piano") {
          x = worker.x;
          z = worker.z - worker.d / 2 - d / 2 - 0.15;
        } else {
          x = worker.x + Math.sign(worker.yaw) * 0.36 - offset;
          z = worker.z + worker.d / 2 + d / 2 + 0.15;
        }
      } else if (side) {
        x = a.x + side * ((a.w + w) / 2 + 0.18);
      } else if (p.relation === "in_front_of") {
        z = a.z + (a.d + d) / 2 + 0.18;
      } else if (p.relation === "behind") {
        z = a.z - (a.d + d) / 2 - 0.18;
      } else {
        z = back - d / 2;
      }
      if (!worker && p.position) {
        if (!side || side * (p.position.x - a.x) >= (a.w + w) / 2)
          x = p.position.x;
        if (p.relation === "behind") z = Math.min(z, p.position.z);
        else if (p.relation === "in_front_of") z = Math.max(z, p.position.z);
        else if (p.relation !== "far_background") z = p.position.z;
      }
      if (boat) z = back - d / 2;
      // A large upright tool shared by two people should sit between them,
      // outside their footprints, instead of hiding behind the second person.
      if (["telescope", "easel", "pottery_wheel"].includes(model)) {
        const operators = cast
          .filter((c) => c.target === p.id)
          .map((c) => map.get(c.id)!);
        if (operators.length) {
          x = operators.reduce((sum, o) => sum + o.x, 0) / operators.length;
          z = Math.min(...operators.map((o) => o.z - o.d / 2)) - d / 2 - 0.16;
        }
      }
      // Search nearest free spaces across the stage, then behind it.
      const start = x;
      const obscuresFace = () =>
        h > 1.18 &&
        cast.some((actor) => {
          const person = map.get(actor.id)!;
          return (
            z > person.z &&
            Math.abs(x - person.x - 0.19 * (z - person.z)) < w / 2 + 0.32
          );
        });
      const occupied = [...map.values()].filter((b) => !b.seatFor);
      for (
        let i = 0;
        obscuresFace() ||
        occupied.some(
          (b) =>
            Math.abs(x - b.x) < (w + b.w) / 2 + 0.14 &&
            Math.abs(z - b.z) < (d + b.d) / 2 + 0.14,
        );
        i++
      ) {
        const step = i % 16;
        if (step === 15) {
          z +=
            ((worker && model !== "piano") || p.relation === "in_front_of"
              ? 1
              : -1) *
            (d + 0.25);
          x = start;
        } else
          x =
            start +
            (side
              ? side * (step + 1)
              : (step % 2 ? -1 : 1) * (1 + Math.floor(step / 2))) *
              0.38;
      }
    }
    map.set(p.id, { x, y, z, w, h, d, yaw, ...(flat ? { flat: true } : {}) });
  }
  const rank = (p: Prop) =>
    p.relation === "held_by"
      ? 0
      : stations.has(p.id) || kind(p) === "rows"
        ? 1
        : p.id === stage.focal
          ? 2
          : 3;
  [...stage.props].sort((a, b) => rank(a) - rank(b)).forEach(place);
  for (const actor of cast) {
    if (
      !actor.target ||
      (actor.holding && actor.target === actor.holding) ||
      !["point", "walk_toward", "walk_away", "work"].includes(actor.action)
    )
      continue;
    const person = map.get(actor.id)!;
    const target = map.get(actor.target);
    if (
      !target ||
      target === person ||
      target.seatFor ||
      [...stations.values()].includes(person)
    )
      continue;
    person.yaw =
      Math.atan2(target.x - person.x, target.z - person.z) +
      (actor.action === "walk_away" ? Math.PI : 0);
  }
  return map;
}
