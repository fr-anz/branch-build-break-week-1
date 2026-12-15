import { handleAuth } from "@workos-inc/authkit-nextjs";
import { authEnabled } from "../../lib/auth";

export const GET = authEnabled ? handleAuth() : () => new Response(null, { status: 404 });
