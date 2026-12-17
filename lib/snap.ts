import "server-only";
import { biomes } from "./world";

// SubQ Snap judges two things the story model gets wrong: whether an outcome
// moves the player somewhere new, and whether an untaken path would have led
// to the same moment. Snap returns calibrated probabilities; code decides.
type Change = { op: string; setting?: string; biome?: string; noun?: string };
type Outcome = { outcome: string; changes: Change[] };
type Alternative = { year: number; choice: number; outcome: string };
type Answers = Record<string, { noul?: number; choice?: string }>;

export const MOVE = 0.7;
export const STAY = 0.3;
export const MERGE = 0.75;

const destination =
  /\b(?:move(?:s|d)?|relocate(?:s|d)?|settle(?:s|d)?|return(?:s|ed)?|arrive(?:s|d)?|flee|travel|retreat|migrate|head(?:s|ed)?|go(?:es)?|ship(?:s|ped)? out)\s+(?:back )?(?:to|into|in|at|for)\s+(?:a |an |the )?([^.,;!?]{2,60})/i;

export function settingFrom(outcome: string) {
  return outcome.match(destination)?.[1].split(/\s+(?:and|where|with|but|as|to)\s+/i)[0].trim();
}

/** Reconcile a choice's scene changes with Snap's relocation judgment. */
export function reconcile<T extends Outcome>(choice: T, move?: number, biome?: string): T {
  if (typeof move !== "number") return choice;
  const relocation = choice.changes.find((c) => c.op === "relocate");
  const known = biomes.find((b) => b === biome);
  const using = (changes: Change[]) => ({ ...choice, changes }) as T;
  if (move < STAY && relocation) return using(choice.changes.filter((c) => c !== relocation));
  if (move < MOVE) return choice;
  if (relocation)
    return relocation.biome || !known
      ? choice
      : using(choice.changes.map((c) => (c === relocation ? { ...c, biome: known } : c)));
  const setting = settingFrom(choice.outcome);
  if (!setting && !known) return choice;
  return using([{ op: "relocate", setting: setting ?? `A new ${known} setting`, ...(known && { biome: known }) }, ...choice.changes]);
}

export function merges(alternatives: Alternative[], answers: Answers) {
  return alternatives
    .filter((_, i) => (answers["merge_" + i]?.noul ?? 0) >= MERGE)
    .map(({ year, choice }) => ({ year, choice }))
    .slice(0, 3);
}

async function ask(state: object, questions: object): Promise<Answers | null> {
  const key = process.env.SUBQ_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch("https://api.subq.ai/v1/systemone", {
      method: "POST",
      signal: AbortSignal.timeout(2500),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "subq-snap-1.3", state, questions }),
    });
    if (!res.ok) return null;
    return ((await res.json()) as { answers?: Answers }).answers ?? null;
  } catch {
    return null;
  }
}

const biomeCriteria = Object.fromEntries(biomes.map((b) => [b, null]));

/** One Snap call for all outcomes of a moment. Returns the outcomes unchanged if Snap is off or fails. */
export async function judgeMoves<T extends Outcome>(setting: string, outcomes: T[]): Promise<T[]> {
  if (!outcomes.length) return outcomes;
  const state = { current_setting: setting, ...Object.fromEntries(outcomes.map((o, i) => ["outcome_" + i, o.outcome])) };
  const questions = Object.fromEntries(
    outcomes.flatMap((_, i) => [
      ["move_" + i, {
        type: "noul",
        instructions: `Does outcome_${i} move the player to live or work in a different physical place than current_setting?`,
        criteria: {
          true: "The player's main location changes to a new place",
          false: "The player stays in the current place, even if nearby places are mentioned",
        },
      }],
      ["biome_" + i, {
        type: "choice",
        instructions: `Which kind of environment is the player in at the end of outcome_${i}?`,
        criteria: biomeCriteria,
      }],
    ]),
  );
  const answers = await ask(state, questions);
  if (!answers) return outcomes;
  return outcomes.map((o, i) => reconcile(o, answers["move_" + i]?.noul, answers["biome_" + i]?.choice));
}

type MomentLike = { title: string; story: string; world: { setting: string }; choices: Outcome[]; converges: { year: number; choice: number }[] };

/** Snap-check a generated moment: relocations for every choice, and merges when there is history. */
export async function refineMoment<M extends MomentLike>(m: M, alternatives: Alternative[] = []): Promise<M> {
  const [choices, converges] = await Promise.all([
    judgeMoves(m.world.setting, m.choices),
    judgeMerges(m, alternatives),
  ]);
  return { ...m, choices, converges: converges ?? m.converges };
}

/** Returns Snap's convergences, or null when Snap is off or fails (keep the story model's). */
export async function judgeMerges(moment: { title: string; story: string }, alternatives: Alternative[]): Promise<{ year: number; choice: number }[] | null> {
  const candidates = alternatives.slice(-12);
  if (!candidates.length) return null;
  const state = {
    new_moment: `${moment.title}. ${moment.story}`,
    ...Object.fromEntries(candidates.map((a, i) => ["alternative_" + i, `Year ${a.year}, untaken path: ${a.outcome}`])),
  };
  const questions = Object.fromEntries(
    candidates.map((_, i) => ["merge_" + i, {
      type: "noul",
      instructions: `Would the player who took alternative_${i} instead also plausibly arrive at new_moment?`,
      criteria: {
        true: "An external event, deadline, shared obligation or recurring person brings both versions to the same decision",
        false: "new_moment only makes sense for the path actually taken",
      },
    }]),
  );
  const answers = await ask(state, questions);
  return answers ? merges(candidates, answers) : null;
}
