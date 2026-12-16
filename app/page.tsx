import { withAuth } from "@workos-inc/authkit-nextjs";
import { authEnabled } from "../lib/auth";
import { localBackend } from "../lib/server";
import { storyModel } from "../lib/model";
import Account from "./account";
import Journey from "./journey";

export default async function Page() {
  const signed = authEnabled && Boolean((await withAuth()).user);
  return (
    <Journey
      ai={Boolean(storyModel())}
      account={authEnabled ? <Account signed={signed} /> : null}
      storage={Boolean(
        process.env.NEXT_PUBLIC_CONVEX_URL && (signed || localBackend),
      )}
      memory={signed && Boolean(process.env.SUPERMEMORY_API_KEY)}
      grounding={Boolean(process.env.FIRECRAWL_API_KEY)}
    />
  );
}
