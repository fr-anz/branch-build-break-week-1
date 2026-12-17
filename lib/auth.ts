import "server-only";
export const authEnabled = Boolean(process.env.WORKOS_CLIENT_ID &&
  process.env.WORKOS_COOKIE_PASSWORD && process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI);
