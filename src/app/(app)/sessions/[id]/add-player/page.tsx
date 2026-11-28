import { notFound } from "next/navigation";
import { createPlayerAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail, listPlayers } from "@/lib/queries";
import { ActionForm, SubmitButton } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { PlayerPicker } from "./picker";

export const metadata = { title: "Add player" };

export default async function AddPlayerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [d, all] = await Promise.all([getSessionDetail(id).catch(() => null), listPlayers()]);
  if (!d) notFound();
  const seated = new Set(d.players.map((p) => p.playerId));
  const available = all.filter((p) => !seated.has(p.id));

  return (
    <main className="page narrow">
      <PageHead back={`/sessions/${id}`} title="Add player" sub={d.session.sessionName} />
      <PlayerPicker sessionId={id} players={available} />

      <details className="panel">
        <summary className="row between" style={{ minHeight: 44 }}>
          <strong>+ New player</strong>
          <span className="sub">Quick add</span>
        </summary>
        <div style={{ marginTop: 12 }}>
          <ActionForm action={createPlayerAction}>
            <input type="hidden" name="sessionId" value={id} />
            <label className="field">
              <span>Display name</span>
              <input name="displayName" required maxLength={60} autoCapitalize="words" />
            </label>
            <label className="field">
              <span>
                Full name <span className="hint">· optional, defaults to display name</span>
              </span>
              <input name="fullName" maxLength={120} autoCapitalize="words" />
            </label>
            <SubmitButton className="btn red big block">Add and seat</SubmitButton>
          </ActionForm>
        </div>
      </details>
    </main>
  );
}
