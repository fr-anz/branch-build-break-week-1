import { z } from "zod";

export const scenario = z.object({
  question: z.string().min(1).max(100),
  paths: z.array(z.object({
    title: z.string().min(1).max(35),
    monthlyNet: z.number().int().min(-100000).max(100000),
    tradeoff: z.string().min(1).max(180),
  })).length(3),
});

export type Scenario = z.infer<typeof scenario>;

export const example: Scenario = {
  question: "How should I fund my first product?",
  paths: [
    { title: "Build full-time", monthlyNet: -1800, tradeoff: "You get uninterrupted build time. Set a date to reassess before savings run out." },
    { title: "Freelance part-time", monthlyNet: -400, tradeoff: "Two client days a week cover most expenses. Protect the other three from scope creep." },
    { title: "Keep my day job", monthlyNet: 900, tradeoff: "Savings grow, but time is scarce. Test one customer problem before committing your weekends." },
  ],
};

export function projectBalance(cash: number, monthlyNet: number, months: number) {
  const balance = cash + monthlyNet * months;
  // Ending at exactly zero still covers the full month.
  const firstShortfall = balance < 0 ? Math.floor(cash / -monthlyNet) + 1 : null;
  return { balance, firstShortfall };
}
