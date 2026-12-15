import { authkitProxy } from "@workos-inc/authkit-nextjs";
import { NextResponse } from "next/server";
import { authEnabled } from "./lib/auth";

export default authEnabled ? authkitProxy() : () => NextResponse.next();
export const config = { matcher: ["/", "/runway", "/classic", "/api/life", "/callback", "/api/library", "/api/generate"] };
