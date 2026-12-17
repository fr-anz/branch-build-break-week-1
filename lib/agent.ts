import "server-only";
import { Agent } from "@mastra/core/agent";
import { noopLogger } from "@mastra/core/logger";

// Provider errors can echo credentials and prompts. The routes report fixed
// error categories separately and only publish selected usage counters.
export function createPrivateAgent(
  id: string,
  name: string,
  model: string,
  instructions: string,
) {
  const agent = new Agent({ id, name, model, instructions, maxRetries: 0 });
  agent.__setLogger(noopLogger);
  return agent;
}
