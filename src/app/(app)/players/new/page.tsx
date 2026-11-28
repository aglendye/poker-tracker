import { createPlayerAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { PageHead } from "@/components/ui";
import { PlayerForm } from "../player-form";

export const metadata = { title: "New player" };

export default async function NewPlayerPage() {
  await requireUser();
  return (
    <main className="page narrow">
      <PageHead back="/players" title="New player" />
      <PlayerForm action={createPlayerAction} submit="Add player" />
    </main>
  );
}
