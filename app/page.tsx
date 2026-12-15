import Journey from "./journey";

export default function Page() {
  const ai = process.env.NODE_ENV === "development" &&
    Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY && process.env.GEMINI_MODEL);
  return <Journey ai={ai} />;
}
