import { z } from "zod";

// Shared contract between the story engine (Gemini) and the 3D realm renderer.
// Gemini fills these descriptors; the realm interprets them procedurally.

export const biomes = ["city", "suburb", "village", "coast", "desert", "forest", "mountain", "arctic", "jungle", "space", "underwater", "interior"] as const;
export const architectures = ["modern", "traditional", "industrial", "futuristic", "ruined", "natural", "makeshift", "grand"] as const;
export const times = ["dawn", "day", "dusk", "night"] as const;
export const weathers = ["clear", "cloudy", "rain", "storm", "snow", "fog", "dust", "aurora"] as const;
export const moods = ["hopeful", "tense", "calm", "joyful", "somber", "chaotic", "triumphant", "eerie"] as const;
export const shots = ["wide", "street", "close", "aerial"] as const;
export const landmarkKinds = ["tower", "house", "apartment", "shop", "office", "school", "hospital", "stadium", "stage", "studio", "factory", "farm", "tree", "monument", "vehicle", "boat", "aircraft", "rocket", "bridge", "tent", "lab", "market", "temple", "ruin", "screen", "crowd", "fire", "water"] as const;
export const characterMoods = ["happy", "sad", "angry", "neutral", "excited", "worried"] as const;

const hex = /^#[0-9a-f]{6}$/i;

export const worldSchema = z.object({
  setting: z.string().describe("Max 80 characters. Where the decision happens, consistent with the player's location"),
  biome: z.enum(biomes).catch("city"),
  architecture: z.enum(architectures).catch("modern"),
  time: z.enum(times).catch("day"),
  weather: z.enum(weathers).catch("clear"),
  mood: z.enum(moods).catch("calm"),
  palette: z.array(z.string()).describe("Exactly 3 hex colors like #1a2b3c: dominant, secondary, accent"),
  prosperity: z.number().describe("Integer 0-100. 0 = decayed/broke/desolate, 100 = thriving/rich/abundant"),
  density: z.number().describe("Integer 0-100. 0 = empty and sparse, 100 = packed with buildings and people"),
  shot: z.enum(shots).catch("street").describe("Camera framing that best fits this beat"),
  landmarks: z.array(z.object({
    kind: z.enum(landmarkKinds).catch("monument"),
    label: z.string().describe("Max 32 characters"),
    scale: z.number().describe("Between 0.3 and 3. 1 = normal size"),
  })).min(1).describe("1 to 6 items. Most important objects first. The first one is the focal point."),
  characters: z.array(z.object({
    name: z.string().describe("Max 28 characters"),
    role: z.string().describe("Max 40 characters"),
    mood: z.enum(characterMoods).catch("neutral"),
  })).describe("0 to 4 people physically present in this place. The player is NOT included."),
});
export type World = z.infer<typeof worldSchema>;

const cut = (s: string, n: number) => s.trim().slice(0, n);
const indoor = /\b(cafe|coffee ?shop|office|apartment|flat|bedroom|living room|kitchen|classroom|lecture hall|library|laborator(?:y|ies)|lab|clinic|ward|studio|restaurant|izakaya|ramen (?:shop|bar)|noodle shop|tea ?house|canteen|cafeteria|bistro|lounge|lobby|salon|diner|bar|pub|garage|warehouse|workshop|dorm(?:itory)?|hotel room|room|observatory|auditorium|conservatory|rehearsal hall|gallery|greenhouse|meeting room|conference room|boardroom|cubicle|break ?room|gym|basement|attic)\b/i;
const outdoor = /\b(street|road|plaza|square|park|farm|field|market|pier|harbou?r|beach|rooftop|garden|courtyard|terrace|patio|yard|outside|outdoor|exterior)\b/i;
/** The story model often labels a café or office "city"; stage those indoors. */
export function indoorBiome(setting: string, biome: World["biome"]): World["biome"] {
  return biome !== "interior" && indoor.test(setting.normalize("NFD").replace(/\p{M}/gu, "")) && !outdoor.test(setting) ? "interior" : biome;
}
export function cleanWorld(world: World): World {
  const palette = ["#2b3a55", "#c8b6a6", "#f2a65a"].map((d, i) => {
    const c = world.palette[i]?.trim() ?? "";
    return hex.test(c) ? c.toLowerCase() : d;
  });
  const range = (n: number, lo: number, hi: number, d: number) => Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d;
  return {
    ...world,
    setting: cut(world.setting, 80) || "Somewhere",
    biome: indoorBiome(world.setting, world.biome),
    palette,
    prosperity: Math.round(range(world.prosperity, 0, 100, 50)),
    density: Math.round(range(world.density, 0, 100, 50)),
    landmarks: world.landmarks.slice(0, 6).map(l => ({ ...l, label: cut(l.label, 32), scale: range(l.scale, .3, 3, 1) })),
    characters: world.characters.slice(0, 4).map(c => ({ ...c, name: cut(c.name, 28), role: cut(c.role, 40) })),
  };
}

/** Normalized 0-100 player condition the realm may use for ambience. */
export type Vitals = { health: number; joy: number; skill: number; wealth: number };

/**
 * forming  - no scene yet; the world is being imagined (show a void/forming state)
 * idle     - the player is reading the event and deciding
 * flash    - a brief ghostly replay of an outcome the player did NOT choose
 * outcome  - the real consequence of the player's choice
 * ending   - the 7 years are over; pull back, the UI shows a timeline tree on top
 */
export type RealmPhase = "forming" | "idle" | "flash" | "outcome" | "ending";

export type RealmProps = {
  fullViewport?: boolean;
  stage?: import("./stage").Stage;
  base?: import("./stage").Stage;
  world: World | null;
  phase: RealmPhase;
  vitals: Vitals;
  /** 1-7; the current year of the run. */
  year: number;
  /** Changes whenever a new beat begins, even if world is structurally similar. */
  beat: string;
};
