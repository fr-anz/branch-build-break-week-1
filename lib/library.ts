import { z } from "zod";
import {
  YEARS,
  choiceSchema,
  momentSchema,
  profileSchema,
  chosen,
  finished,
  type Run,
} from "./journey";
import { appearance, cleanStage, stageSchema } from "./stage";
import { cleanWorld, worldSchema } from "./world";

export const MAX_BYTES = 200_000;
const world = worldSchema.transform(cleanWorld);
const choice = choiceSchema.extend({
  world,
  changes: choiceSchema.shape.changes.max(8),
});
const turn = z
  .object({
    stats: z.object({
      cash: z.number(),
      health: z.number(),
      joy: z.number(),
      skill: z.number(),
    }),
    moment: momentSchema.extend({
      world,
      choices: z.array(choice).length(3),
      converges: momentSchema.shape.converges.max(3),
    }),
    pick: z.int().min(0).max(2).optional(),
    custom: choice.optional(),
    stage: stageSchema.extend({
      backdrop: world,
      actors: stageSchema.shape.actors.max(5),
      props: stageSchema.shape.props.max(12),
    }),
  })
  .transform((t) => ({ ...t, stage: cleanStage(t.stage.backdrop, t.stage) }));
const snapshotSchema = z
  .object({
    prompt: z.string().max(600),
    profile: profileSchema.extend({ currency: z.string().regex(/^[A-Z]{3}$/) }),
    cast: z.record(z.string(), appearance),
    turns: z.array(turn).min(1).max(YEARS),
    sources: z
      .array(z.url({ protocol: /^https?$/ }).max(1000))
      .max(3)
      .optional(),
    recalled: z.boolean().optional(),
  })
  .refine((r) =>
    r.turns.every(
      (t, i) =>
        !(t.custom && t.pick !== undefined) &&
        (i === r.turns.length - 1 || chosen(t)) &&
        t.moment.converges.every(
          (c) =>
            Number.isInteger(c.year) &&
            c.year >= 1 &&
            c.year <= i &&
            [0, 1, 2].includes(c.choice),
        ),
    ),
  );
export function decode(snapshot: string, share = false): Run {
  if (
    snapshot.length > MAX_BYTES ||
    new TextEncoder().encode(snapshot).length > MAX_BYTES
  )
    throw Error("Too large");
  // Older saves stored a persistent object alongside the ordinary scene props.
  const run = snapshotSchema.parse(JSON.parse(snapshot, (key, value) => {
    if (key === "stage" && typeof value?.token === "string" && Array.isArray(value.props))
      value.props = value.props.filter((p: {id?: string}) => p?.id !== value.token);
    return value;
  }));
  if (share && !finished(run)) throw Error("Incomplete");
  return run;
}
export function serialize(snapshot: string, share = false) {
  const run = decode(snapshot, share);
  const result = JSON.stringify(
    share ? { ...run, prompt: "", recalled: undefined } : run,
  );
  if (new TextEncoder().encode(result).length > MAX_BYTES)
    throw Error("Too large");
  return result;
}
