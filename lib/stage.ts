import { z } from "zod";
import { catalogue, matchNoun } from "./catalog";
import {
  biomes,
  characterMoods,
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
});
const actor = z.object({
  id: s,
  action: s,
  target: s.optional(),
  holding: s.optional(),
  mood: s.optional(),
  appearance: appearance.partial().optional(),
});
const prop = z.object({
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
  token: s,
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
  };
}
export function player(p: { name: string; age: number; focus: string }) {
  return look(p.name + p.focus, {
    age: p.age < 16 ? "young" : p.age >= 60 ? "senior" : "adult",
    build: /sport|basket|athlet/i.test(p.focus) ? "athletic" : "average",
    outfit: "#218f9c",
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
export function identifyPlayer(input: Partial<Draft>, name: string) {
  const id = (value?: string) =>
    value &&
    [name.toLowerCase(), "you", "player"].includes(value.trim().toLowerCase())
      ? "you"
      : value;
  return {
    ...input,
    focal: id(input.focal),
    actors: input.actors?.map((a) => ({
      ...a,
      id: id(a.id)!,
      target: id(a.target),
    })),
    props: input.props?.map((p) => ({ ...p, anchor: id(p.anchor) })),
  };
}
export function cleanStage(
  world: World,
  input: Partial<Draft>,
  cast: Cast = {},
  carried?: Prop,
) {
  if (carried) carried = cleanProp(carried);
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
      target: trim(a.target),
      holding: trim(a.holding),
      mood: pick(characterMoods, a.mood, "neutral"),
      appearance: key ? cast[key] : look(id, a.appearance),
    });
  }
  let token = carried?.id || trim(input.token, "keepsake");
  if (ids.has(token)) token = "keepsake";
  while (ids.has(token)) token += "_";
  if (carried) carried.id = token;
  const props: Prop[] = [];
  for (const raw of input.props ?? []) {
    const p = cleanProp(raw);
    if (carried && p.noun.toLowerCase() === carried.noun.toLowerCase())
      p.id = token;
    if (p.id !== token && isPlace(p.noun, p.category)) continue;
    if (ids.has(p.id) || props.length >= 11) continue;
    ids.add(p.id);
    const holder = actors.find((a) => a.holding === p.id);
    if (holder) Object.assign(p, { anchor: holder.id, relation: "held_by" });
    props.push(p);
  }
  const existing = props.find((p) => p.id === token);
  if (existing && carried)
    Object.assign(existing, {
      noun: carried.noun,
      catalog: carried.catalog ?? existing.catalog,
      category: carried.category || existing.category,
      color: existing.color ?? carried.color,
      state: existing.state || carried.state,
    });
  if (!existing)
    props.push(
      carried ??
        cleanProp({
          id: token,
          noun: "Notebook",
          relation: "held_by",
          anchor: "you",
        }),
    );
  for (const p of props) {
    // A carried keepsake cannot balance on a person or a missing surface.
    if (
      p.id === token &&
      (!["held_by", "on", "inside"].includes(p.relation!) ||
        (!props.some((q) => q.id === p.anchor && q.id !== p.id) &&
          p.relation !== "held_by"))
    ) {
      p.relation = "held_by";
    }
    if (p.relation === "held_by") {
      const actor = actors.find((a) => a.id === p.anchor) ?? actors[0];
      p.anchor = actor.id;
      actor.holding = p.id;
    }
  }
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
    token,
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
export function lightStage(w: World, cast: Cast, token?: Prop) {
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
      token: token?.id,
    },
    cast,
    token,
  );
}
export function shift(w: World, changes: Change[]) {
  for (const c of directions(changes)) {
    if (c.op === "relocate")
      w = {
        ...w,
        setting: trim(c.setting, w.setting),
        biome: pick(
          biomes,
          c.biome,
          destinationBiome(c.setting ?? "", w.biome),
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
    if (id === "token") id = base.token;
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
      props = props.filter((p) => p.id === base.token);
      for (const actor of actors)
        if (actor.holding !== base.token) actor.holding = "";
    }
    if (c.op === "remove") {
      if (id !== base.token) props = props.filter((p) => p.id !== id);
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
    props.find((p) => p.id === base.token),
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
};
export function layout(stage: Stage) {
  const map = new Map<string, Placement>();
  const ground = stage.backdrop.biome === "coast" ? 0.095 : 0.02;
  stage.actors.forEach((a, i) => {
    const hug = a.action === "hug" || stage.actors[0].action === "hug";
    map.set(a.id, {
      x: [stage.actors.length > 1 ? -0.74 : 0, hug ? -0.13 : 0.8, -2, 2.2, 0][
        i
      ],
      z: [1.3, 1.1, 0.6, 0.35, -0.25][i],
      y: ground,
      w: 0.6,
      h: a.appearance.age === "young" ? 1.53 : 1.85,
      d: 0.55,
      yaw: 0,
    });
  });
  // Move before placing dependent props so carried items travel with their owner.
  for (const actor of stage.actors) {
    if (!actor.action.startsWith("walk")) continue;
    const b = map.get(actor.id)!,
      target = map.get(actor.target || "") ?? map.get("you")!;
    const dir = actor.action === "walk_away" ? -1 : 1;
    const distance = Math.hypot(target.x - b.x, target.z - b.z);
    if (distance > 0.01) {
      const travel = dir < 0 ? -1.2 : Math.min(1, Math.max(0, distance - 0.8));
      b.x += ((target.x - b.x) * travel) / distance;
      b.z += ((target.z - b.z) * travel) / distance;
    } else b.z += dir * 0.75;
  }
  const pending = new Set(stage.props);
  function place(p: Prop) {
    if (!pending.delete(p)) return;
    const parent = stage.props.find((q) => q.id === p.anchor);
    if (parent) place(parent);
    const a = map.get(p.anchor!) ?? map.get("you")!;
    const { model } = matchNoun(p.noun, p.category, p.catalog);
    const [width, height, depth] = catalogue[model];
    const held = p.relation === "held_by";
    const supported = parent && map.has(parent.id);
    const relation =
      !supported && ["on", "inside", "under"].includes(p.relation ?? "")
        ? "near"
        : p.relation;
    const scale = Math.min(
      p.scale ?? 1,
      (held ? 0.64 : 6) / Math.max(width, height, depth),
      relation === "on"
        ? Math.min(
            a.d / depth,
            a.w /
              width /
              stage.props.filter(
                (q) => q.relation === "on" && q.anchor === p.anchor,
              ).length,
          ) * 0.9
        : Infinity,
    );
    const w = width * scale,
      h = height * scale,
      d =
        depth *
        scale *
        (model === "book" && /full|thick|worn|filled/i.test(p.state ?? "")
          ? 1.8
          : 1);
    let { x, y, z } = a;
    const dx = (w + a.w) / 2 + 0.26,
      dz = (d + a.d) / 2 + 0.32;
    y = ground;
    switch (relation) {
      case "on":
        y = a.y + a.h;
        const siblings = stage.props.filter(
          (q) => q.relation === "on" && q.anchor === p.anchor,
        );
        if (siblings.length > 1)
          x += ((siblings.indexOf(p) + 0.5) / siblings.length - 0.5) * a.w;
        break;
      case "inside":
        y = a.y + 0.15 * a.h;
        break;
      case "under":
        y = Math.max(ground, a.y - h);
        break;
      case "held_by":
        y = a.y + a.h * 0.54 - h / 2;
        z += 0.31;
        x += a.x < 0 ? 0.39 : -0.39;
        break;
      case "far_background":
        z -= dz + 4;
        break;
      case "behind":
        z -= dz + 0.5;
        x += 0.45;
        break;
      case "in_front_of":
        z += dz;
        break;
      case "left_of":
        x -= dx;
        break;
      case "right_of":
        x += dx;
        break;
      default:
        x += a.x < 0 ? -dx : dx;
        z -= 0.4;
    }
    if (!held && h > 1.65 && relation !== "on" && z > 0) z = -d / 2 - 0.9;
    if (model === "boat" && stage.backdrop.biome === "coast" && !held) {
      z = Math.min(z, -4.6 - d / 2);
      y = 0;
    }
    if (!["held_by", "on", "inside", "under"].includes(relation!)) {
      if (h > 1.3 && z > 1.6) x += Math.sign(x || 1) * (w / 2 + 1);
      const start = x;
      for (let i = 0; i < 120; i++) {
        if (
          ![...map.values()].some(
            (b) =>
              Math.abs(x - b.x) < (w + b.w) / 2 + 0.19 &&
              Math.abs(z - b.z) < (d + b.d) / 2 + 0.19,
          )
        )
          break;
        x = start + (i % 2 ? -1 : 1) * (1 + Math.floor((i % 16) / 2)) * 0.45;
        if (i % 16 === 15) {
          z -= d + 0.5;
          x = start;
        }
      }
    }
    map.set(p.id, {
      x,
      y,
      z,
      w,
      h,
      d,
      yaw: held ? -0.22 : width > 3 ? -0.07 : 0.06,
    });
  }
  [...stage.props]
    .sort((a, b) => Number(b.id === stage.focal) - Number(a.id === stage.focal))
    .forEach(place);
  for (const a of stage.actors) {
    const b = map.get(a.id)!,
      t =
        map.get(a.target || "") ??
        map.get(a.id === "you" ? stage.actors[1]?.id : "you");
    if (t && b !== t)
      b.yaw = clamp(Math.atan2(t.x - b.x, t.z - b.z), -1.28, 1.28);
    if (a.action === "walk_away") b.yaw += Math.PI;
  }
  return map;
}
