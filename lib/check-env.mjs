// Run before Next.js can inline public settings or expose model IDs in usage events.
export function checkEnvironment(env) {
  const secrets = Object.entries(env).filter(
    ([name, value]) =>
      !name.startsWith("NEXT_PUBLIC_") &&
      /_(?:API_KEY|SECRET|PASSWORD|PRIVATE_KEY|TOKEN)$/.test(name) &&
      value?.length >= 12,
  );
  for (const [name, value] of Object.entries(env)) {
    if (
      !value ||
      !(
        name.startsWith("NEXT_PUBLIC_") ||
        name === "STORY_MODEL" ||
        name === "GEMINI_MODEL"
      )
    )
      continue;
    if (
      /^NEXT_PUBLIC_.*_(?:API_KEY|SECRET|PASSWORD|PRIVATE_KEY|TOKEN)$/.test(
        name,
      ) ||
      /(?:sk-(?:proj-|or-v1-)?[A-Za-z0-9_-]{24,}|AIza[\w-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(
        value,
      ) ||
      secrets.some(([, secret]) => value.includes(secret))
    ) {
      throw new Error(
        "Unsafe public or model configuration in " +
          name +
          ". Keep credentials in server-only variables.",
      );
    }
  }
}
