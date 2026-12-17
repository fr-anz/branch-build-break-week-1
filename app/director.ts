import { addUsage } from "../lib/tokens";
import { worldSchema, cleanWorld, type World } from "../lib/world";
import {
  identifyPlayer,
  player,
  cleanStage,
  lightStage,
  stageSchema,
  type Stage,
  type Cast,
} from "../lib/stage";
import { profileSchema, type Profile } from "../lib/journey";
export type Reading = {
  title?: string;
  story?: string;
  world?: World;
  profile?: Profile;
};
export type Scene = { reading: Reading; stage?: Stage; complete?: boolean };

// One controller spans all story and scene requests for a play session.
const totals = new WeakMap<AbortSignal, ReturnType<typeof addUsage>>();

export async function stream<T>(
  payload: object,
  signal: AbortSignal,
  partial: (data: unknown) => void,
): Promise<T> {
  const response = await fetch("/api/journey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
  });
  if (!response.ok || !response.body) throw response.status;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      const event = JSON.parse(line);
      if (event.usage) {
        const session = addUsage(totals.get(signal), event.usage);
        totals.set(signal, session);
        console.info("Branch tokens", event.usage, { session });
      }
      if (event.support) throw "support";
      if (event.error) throw event.error;
      if (event.result) return event.result;
      if (event.partial) partial(event.partial);
    }
  }
  throw 502;
}

export function stageBrief(
  year: number,
  story: string,
  world: World,
  cast: Cast,
  profile: Profile,
) {
  return JSON.stringify({
    year,
    story,
    setting: world.setting,
    landmarks: world.landmarks,
    people: world.characters,
    known: Object.keys(cast),
    profile,
  }).slice(0, 5000);
}

// A generation owns its preview and stage stream. A late chunk can only affect
// its own year, and a decision snapshots the stage that was actually visible.
export function director(
  year: number,
  cast: Cast,
  profile: Profile | undefined,
  signal: AbortSignal,
  update: (scene: Scene) => void,
) {
  let started = false;
  return (data: unknown) => {
    const reading = data as Reading;
    if (started || !reading.story) return;
    update({ reading });
    const parsed = worldSchema.safeParse(reading.world);
    const person = profileSchema.safeParse(profile ?? reading.profile);
    if (!parsed.success || !person.success) return;
    started = true;
    const w = cleanWorld(parsed.data);
    const registry = { you: player(person.data), ...cast };
    const fallback = lightStage(
      {
        ...w,
        characters: w.characters.filter(
          (c) => c.name.toLowerCase() !== person.data.name.toLowerCase(),
        ),
      },
      registry,
      reading.story,
    );
    update({ reading, stage: fallback });
    const brief = stageBrief(year, reading.story, w, registry, person.data);
    const show = (draft: unknown, complete = false) => {
      const result = stageSchema.partial().safeParse(draft);
      if (!result.success || !result.data.actors?.length) return;
      const stage = cleanStage(
        w,
        identifyPlayer(
          {
            ...result.data,
            props: result.data.props?.length
              ? result.data.props
              : fallback.props,
          },
          person.data.name,
        ),
        registry,
        reading.story,
      );
      update({ reading, stage, complete });
    };
    void stream({ kind: "stage", brief }, signal, show)
      .then((result) => show(result, true))
      .catch(() => {
        if (!signal.aborted) update({ reading, stage: fallback });
      });
  };
}
