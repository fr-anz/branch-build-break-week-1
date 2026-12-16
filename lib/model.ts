// The story model is "provider/model", e.g. "openrouter/z-ai/glm-5.3:free".
// STORY_MODEL wins; GEMINI_MODEL stays supported as "google/<GEMINI_MODEL>".
// Returns null when the provider's key is missing.
const keys: Record<string, string> = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

export function storyModel() {
  const id =
    process.env.STORY_MODEL?.trim() ||
    (process.env.GEMINI_MODEL ? "google/" + process.env.GEMINI_MODEL.trim() : "");
  const [provider, ...rest] = id.split("/");
  const name = rest.join("/");
  const key = keys[provider];
  if (!name || !key || !process.env[key]) return null;
  const effort = (["minimal", "low", "medium", "high"] as const).find((e) => e === process.env.STORY_REASONING) ?? "low";
  const providerOptions: Record<string, Record<string, string | Record<string, string | number>>> | undefined =
    provider === "openrouter"
      ? { openrouter: { reasoning: { effort } } }
      : provider === "google" && /flash/i.test(name)
        ? {
            google: {
              thinkingConfig: !/gemini-3/i.test(name)
                ? { thinkingBudget: 0 }
                : { thinkingLevel: /flash-lite/i.test(name) ? "minimal" : "low" },
            },
          }
        : undefined;
  return { id, provider, providerOptions };
}
