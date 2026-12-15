import Lives from "./lives";
import Account from "./account";
import { authEnabled } from "../lib/auth";

export default function Page() {
  const ai = process.env.NODE_ENV === "development" &&
    Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_MODEL);
  return <Lives ai={ai}>{authEnabled && <Account />}</Lives>;
}
