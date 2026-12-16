import { notFound } from "next/navigation";
import { database, query } from "../../../lib/server";
import { decode } from "../../../lib/library";
import Journey from "../../journey";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Replay({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[a-z0-9]{24,48}$/.test(id)) notFound();
  const snapshot = await database()
    ?.query(query("replay"), { id })
    .catch(() => null);
  if (!snapshot) notFound();
  return <Journey ai={false} replay={decode(snapshot, true)} />;
}
