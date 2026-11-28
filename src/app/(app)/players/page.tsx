import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getBalances } from "@/lib/queries";
import { PageHead } from "@/components/ui";
import { PlayerList } from "./player-list";

export const metadata = { title: "Players" };

export default async function PlayersPage() {
  await requireUser();
  const rows = await getBalances();
  return (
    <main className="page">
      <PageHead
        title="Players"
        right={
          <Link href="/players/new" className="btn gold small">
            + New player
          </Link>
        }
      />
      <PlayerList rows={rows} />
    </main>
  );
}
