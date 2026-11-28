import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { deactivateSessionAction, updateSessionAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getSessionDetail, listGameTypes } from "@/lib/queries";
import { ConfirmSubmit } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { SessionForm } from "../../session-form";

export const metadata = { title: "Edit session" };

export default async function EditSessionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [d, gameTypes, admins] = await Promise.all([
    getSessionDetail(id).catch(() => null),
    listGameTypes(),
    db.select({ id: schema.users.id, username: schema.users.username }).from(schema.users).where(eq(schema.users.active, true)),
  ]);
  if (!d) notFound();
  const s = d.session;
  // Keep a deactivated game type selectable if this session uses it.
  const types = gameTypes.some((g) => g.id === s.gameTypeId) ? gameTypes : [{ id: s.gameTypeId, name: s.gameTypeName }, ...gameTypes];

  return (
    <main className="page narrow">
      <PageHead back={`/sessions/${id}`} title="Edit session" />
      <SessionForm
        action={updateSessionAction}
        gameTypes={types}
        admins={admins}
        initial={{
          id,
          sessionName: s.sessionName,
          gameTypeId: s.gameTypeId,
          smallBlindCents: s.smallBlindCents,
          bigBlindCents: s.bigBlindCents,
          startedAt: s.startedAt,
          notes: s.notes,
          hostUserId: s.hostUserId,
        }}
        submit="Save changes"
      />
      <form action={deactivateSessionAction}>
        <input type="hidden" name="id" value={id} />
        <ConfirmSubmit label="Delete session" confirmLabel="Tap again: delete this session and its results" />
      </form>
    </main>
  );
}
