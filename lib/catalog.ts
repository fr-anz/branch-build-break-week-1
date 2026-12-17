// Dimensions in metres. The renderer fits each local model to this envelope.
export const catalogue = {
  sewing_machine: [.59,.4,.31,"sewing machine|serger|overlocker"],
  pottery_wheel: [.72,.84,.72,"pottery wheel|potter.s wheel|ceramic wheel"],
  piano: [1.61,1.22,.66,"(?:upright |digital |electric |acoustic |grand )?piano|piano upright|musical keyboard|digital keyboard|synthesizer"],
  telescope: [1.1,1.65,.94,"telescope|refractor|spotting scope"],
  easel: [.92,1.7,.72,"easel|painting canvas|canvas on a stand"],
  produce: [.75,.29,.45,"fresh produce|produce basket|vegetables?|tomatoes|fruit basket"],
  rows: [3.5, .52, 2.3, "crop rows?|tilled (?:soil|earth|rows?)|seedbeds?|vegetable beds?|crops?|furrows?|rows of (?:crops|seedlings)"],
  seeds: [.47,.6,.42,"(?:seed|grain|fertilizer) (?:sack|bag)|sack of seeds|seeds"],
  rake: [.48,1.43,.14,"rake|hoe"],
  irrigation: [2.4,.25,.24,"irrigation(?: pipe| system)?|water pipe"],
  whiteboard: [2.2,1.82,.58,"whiteboard|blackboard|chalkboard"],
  hospital_bed: [2.12,1.12,1,"hospital bed|patient bed|medical bed"],
  music_stand: [.65,1.34,.46,"music stand|score stand|sheet stand"],
  mic_stand: [.48,1.58,.48,"microphone stand|mic stand"],
  workbench: [2,.94,.88,"workbench|work bench"],
  classroom: [1.95,.95,1.24,"classroom seats|school desks|student desks"],
  platform: [3.6,.34,1.7,"stage|podium|platform"],
  car_suv: [4.4, 1.8, 1.95, "suv|4x4|jeep|land cruiser|crossover"],
  truck: [5, 2.4, 2, "truck|lorry|pickup|van|bus|ambulance"],
  car: [4, 1.45, 1.8, "sedan|taxi|car|vehicle"],
  bike: [1.75, 1.12, 0.43, "bike|bicycle|motorcycle|scooter"],
  jet: [6, 1.9, 5, "jet|plane|aircraft|airplane"],
  rocket: [1.8, 5, 1.8, "rocket|shuttle"],
  boat: [
    4.5,
    2,
    1.9,
    "boat|skiff|outrigger|dinghy|ship|yacht|canoe|ferry|trawler|vessel|banca|motorboat|speedboat|sailboat",
  ],
  coral: [1, 0.85, 0.75, "reef|coral"],
  palm: [2, 4, 2, "palm|coconut"],
  tree: [2.3, 3.6, 2.3, "tree|forest|pine|cedar"],
  plant: [
    0.6,
    0.8,
    0.6,
    "plant|cactus|succulent|flower|herb|vine|seedling|sapling|crop",
  ],
  rock: [1.3, 0.9, 1, "rock|boulder|stone|ore"],
  dog: [1, 0.78, 0.45, "dog|puppy|hound|cat|animal"],
  fish: [0.7, 0.35, 0.25, "fish|shark|tuna"],
  display_stand: [1.25,.94,.6,"(?:display|screen|monitor|schedule|television|tv) stand"],
  stall: [2.6, 2.5, 1.45, "stall|market|kiosk|cart|street food|(?:fruit|food|vendor|produce|lemonade|newspaper|farm|flower|hot dog) stand"],
  shop: [4, 3.4, 3, "shop|cafe|restaurant|bakery|store|bar"],
  hospital: [5, 4, 3, "hospital|clinic|infirmary"],
  tower: [4, 7, 3, "tower|office|skyscraper|apartment|hotel"],
  house: [
    4,
    3.8,
    3,
    "shack|house|home|school|building|warehouse|factory|studio|lab|hut",
  ],
  tent: [3, 2, 2.5, "tent|camp"],
  table: [1.8, 0.85, 0.95, "table|desk|countertop|counter|workbench"],
  chair: [0.65, 1, 0.65, "chair|seat|stool"],
  bench: [1.8, 1, 0.64, "bench|sofa|couch"],
  bed: [2, 0.85, 1, "bed|cot|stretcher"],
  laptop: [0.68, 0.47, 0.45, "laptop|macbook|notebook computer"],
  monitor: [1.2, 0.94, 0.28, "computer|monitor|screen|tv|television|terminal"],
  phone: [0.18, 0.32, 0.05, "phone|cellphone|iphone|smartphone|tablet"],
  camera: [0.38, 0.27, 0.28, "camera|projector"],
  microscope: [0.48, 0.68, 0.36, "microscope|scanner"],
  flask: [0.26, 0.46, 0.26, "flask|beaker|vial|sample|tube|bottle|syringe"],
  stethoscope: [0.34, 0.57, 0.085, "stethoscope"],
  engine: [0.83, 0.76, 0.6, "outboard|engine|motor|generator|compressor"],
  kit: [0.57, 0.42, 0.26, "medical|first aid|medkit|medicine"],
  book: [
    0.37,
    0.46,
    0.1,
    "book|notebook|ledger|journal|diary|portfolio|folder|passport|sketchbook|logbook",
  ],
  letter: [
    0.44,
    0.32,
    0.04,
    "sheet music|music score|lesson schedule|class roster|envelope|letter|receipt|flyer|newspaper|paper|contract|deed|certificate|document|invoice|report|proposal|bill|permit|ticket|blueprint|photo|map|plan|check|cheque",
  ],
  case: [
    0.63,
    0.52,
    0.32,
    "suitcase|briefcase|bag|satchel|duffel|backpack|toolbox|case",
  ],
  compass: [0.32, 0.36, 0.11, "compass|timepiece|pocket watch|stopwatch"],
  key: [0.16, 0.32, 0.05, "key|keys"],
  medal: [0.28, 0.4, 0.08, "medal|pendant|coin|locket|charm|watch|keyring"],
  trophy: [0.36, 0.58, 0.34, "trophy|award|championship cup"],
  ball: [0.38, 0.38, 0.38, "ball|basketball|football|soccer|volleyball"],
  hoop: [1.55, 3.4, 1, "hoop|backboard"],
  hammer: [0.38, 0.6, 0.16, "hammer|tool|wrench|pickaxe"],
  pick: [0.16, 0.19, 0.03, "plectrum|guitar pick"],
  microphone: [0.17, 0.52, 0.17, "microphone|mic"],
  amp: [0.85, 0.78, 0.4, "amplifier|amp|speaker"],
  mug: [0.23, 0.23, 0.19, "mug|coffee|tea|cup"],
  guitar: [0.5, 1.35, 0.18, "guitar|bass|violin"],
  sign: [1.8, 1.7, 0.18, "sign|board|poster|banner|billboard|plaque"],
  lamp: [0.55, 1.75, 0.55, "lamp|floor light"],
  shelf: [1.6, 2, 0.5, "shelf|bookshelf|bookcase"],
  crate: [0.92, 0.82, 0.85, "crate|box|container|package|parcel"],
} as const;
export type Model = keyof typeof catalogue;
const categories: Record<string, Model> = {
  vehicle: "car",
  furniture: "table",
  electronics: "monitor",
  screen: "monitor",
  building: "house",
  watercraft: "boat",
  aircraft: "jet",
  animal: "dog",
  nature: "plant",
  food: "stall",
  signage: "sign",
  tool: "hammer",
  sports: "ball",
  medical: "kit",
  lab: "flask",
  document: "letter",
};
const patterns = Object.entries(catalogue).map(
  ([id, d]) =>
    [id as Model, new RegExp("\\b(?:" + d[3] + ")s?\\b", "i")] as const,
);
export function matchNoun(noun: string, category = "", catalog = ""): {model: Model | "unknown"; label: boolean} {
  // cleanStage marks verified custom recipes so every consumer, including
  // collision layout and replay, uses the same geometry.
  if (catalog === "@prefab") return {model:"unknown",label:false};
  // In a compound noun the last matching word usually names the object.
  const text = noun.replaceAll("_", " ");
  let exact: Model | undefined,
    end = -1;
  for (const [id, re] of patterns) {
    const hit = re.exec(text);
    if (hit && hit.index + hit[0].length > end) {
      exact = id;
      end = hit.index + hit[0].length;
    }
  }
  if (!exact && Object.hasOwn(catalogue, catalog)) exact = catalog as Model;
  return {
    model:
      exact ??
      (Object.hasOwn(categories, category) ? categories[category] : "unknown"),
    label:
      !exact || ["sign", "shop", "stall", "letter", "monitor"].includes(exact),
  };
}
