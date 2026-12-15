import * as Sentry from "@sentry/nextjs";

// Shared maps live in URL fragments. Keep them out of error reports.
if (process.env.NEXT_PUBLIC_SENTRY_DSN && !/^#(view|life)=/.test(location.hash)) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    beforeSend(event) {
      if (/^#(view|life)=/.test(location.hash)) return null;
      if (event.request) event.request.url = location.origin + location.pathname;
      delete event.breadcrumbs;
      return event;
    },
  });
}
