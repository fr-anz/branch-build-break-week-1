import Explorer from "../explorer";
import Account from "../account";
import { authEnabled } from "../../lib/auth";

export default function Page() {
  const generate = process.env.NODE_ENV === "development" &&
    Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_MODEL);
  return <Explorer generate={generate} research={Boolean(process.env.FIRECRAWL_API_KEY)}>
    {authEnabled && <Account />}
  </Explorer>;
}
