import * as Sentry from "@sentry/nextjs";
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
if (dsn)
  Sentry.init({
    dsn,
    beforeSend(event) {
      if (location.pathname.startsWith("/l/")) return null;
      // Allow only a fixed message and frame coordinates. Errors can quote the prompt.
      const frames = event.exception?.values?.[0]?.stacktrace?.frames?.map(
        ({ lineno, colno }) => ({ lineno, colno, filename: "branch" }),
      );
      return {
        type: event.type,
        event_id: event.event_id,
        timestamp: event.timestamp,
        level: event.level,
        exception: {
          values: [
            {
              type: "BranchError",
              value: "Client failure",
              stacktrace: { frames },
            },
          ],
        },
      };
    },
  });
