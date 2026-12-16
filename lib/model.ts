// The story model is "provider/model", e.g. "openrouter/z-ai/glm-5.3:free".
// STORY_MODEL wins; GEMINI_MODEL stays supported as "google/<GEMINI_MODEL>".
// Returns null when the provider's key is missing.
const keys: Record<string, string> = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

const primary = "google/gemini-3.5-flash-lite";
const fallback = "google/gemini-3.1-flash-lite";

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
    (process.env.GEMINI_MODEL?.trim()
      ? "google/" + process.env.GEMINI_MODEL.trim()
      : primary);
  const [provider, ...rest] = id.split("/");
  const name = rest.join("/");
  const key = keys[provider];
  if (!name || !key || !process.env[key]) return null;
  const effort =
    (["minimal", "low", "medium", "high"] as const).find(
      (e) => e === process.env.STORY_REASONING,
    ) ?? "low";
  const providerOptions:
    | Record<
        string,
        Record<
          string,
          | string
          | Record<string, string | number>
          | Record<string, string>[]
        >
      >
    | undefined =
    provider === "openrouter"
      ? { openrouter: { reasoning: { effort } } }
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
  return { id, provider, providerOptions };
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
  if (id !== primary) return generate(id, signal, () => {});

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
