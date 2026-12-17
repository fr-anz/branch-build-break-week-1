import "server-only";
// STORY_MODEL overrides automatic selection. GEMINI_MODEL selects the Google backup.
const keys: Record<string, string> = {
  openai: "OPENAI_API_KEY",
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

const luna = "openai/gpt-5.6-luna";
const flash = "google/gemini-3.5-flash-lite";
const gemini = () =>
  process.env.GEMINI_MODEL?.trim()
    ? "google/" + process.env.GEMINI_MODEL.trim()
    : flash;

const safetySettings = [
  "HARM_CATEGORY_HATE_SPEECH",
  "HARM_CATEGORY_DANGEROUS_CONTENT",
  "HARM_CATEGORY_HARASSMENT",
  "HARM_CATEGORY_SEXUALLY_EXPLICIT",
].map((category) => ({ category, threshold: "BLOCK_MEDIUM_AND_ABOVE" }));

export class Blocked extends Error {
  name = "Blocked";
}
export const filtered = (finishReason: unknown) =>
  /content.?filter/i.test(String(finishReason));

export function storyModel() {
  const id =
    process.env.STORY_MODEL?.trim() ||
    (process.env.OPENAI_API_KEY?.trim() ? luna : gemini());
  const [provider, ...rest] = id.split("/");
  const key = keys[provider];
  if (!rest.join("/") || !key || !process.env[key]?.trim()) return null;
  return { id, provider, providerOptions: optionsFor(id) };
}

export function optionsFor(id: string) {
  const [provider, ...rest] = id.split("/");
  const name = rest.join("/");
  const effort =
    (["minimal", "low", "medium", "high"] as const).find(
      (e) => e === process.env.STORY_REASONING,
    ) ?? (id === luna ? "minimal" : "low");
  const providerOptions:
    | Record<
        string,
        Record<
          string,
          string | Record<string, string | number> | Record<string, string>[]
        >
      >
    | undefined =
    provider === "openrouter"
      ? { openrouter: { reasoning: { effort } } }
      : provider === "openai"
        ? {
            openai: {
              reasoningEffort:
                process.env.STORY_REASONING === "none" || effort === "minimal"
                  ? "none"
                  : effort,
            },
          }
        : provider === "google"
          ? {
              google: {
                safetySettings,
                ...(/flash/i.test(name) && {
                  thinkingConfig: !/gemini-3/i.test(name)
                    ? { thinkingBudget: 0 }
                    : {
                        thinkingLevel: /flash-lite/i.test(name)
                          ? "minimal"
                          : "low",
                      },
                }),
              },
            }
          : undefined;
  return providerOptions;
}

export async function generateWithFallback<T>(
  id: string,
  signal: AbortSignal,
  generate: (
    modelId: string,
    attempt: AbortSignal,
    started: () => void,
  ) => Promise<T>,
  kind: "story" | "stage" = "story",
): Promise<T> {
  signal.throwIfAborted();
  const fallback =
    id === luna && process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
      ? gemini()
      : id === flash
        ? "google/gemini-3.1-flash-lite"
        : undefined;
  if (!fallback) return generate(id, signal, () => {});

  // Reserve half the request deadline for failover if the primary stalls.
  const waiting = new AbortController();
  const timer = setTimeout(() => waiting.abort(), 20000);
  let streaming = false;
  try {
    return await generate(id, AbortSignal.any([signal, waiting.signal]), () => {
      // Stage snapshots replace one another. Story drafts may already have
      // committed a choice or started directing a scene.
      if (kind === "stage") return;
      streaming = true;
      clearTimeout(timer);
    });
  } catch (error) {
    if (signal.aborted || streaming || error instanceof Blocked) throw error;
    return generate(fallback, signal, () => {});
  } finally {
    clearTimeout(timer);
  }
}
