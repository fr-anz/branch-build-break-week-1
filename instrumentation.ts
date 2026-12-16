export async function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (process.env.NEXT_RUNTIME === "nodejs" && dsn) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn,
      beforeSend(event) {
        if (!/^Branch (generation|library) failed$/.test(event.message ?? ""))
          return null;
        return {
          type: event.type,
          event_id: event.event_id,
          timestamp: event.timestamp,
          level: event.level,
          message: event.message,
        };
      },
    });
  }
}
