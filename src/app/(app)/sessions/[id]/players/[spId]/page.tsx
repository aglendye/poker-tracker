import Link from "next/link";
import { notFound } from "next/navigation";
import {
  deactivateBuyInAction,
  removeSessionPlayerAction,
  undoCashOutAction,
  updateBuyInAction,
} from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { centsToInput, fmt } from "@/lib/money";
import { fmtTime } from "@/lib/format";
import { ActionForm, ConfirmSubmit, SubmitButton } from "@/components/forms";
import { Money, PageHead } from "@/components/ui";

export const metadata = { title: "Player in session" };

export default async function SessionPlayerPage({ params }: { params: Promise<{ id: string; spId: string }> }) {
  await requireUser();
  const { id, spId } = await params;
  const d = await getSessionDetail(id).catch(() => null);
  if (!d) notFound();
  const p = d.players.find((x) => x.id === spId);
  if (!p) notFound();
  const isOpen = d.session.status === "open";

  return (
    <main className="page">
      <PageHead
        back={`/sessions/${id}`}
        title={p.displayName}
        sub={
          <>
            {d.session.sessionName} · <Link href={`/players/${p.playerId}`}>Player page</Link>
          </>
        }
      />

      <div className="split">
      <aside className="stack">
      <div className="panel gold grid3">
        <div className="stat">
          <span className="label">Bought in</span>
          <span className="value">{fmt(p.buyInTotal)}</span>
        </div>
        <div className="stat">
          <span className="label">Cashed out</span>
          <span className="value">{p.cashOut == null ? "—" : fmt(p.cashOut)}</span>
        </div>
        <div className="stat">
          <span className="label">Net</span>
          <span className="value">{p.net == null ? "—" : <Money cents={p.net} />}</span>
        </div>
      </div>

      <div className="grid2">
        <Link href={`/sessions/${id}/buyin?sp=${p.id}`} className="btn red big">
          Buy-in
        </Link>
        <Link href={`/sessions/${id}/cashout?sp=${p.id}`} className="btn gold big">
          {p.cashOut == null ? "Cash out" : "Edit cash-out"}
        </Link>
      </div>
      </aside>
      <div className="stack" style={{ gap: 18 }}>

      {p.cashOut != null && (
        <section className="section">
          <h2>Cash-out</h2>
          <div className="card">
            <div className="grow">
              <div className="name">{fmt(p.cashOut)}</div>
              <div className="meta">{p.cashedOutAt ? `at ${fmtTime(p.cashedOutAt)}` : ""}</div>
            </div>
            {p.cashOutAck ? (
              <span className="flag ok">✓ Confirmed</span>
            ) : (
              <Link href={`/sessions/${id}/confirm/cashout/${p.id}`} className="btn red small">
                Confirm now
              </Link>
            )}
          </div>
          <form action={undoCashOutAction}>
            <input type="hidden" name="spId" value={p.id} />
            <ConfirmSubmit label="Undo cash-out (back at the table)" className="btn danger block" />
          </form>
        </section>
      )}

      <section className="section">
        <h2>Buy-ins · {p.buyIns.length}</h2>
        {p.buyIns.length === 0 && <div className="empty">No buy-ins yet.</div>}
        {p.buyIns.map((b, i) => (
          <details key={b.id} className="card" style={{ display: "block" }}>
            <summary className="row" style={{ minHeight: 44 }}>
              <div className="grow">
                <div className="name">
                  #{i + 1} · {fmt(b.amount)}
                </div>
                <div className="meta">{fmtTime(b.createdAt)} · tap to edit</div>
              </div>
              {b.acknowledgedAt ? (
                <span className="flag ok">✓ Confirmed</span>
              ) : (
                <Link href={`/sessions/${id}/confirm/buyin/${b.id}`} className="btn red small">
                  Confirm now
                </Link>
              )}
            </summary>
            <div className="on-cream" style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
              <ActionForm action={updateBuyInAction} className="row">
                <input type="hidden" name="id" value={b.id} />
                <input
                  name="amount"
                  inputMode="decimal"
                  defaultValue={centsToInput(b.amount)}
                  aria-label="Amount"
                  style={{ background: "#fff", color: "var(--ink)", borderColor: "#c9bd9f" }}
                />
                <SubmitButton className="btn red small">Save</SubmitButton>
              </ActionForm>
              {b.acknowledgedAt && <div className="meta">Changing the amount means {p.displayName} must confirm again.</div>}
              <form action={deactivateBuyInAction}>
                <input type="hidden" name="id" value={b.id} />
                <ConfirmSubmit label="Delete this buy-in" className="btn danger block" />
              </form>
            </div>
          </details>
        ))}
      </section>

      {isOpen && (
        <form action={removeSessionPlayerAction}>
          <input type="hidden" name="spId" value={p.id} />
          <ConfirmSubmit label={`Remove ${p.displayName} from this session`} />
        </form>
      )}
      </div>
      </div>
    </main>
  );
}
