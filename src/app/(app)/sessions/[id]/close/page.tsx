import { notFound, redirect } from "next/navigation";
import { closeSessionAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { fmt } from "@/lib/money";
import { ActionForm, SubmitButton } from "@/components/forms";
import { Money, PageHead } from "@/components/ui";

export const metadata = { title: "Close session" };

export default async function ClosePage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const d = await getSessionDetail(id).catch(() => null);
  if (!d) notFound();
  if (d.session.status !== "open") redirect(`/sessions/${id}`);
  const clean = d.warnings.length === 0;

  return (
    <main className="page narrow">
      <PageHead back={`/sessions/${id}`} title="Close session" sub={d.session.sessionName} />

      <div className="panel gold grid3">
        <div className="stat">
          <span className="label">Buy-ins</span>
          <span className="value">{fmt(d.pot.totalIn)}</span>
        </div>
        <div className="stat">
          <span className="label">Cashed out</span>
          <span className="value">{fmt(d.pot.totalOut)}</span>
        </div>
        <div className="stat">
          <span className="label">Difference</span>
          <span className="value">
            <Money cents={d.pot.totalOut - d.pot.totalIn} />
          </span>
        </div>
      </div>

      {clean ? (
        <div className="alert ok">Everything balances and every amount is confirmed.</div>
      ) : (
        <div className="alert warn">
          <strong>Before you close:</strong>
          <ul>
            {d.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="list">
        {d.players.map((p) => (
          <div key={p.id} className="card">
            <div className="grow">
              <div className="name">{p.displayName}</div>
              <div className="meta">
                In {fmt(p.buyInTotal)} · {p.cashOut == null ? "still playing" : `out ${fmt(p.cashOut)}`}
              </div>
            </div>
            {p.net != null ? <Money cents={p.net} /> : <span className="flag wait">Not cashed out</span>}
          </div>
        ))}
      </div>

      <ActionForm action={closeSessionAction}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton className={clean ? "btn gold big block" : "btn red big block"} pendingText="Closing…">
          {clean ? "Close session" : "Close anyway (with warnings)"}
        </SubmitButton>
      </ActionForm>
    </main>
  );
}
