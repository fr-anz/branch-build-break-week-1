import { worldSchema, cleanWorld, type World } from "../lib/world";
import {
  identifyPlayer,
  player,
  cleanStage,
  lightStage,
  stageSchema,
  type Stage,
  type Cast,
  type Prop,
} from "../lib/stage";
import { profileSchema, type Profile } from "../lib/journey";
export type Reading = {
  title?: string;
  story?: string;
  world?: World;
  token?: string;
  profile?: Profile;
};
export type Scene = { reading: Reading; stage?: Stage; complete?: boolean };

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
      if (event.error) throw event.error;
      if (event.result) return event.result;
      if (event.partial) partial(event.partial);
    }
  }
  throw 502;
}

// A generation owns its preview and stage stream. A late chunk can only affect
// its own year, and a decision snapshots the stage that was actually visible.
export function director(
  year: number,
  cast: Cast,
  profile: Profile | undefined,
  carried: Prop | undefined,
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
    if (!parsed.success || !person.success || !reading.token) return;
    started = true;
    const w = cleanWorld(parsed.data);
    const registry = { you: player(person.data), ...cast };
    const token = carried ?? {
      id: "token",
      noun: reading.token,
      relation: "held_by",
      anchor: "you",
      scale: 1,
    };
    const fallback = lightStage(
      {
        ...w,
        characters: w.characters.filter(
          (c) => c.name.toLowerCase() !== person.data.name.toLowerCase(),
        ),
      },
      registry,
      token,
    );
    update({ reading, stage: fallback });
    const brief = JSON.stringify({
      year,
      story: reading.story,
      setting: w.setting,
      landmarks: w.landmarks,
      people: w.characters,
      known: Object.keys(registry),
      profile: person.data,
      token,
    }).slice(0, 5000);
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
        token,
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
