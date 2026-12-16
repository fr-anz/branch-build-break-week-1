import {
  directions,
  changeSchema,
  shift,
  player,
  type Cast,
  type Stage,
} from "./stage";
import { z } from "zod";
import { cleanWorld, worldSchema, type Vitals } from "./world";

export const YEARS = 7;
export const START_YEAR = 2027;

const text = (limit: number) => z.string().describe(`Max ${limit} characters`);
const delta = z.number().describe("Signed integer change, usually -15 to 15");

export const choiceSchema = z.object({
  label: text(90).describe(
    "Max 90 characters. An action in second person imperative, e.g. 'Sign the lease'",
  ),
  outcome: text(260).describe(
    "One vivid sentence under 160 characters. What concretely happens over the next year if chosen",
  ),
  cash: z
    .number()
    .int()
    .describe("Net money change over the year in the profile currency"),
  health: delta,
  joy: delta,
  skill: delta,
  changes: z
    .array(changeSchema)
    .describe("2-3 compact visible changes, omit unused fields"),
});
export const momentSchema = z.object({
  title: text(60),
  story: text(650).describe(
    "3-5 sentences, 300-550 characters. Second person, present tense, concrete. Ends on the pressure, not a question",
  ),
  token: text(40).describe(
    "Persistent small physical keepsake noun, unchanged across years",
  ),
  world: worldSchema.describe("Where this decision happens right now"),
  choices: z.array(choiceSchema).min(3).describe("Exactly 3 distinct choices"),
  converges: z
    .array(
      z.object({
        year: z.number().describe("Year number, 1-based"),
        choice: z.number().describe("Choice index 0-2"),
      }),
    )
    .describe(
      "Earlier UNCHOSEN alternatives (year number and choice index from history) whose path would ALSO have led to this exact moment. Check each candidate against this specific situation. Empty if none qualify.",
    ),
});
export const profileSchema = z.object({
  name: text(28).describe("The player's first name if given, otherwise 'You'"),
  age: z.number(),
  currency: text(3).describe("ISO 4217 code like PHP, USD, JPY"),
  savings: z.number(),
  focus: text(24).describe(
    "One-word skill central to this life's goal, e.g. 'Engineering', 'Shooting'",
  ),
});
export const openingSchema = z.object({
  profile: profileSchema,
  moment: momentSchema,
});
export const turnSchema = z.object({
  via: choiceSchema
    .nullable()
    .describe(
      "Only for a custom action: the interpreted action and its outcome. Otherwise null",
    ),
  next: momentSchema
    .nullable()
    .describe("The next year's moment. Null only when the run is over"),
});

export type Choice = z.infer<typeof choiceSchema> & {
  world: import("./world").World;
};
export type Moment = Omit<z.infer<typeof momentSchema>, "choices"> & {
  choices: Choice[];
};
export type Profile = z.infer<typeof profileSchema>;
export type Stats = {
  cash: number;
  health: number;
  joy: number;
  skill: number;
};
export type Turn = {
  stage?: Stage;
  moment: Moment;
  stats: Stats;
  pick?: number;
  custom?: Choice;
};
export type Run = {
  sources?: string[];
  recalled?: boolean;
  cast: Cast;
  prompt: string;
  profile: Profile;
  turns: Turn[];
};

const cut = (s: string, n: number) => {
  s = s.trim();
  if (s.length <= n) return s;
  const head = s.slice(0, n - 1);
  return (head.replace(/\s+\S*$/u, "") || head) + "…";
};
const num = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0);
const clamp = (n: number) => Math.max(0, Math.min(100, num(n)));
const bound = (n: number) => Math.max(-30, Math.min(30, num(n)));

export function cleanChoice(
  c: z.infer<typeof choiceSchema> & Partial<Pick<Choice, "world">>,
  base?: import("./world").World,
): Choice {
  const changes = directions(c.changes ?? [], c.outcome);
  return {
    ...c,
    label: cut(c.label, 90),
    outcome: cut(c.outcome, 260),
    cash: num(c.cash),
    health: bound(c.health),
    joy: bound(c.joy),
    skill: bound(c.skill),
    changes,
    world: cleanWorld(c.world ?? shift(base!, changes)),
  };
}
export function cleanMoment(
  m: z.infer<typeof momentSchema>,
  history: Turn[] = [],
): Moment {
  const converges = m.converges
    .filter(({ year, choice }, i, all) => {
      if (
        !Number.isInteger(year) ||
        !Number.isInteger(choice) ||
        choice < 0 ||
        choice > 2 ||
        all.some((x, j) => j < i && x.year === year && x.choice === choice)
      )
        return false;
      const t = history[year - 1];
      return t && (t.custom || (t.pick !== undefined && t.pick !== choice));
    })
    .slice(0, 3);
  return {
    token: cut(m.token || "Notebook", 40),
    title: cut(m.title, 60),
    story: cut(m.story, 650),
    world: cleanWorld(m.world),
    choices: m.choices.slice(0, 3).map((c) => cleanChoice(c, m.world)),
    converges,
  };
}
export function cleanProfile(p: Profile): Profile {
  const currency = p.currency.trim().toUpperCase();
  return {
    name: cut(p.name, 28) || "You",
    age: Math.max(0, Math.min(120, num(p.age))),
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "USD",
    savings: num(p.savings),
    focus: cut(p.focus, 24) || "Skill",
  };
}

export function start(prompt: string, profile: Profile, moment: Moment): Run {
  return {
    prompt,
    profile,
    cast: { you: player(profile) },
    turns: [
      {
        moment,
        stats: { cash: profile.savings, health: 75, joy: 65, skill: 25 },
      },
    ],
  };
}
export function chosen(turn: Turn): Choice | undefined {
  return (
    turn.custom ??
    (turn.pick === undefined ? undefined : turn.moment.choices[turn.pick])
  );
}
export function apply(s: Stats, c: Choice): Stats {
  return {
    cash: s.cash + c.cash,
    health: clamp(s.health + c.health),
    joy: clamp(s.joy + c.joy),
    skill: clamp(s.skill + c.skill),
  };
}
/** Stats after the last decision (or before it, if undecided). */
export function current(run: Run): Stats {
  const last = run.turns.at(-1)!;
  const c = chosen(last);
  return c ? apply(last.stats, c) : last.stats;
}
export function vitals(run: Run, s = current(run)): Vitals {
  const base = Math.max(1, Math.abs(run.profile.savings), 1000);
  return {
    health: s.health,
    joy: s.joy,
    skill: s.skill,
    wealth: clamp(
      50 + 25 * Math.log2(Math.max(0.05, (s.cash + base) / (base * 2)) * 2),
    ),
  };
}
export function finished(run: Run) {
  return (
    run.turns.length === YEARS && chosen(run.turns[YEARS - 1]) !== undefined
  );
}

/** Compact history sent back to the model for the next year. */
export function contextFor(run: Run, action?: number | string) {
  const turns = run.turns.map((turn, i) =>
    i === run.turns.length - 1 && typeof action === "number"
      ? { ...turn, pick: action }
      : turn,
  );
  return {
    prompt: run.prompt,
    token: run.turns[0].moment.token,
    profile: run.profile,
    stats: current({ ...run, turns }),
    history: turns.map((t, i) => ({
      year: i + 1,
      title: t.moment.title,
      story: t.moment.story,
      setting: t.moment.world.setting,
      options: t.moment.choices.map((c) => c.label),
      destination: chosen(t)?.world.setting,
      cast: (chosen(t)?.world ?? t.moment.world).characters.map((c) =>
        [c.name, c.role, c.mood].join(" / "),
      ),
      alternatives: t.moment.choices.flatMap((c, choice) =>
        choice === t.pick
          ? []
          : [{ choice, outcome: c.outcome, setting: c.world.setting }],
      ),
      chose: chosen(t)?.label,
      custom: Boolean(t.custom),
      outcome: chosen(t)?.outcome,
    })),
  };
}

export function money(run: Run, n: number) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: run.profile.currency,
      maximumFractionDigits: 0,
      notation: Math.abs(n) >= 1e7 ? "compact" : "standard",
    }).format(n);
  } catch {
    return `${run.profile.currency} ${Math.round(n).toLocaleString("en-US")}`;
  }
}
