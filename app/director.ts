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
import { START_YEAR, profileSchema, type Profile } from "../lib/journey";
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

// A landmark can carry a stale date from an earlier turn. Do not invent
// a replacement date or rewrite historical events in the narrative.
export function sceneWorld(
  world: World,
  year: number,
  story: string,
  premise: string,
) {
  const calendarYear = START_YEAR + year - 1;
  return {
    ...world,
    landmarks: world.landmarks.map((l) => {
      const match = /^([12]\d{3})\s+(.+)$/.exec(l.label);
      if (
        !match ||
        Number(match[1]) >= calendarYear ||
        !/\b(schedule|calendar|timetable|roster)\b/i.test(match[2]) ||
        story.includes(match[1]) ||
        premise.includes(match[1]) ||
        /\b(archived?|historical|past|old|previous)\b/i.test(
          l.label + " " + story,
        )
      )
        return l;
      return { ...l, label: match[2] };
    }),
  };
}

export function stageBrief(
  year: number,
  story: string,
  world: World,
  cast: Cast,
  profile: Profile,
  premise = "",
) {
  // Keep the JSON valid even when a long-running story has a large cast.
  const calendarYear = START_YEAR + year - 1;
  const brief = {
    calendarYear,
    year,
    story,
    setting: world.setting,
    landmarks: sceneWorld(world, year, story, premise).landmarks,
    people: world.characters,
    known: Object.keys(cast).slice(-20),
    profile,
    premise,
  };
  let json = JSON.stringify(brief);
  if (json.length > 5000)
    json = JSON.stringify({
      ...brief,
      known: [],
      people: world.characters.map((c) => c.name),
    });
  if (json.length <= 5000) return json;
  const compact = {
    year,
    calendarYear,
    story,
    setting: world.setting,
    premise,
  };
  // Escaped control characters can expand to six bytes in JSON.
  return JSON.stringify(compact, (_, v) =>
    typeof v === "string" ? v.replace(/\p{Cc}/gu, " ") : v,
  );
}

// A generation owns its preview and stage stream. A late chunk can only affect
// its own year, and a decision snapshots the stage that was actually visible.
export function director(
  year: number,
  cast: Cast,
  profile: Profile | undefined,
  signal: AbortSignal,
  update: (scene: Scene) => void,
  premise = "",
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
    const w = sceneWorld(cleanWorld(parsed.data), year, reading.story, premise);
    const registry = { you: player(person.data), ...cast };
    const opening = year === 1 ? premise : "";
    const fallback = lightStage(
      {
        ...w,
        characters: w.characters.filter(
          (c) => c.name.toLowerCase() !== person.data.name.toLowerCase(),
        ),
      },
      registry,
      reading.story,
      opening,
    );
    update({ reading, stage: fallback });
    const brief = stageBrief(
      year,
      reading.story,
      w,
      registry,
      person.data,
      premise,
    );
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
        opening,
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
