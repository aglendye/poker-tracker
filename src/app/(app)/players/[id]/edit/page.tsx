import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { deactivatePlayerAction, updatePlayerAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { ConfirmSubmit } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { PlayerForm } from "../../player-form";

export const metadata = { title: "Edit player" };

export default async function EditPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [p] = await db
    .select()
    .from(schema.player)
    .where(and(eq(schema.player.id, id), eq(schema.player.active, true)))
    .limit(1)
    .catch(() => []);
  if (!p) notFound();
  return (
    <main className="page narrow">
      <PageHead back={`/players/${id}`} title={`Edit ${p.displayName}`} />
      <PlayerForm action={updatePlayerAction} initial={p} submit="Save changes" />
      <form action={deactivatePlayerAction}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmit label="Deactivate player" confirmLabel="Tap again to deactivate" />
      </form>
      <div className="sub">Deactivating hides them from lists. Their history and balance are kept.</div>
    </main>
  );
}
