import { checkEnvironment } from "./lib/check-env.mjs";

checkEnvironment(process.env);

export default {
  serverExternalPackages: ["@mastra/core", "@mendable/firecrawl-js", "supermemory"],
  devIndicators: false,
};
