import { defineApp } from "convex/server";
import { v } from "convex/values";

export default defineApp({
  env: {
    BRANCH_METER_SECRET: v.optional(v.string()),
    WORKOS_CLIENT_ID: v.optional(v.string()),
  },
});
