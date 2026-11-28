import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getBalances } from "@/lib/queries";
import { PlayerList } from "./player-list";

export const metadata = { title: "Players" };

export default async function PlayersPage() {
  await requireUser();
  const rows = await getBalances();
  return (
    <main className="page">
      <header className="page-head">
        <div className="row between">
          <h1>Players</h1>
          <Link href="/players/new" className="btn gold small">
            + New player
          </Link>
        </div>
      </header>
      <PlayerList rows={rows} />
    </main>
  );
}
