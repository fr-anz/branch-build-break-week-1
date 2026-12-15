import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const amount = z.number().int().min(-1_000_000).max(1_000_000);
const hours = z.number().int().min(0).max(168);
export const worlds = z.enum(["campus", "studio", "city", "earth"]);
export type World = z.infer<typeof worlds>;
export const settings = z.object({
  world: worlds.optional(),
  question: text(280), currency: z.enum(["PHP", "USD", "EUR", "GBP", "INR"]),
  savings: z.number().int().min(0).max(100_000_000),
  expenses: amount.nonnegative(), salary: amount.nonnegative(), focus: text(40),
});
export type Settings = z.infer<typeof settings>;
export const demo: Settings = {
  question: "Should I leave college to build my startup?",
  currency: "PHP", savings: 100000, expenses: 12000, salary: 45000, focus: "Startup",
};
export const option = z.object({ label: text(70), detail: text(180), income: amount, hours });
export const scene = z.object({ environment: worlds.optional(), title: text(100), event: text(440), choices: z.array(option).max(3) });
export const generatedScene = scene.extend({ choices: z.array(option).length(3) });
export const sources = z.array(z.object({
  title: text(180), url: z.url({ protocol: /^https?$/ }).max(1024),
})).max(3);
export type Scene = z.infer<typeof scene>;
type Choice = z.infer<typeof option>;
export type Provider = (context: { settings: Settings; history: string[]; month: number; balance: number; hours: number }) => Promise<Scene>;
const eventAction = z.object({ type: z.literal("event"), description: text(220), change: amount, hours });
const action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("choose"), index: z.number().int().min(0).max(2) }), eventAction,
]);
export type Action = z.infer<typeof action>;
const step = scene.extend({
  id: z.number().int().nonnegative(), parent: z.number().int().nullable(),
  month: z.number().int().min(0).max(6), balance: z.number().int(), hours,
  income: amount, incoming: action.nullable(), label: text(220),
});
export type Step = z.infer<typeof step>;
export const simulation = z.object({
  version: z.literal(1), mode: z.enum(["demo", "manual", "ai", "story"]), settings,
  sources, nodes: z.array(step).min(1).max(100), selected: z.number().int().nonnegative(),
}).superRefine((game, ctx) => {
  function invalid() { ctx.addIssue({ code: "custom", message: "Invalid timeline" }); }
  if (!game.nodes[game.selected]) invalid();
  for (const [i, n] of game.nodes.entries()) {
    if (n.id !== i || (n.month === 6 ? n.choices.length !== 0 : !n.choices.length)) return invalid();
    if (!i) {
      if (n.parent !== null || n.incoming || n.month || n.balance !== game.settings.savings || n.choices.length !== 3) return invalid();
      continue;
    }
    if (n.parent === null || n.parent < 0 || n.parent >= i || !n.incoming) return invalid();
    const parent = game.nodes[n.parent];
    const state = transition(game.settings, parent, n.incoming);
    if (!state || state.balance !== n.balance || state.hours !== n.hours || state.month !== n.month ||
        state.income !== n.income || state.label !== n.label) return invalid();
  }
});
export type Game = z.infer<typeof simulation>;
const choice = (label: string, detail: string, income: number, hours: number): Choice =>
  ({ label, detail, income, hours });

export function opening(): Scene {
  return {
    title: "The first decision",
    event: "You’re a student in the Philippines. The semester starts next week and your startup idea is still a sketch. How will you spend the next six months?",
    choices: [
      choice("Build full-time", "Pause college for a prototype sprint. Live on savings.", 0, 45),
      choice("Build while studying", "Keep your place in class. Limit experiments to evenings.", 0, 15),
      choice("Graduate first", "Finish your final semester. Keep the idea alive with weekend interviews.", 0, 5),
    ],
  };
}

export function start(config = demo, mode: Game["mode"] = "demo", first = opening(), links: Game["sources"] = []): Game {
  return simulation.parse({ version: 1, mode, settings: config, selected: 0, sources: links,
    nodes: [{ ...first, id: 0, parent: null, month: 0, balance: config.savings,
      income: 0, hours: 0, label: "Start", incoming: null }] });
}

export function lineage(game: Game, id: number): Step[] {
  const path: Step[] = [];
  for (let n: Step | undefined = game.nodes[id]; n; n = n.parent === null ? undefined : game.nodes[n.parent]) path.unshift(n);
  return path;
}

export function compare(game: Game, a: number, b: number) {
  const left = lineage(game, a), right = lineage(game, b);
  let i = 0;
  while (i < left.length && left[i].id === right[i]?.id) i++;
  return { shared: left.slice(0, i), left: left.slice(i), right: right.slice(i),
    money: game.nodes[a].balance - game.nodes[b].balance, hours: game.nodes[a].hours - game.nodes[b].hours };
}

function transition(config: Settings, parent: Step, move: Action) {
  if (move.type === "event") return {
    label: move.description, month: parent.month, balance: parent.balance + move.change,
    hours: move.hours, income: parent.income,
  };
  const selected = parent.choices[move.index];
  if (!selected || parent.month >= 6) return null;
  return { label: selected.label, month: parent.month + 1,
    balance: parent.balance + selected.income - config.expenses, hours: selected.hours, income: selected.income };
}

function fixture(config: Settings, path: Step[], state: NonNullable<ReturnType<typeof transition>>): Scene {
  const { month, income, hours } = state;
  const initial = path.find(n => n.incoming?.type === "choose")?.incoming;
  const track = initial?.type === "choose" ? initial.index : opening().choices.findIndex(c => c.label === state.label);
  const stories = [
    ["Prototype ready", "You turn your sketch into a working prototype. Three classmates agree to try it."],
    ["First user tests", "Testers get stuck during setup. You spend the month simplifying the first screen."],
    ["Customers return", "Ten pilot customers come back each week. The pilot is free, so there’s no revenue yet."],
    ["A job offer", "At the start of month five, a local team offers you PHP " + config.salary.toLocaleString("en-US") + " a month. Your first payment would arrive at the end of May."],
    ["A new routine", "You settle into the schedule you chose. A customer asks for a feature before the next demo."],
    ["Six months in", "Your pilot reaches its review date. You have a working product and a clearer sense of the time it takes."],
  ];
  if (track === 1) {
    stories[0] = ["An evening prototype", "Two classmates help you build a small demo between lectures."];
    stories[2] = ["Midterms arrive", "Your pilot has three repeat users. Exam prep cuts into your evenings."];
  }
  if (track === 2) {
    stories[0] = ["A research notebook", "You interview two potential customers while completing your capstone."];
    stories[1] = ["Patterns emerge", "Both interviewees describe the same bottleneck. You outline a possible solution."];
    stories[2] = ["A campus introduction", "Your adviser introduces you to a potential pilot customer after graduation."];
    stories[4] = ["Final presentations", "You present your capstone and sketch a plan for the first pilot."];
    stories[5] = ["Graduation day", "You finish college with a degree and a waiting list for your first prototype."];
  }
  const [title, event] = stories[month - 1];
  const { salary } = config;
  return { title, event, choices: month === 4 ? [
    choice("Accept the job", "Two full salary payments. Build on weekends.", salary, Math.min(10, hours)),
    choice("Decline the job", "No salary. Keep your current schedule.", 0, hours),
    choice("Negotiate part-time", "Assume the team agrees to half pay and a shorter week.", Math.floor(salary / 2), Math.min(25, hours)),
  ] : month === 6 ? [] : [choice("Advance to month " + (month + 1), "Keep this schedule for one more month.", income, hours)] };
}

function localStep(month: number, income: number, hours: number): Scene {
  return { title: month === 6 ? "Six months in" : "Monthly review",
    event: "Review your balance and weekly schedule. Try a different pace or introduce an event.",
    choices: month === 6 ? [] : [
      choice("Stay the course", "Keep the same income and schedule.", income, hours),
      choice("Make more time", "Reallocate five hours from other commitments.", income, Math.min(168, hours + 5)),
      choice("Ease off", "Free up five hours for other commitments.", income, Math.max(0, hours - 5)),
    ] };
}

export function knownChild(game: Game, move: Action) {
  return game.nodes.find(n => n.parent === game.selected && JSON.stringify(n.incoming) === JSON.stringify(move));
}

export async function play(game: Game, input: Action, provider?: Provider): Promise<Game> {
  const move = action.parse(input);
  const existing = knownChild(game, move);
  if (existing) return { ...game, selected: existing.id };
  if (game.nodes.length >= 100) throw Error("This map is full. Save it and start a new simulation.");
  if (move.type === "event" && lineage(game, game.selected).filter(n => n.incoming?.type === "event").length >= 6) {
    throw Error("This path already has six custom events. Rewind to introduce a different one.");
  }
  const parent = game.nodes[game.selected];
  const state = transition(game.settings, parent, move);
  if (!state) throw Error("This choice is unavailable.");
  const path = lineage(game, parent.id);
  let next: Scene;
  if (move.type === "event") {
    next = { title: "Your event", event: move.description, choices: state.month === 6 ? [] :
      parent.choices.length === 1
        ? [choice("Continue after event", "Keep this new schedule and the previous income.", state.income, state.hours)]
        : parent.choices.map(c => ({ ...c, hours: parent.month ? Math.max(0, Math.min(168, c.hours + move.hours - parent.hours)) : c.hours })) };
  } else if (game.mode === "demo") next = fixture(game.settings, path, state);
  else if (game.mode === "story") next = story(worldAt(game), state.month, state.hours, state.income);
  else if (game.mode === "ai" && state.month < 6) {
    if (!provider) throw Error("Generation is unavailable. Your timeline is unchanged.");
    next = generatedScene.parse(await provider({ settings: game.settings, month: state.month,
      balance: state.balance, hours: state.hours, history: [...path.map(n => n.label + " — " + n.event), state.label] }));
  } else next = localStep(state.month, state.income, state.hours);
  const id = game.nodes.length;
  const child = step.parse({ ...next, ...state, id, parent: parent.id, incoming: move });
  return { ...game, selected: id, nodes: [...game.nodes, child] };
}

export function inferWorld(question: string): World {
  if (/\b(world|crisis|war|ww\s*(3|iii)|global|climate|disaster|pandemic|earth|humanitarian)\b/i.test(question)) return "earth";
  if (/university|college|campus|school|student|graduate|study/i.test(question)) return "campus";
  if (/start.?up|business|studio|product|company|founder|shop|launch|build/i.test(question)) return "studio";
  return "city";
}

export const themes = {
  campus: { name: "Campus", focus: "Study", question: "Should I study abroad or stay close to home?" },
  studio: { name: "Studio", focus: "Product", question: "Can I launch an independent design studio?" },
  city: { name: "City", focus: "Career growth", question: "Should I move to a new city for work?" },
  earth: { name: "Earth", focus: "Community", question: "How would my family cope with a global crisis?" },
};

export function worldAt(game: Game, id = game.selected): World {
  const path = lineage(game, id);
  if (game.mode !== "demo") {
    return game.settings.world ?? path.findLast(n => n.environment)?.environment ?? inferWorld(game.settings.question);
  }
  const first = path.find(n => n.month === 1);
  if (path.some(n => n.month === 5 && n.incoming?.type === "choose" && n.incoming.index === 0)) return "city";
  if (first?.incoming?.type === "choose" && first.incoming.index === 0) return "studio";
  return "campus";
}

// Each local story has a fixed calendar. Choices determine the pace and income.
const scripts: Record<World, { start: Choice[]; events: [string, string][] }> = {
  earth: {
    start: [
      choice("Stay with family", "Pool errands and keep remote work.", 16000, 12),
      choice("Help at a community kitchen", "Reduce paid shifts to coordinate meals.", 7000, 32),
      choice("Move in with relatives", "Start over with a smaller online contract.", 10000, 20),
    ],
    events: [
      ["A disrupted semester", "A fictional international crisis disrupts travel and imports. Classes move online. Your family needs a plan for everyday life."],
      ["Deliveries slow", "The local grocer has a shorter shopping list. Neighbors start a weekly food exchange."],
      ["Remote work", "Employers offer flexible hours. A community group asks for help organizing study sessions."],
      ["Shared resources", "A library opens a shared workspace with internet access. Volunteers can cover afternoon shifts."],
      ["A delayed term", "The school extends online classes. Families ask for tutoring while they wait."],
      ["Trade resumes", "Some shipments resume. The kitchen is considering a smaller permanent service."],
      ["A new routine", "Classes reopen in stages. Review what you could set aside for family and community life."],
    ],
  },
  studio: {
    start: [
      choice("Bootstrap", "Protect deep work and live on savings.", 0, 42),
      choice("Keep client work", "Fund the prototype with freelance contracts.", 18000, 20),
      choice("Partner up", "Split decisions and take a small stipend.", 9000, 30),
    ],
    events: [
      ["An empty workspace", "Your first idea is on the whiteboard. Choose how to fund the next six months."],
      ["First draft", "A rough prototype is ready to show. Early testers ask for a simpler introduction."],
      ["Pilot invitation", "A local group offers a small pilot. You need time for support."],
      ["The feedback wall", "A week of interviews reveals a common frustration. A redesign could address it."],
      ["A bigger brief", "A client offers paid work during your next product sprint."],
      ["Release week", "The demo is ready. Customers want time with the team before they commit."],
      ["Studio review", "The first release is out. Compare your remaining cash and time for the next version."],
    ],
  },
  campus: {
    start: [
      choice("Study full-time", "Focus on coursework using savings.", 0, 40),
      choice("Work between classes", "Save money at the cost of study time.", 16000, 18),
      choice("Take a research placement", "Earn a stipend alongside a project.", 8000, 28),
    ],
    events: [
      ["Registration opens", "Your timetable is still flexible. Choose how to balance paid work and study."],
      ["First seminar", "You meet a potential study partner and set a schedule."],
      ["A research slot", "A professor invites you to join a reading group."],
      ["Midterm week", "Deadlines overlap with paid work. Revisit your schedule."],
      ["Group project", "Your team needs help presenting the project."],
      ["Revision season", "The library extends its hours ahead of final exams."],
      ["Term ends", "The semester closes. Look back at your study schedule and remaining savings."],
    ],
  },
  city: {
    start: [
      choice("Take a full-time role", "Earn steadily with fewer hours for training.", 26000, 8),
      choice("Retrain first", "Spend savings on time to develop a portfolio.", 0, 40),
      choice("Try contract work", "Balance networking and paid projects.", 15000, 22),
    ],
    events: [
      ["A change of pace", "Your next six months are open. Decide how much time to protect for your own goals."],
      ["New connections", "An evening meetup puts you in touch with a mentor."],
      ["An invitation", "A small team offers a project that would fill most weekends."],
      ["Halfway there", "Your portfolio is taking shape. Work and personal commitments compete for time."],
      ["Another opening", "A former colleague mentions a flexible role."],
      ["Review season", "There is more paid work available as the quarter closes."],
      ["Next chapter", "Six months have passed. Review what you earned and the schedule you built."],
    ],
  },
};

export function story(world: World, month = 0, hours = 0, income = 0): Scene {
  const script = scripts[world];
  const [title, event] = script.events[month];
  const activities: Record<World, [string, string[]]> = {
    earth: ["Take remote work", ["Join the food exchange", "Organize study sessions", "Cover library shifts", "Tutor online", "Help at the kitchen"]],
    studio: ["Accept another brief", ["Simplify onboarding", "Support the pilot", "Redesign the workflow", "Protect the sprint", "Run customer demos"]],
    campus: ["Work an extra shift", ["Meet the study group", "Join the reading group", "Prepare for midterms", "Rehearse the presentation", "Revise for finals"]],
    city: ["Accept paid work", ["Meet your mentor", "Build the portfolio", "Practice interviews", "Explore the new role", "Prepare for review"]],
  };
  const [paid, focus] = activities[world];
  const sell = Math.min(6,hours), reclaim = Math.min(6,168-hours);
  const options = [choice("Keep this routine", "Continue with the same hours and income.", income, hours)];
  if (sell) options.push(choice(paid, "Trade " + sell + " weekly focus hours for more income.", income + sell * 800, hours - sell));
  if (reclaim) options.push(choice(focus[month-1], "Set aside " + reclaim + " more hours per week, reducing paid work where available.", Math.max(0, income - reclaim * 800), hours + reclaim));
  return { title, event, choices: month === 0 ? script.start : month === 6 ? [] : options };
}
