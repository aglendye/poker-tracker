import Link from "next/link";
import { notFound } from "next/navigation";
import { reopenSessionAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { blinds, fmt } from "@/lib/money";
import { fmtDateTime } from "@/lib/format";
import { Chevron, Chip, Money, PageHead, StatusBadge } from "@/components/ui";
import { SubmitButton } from "@/components/forms";

export const metadata = { title: "Session" };

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const d = await getSessionDetail(id).catch(() => null);
  if (!d) notFound();
  const { session: s, players, pot } = d;
  const isOpen = s.status === "open";
  const bl = blinds(s.smallBlindCents, s.bigBlindCents);

  return (
    <main className={`page ${isOpen ? "with-actions" : ""}`}>
      <PageHead
        back="/sessions"
        title={s.sessionName}
        right={
          <div className="row">
            <StatusBadge status={s.status} />
            <Link href={`/sessions/${id}/edit`} className="btn small">
              Edit
            </Link>
          </div>
        }
        sub={
          <>
            Running: {s.hostName ?? "—"} · {s.gameTypeName}
            {bl && ` · ${bl}`}
            <br />
            Started {fmtDateTime(s.startedAt)}
            {s.endedAt && ` · Ended ${fmtDateTime(s.endedAt)}`}
          </>
        }
      />

      <div className="panel gold grid3">
        <div className="stat">
          <span className="label">Buy-ins</span>
          <span className="value">{fmt(pot.totalIn)}</span>
        </div>
        <div className="stat">
          <span className="label">Cashed out</span>
          <span className="value">{fmt(pot.totalOut)}</span>
        </div>
        <div className="stat">
          {players.length > 0 && players.every((p) => p.cashOut != null) ? (
            <>
              <span className="label">Difference</span>
              <span className="value">
                <Money cents={pot.totalOut - pot.totalIn} />
              </span>
            </>
          ) : (
            <>
              <span className="label">On table</span>
              <span className="value" style={{ color: "var(--gold)" }}>
                {fmt(pot.onTable)}
              </span>
            </>
          )}
        </div>
      </div>

      {!isOpen && d.warnings.length > 0 && (
        <div className="alert warn">
          <strong>{s.status === "closed_with_warnings" ? "Closed with warnings" : "Needs attention"}</strong>
          <ul>
            {d.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      {isOpen && d.unconfirmedTotal > 0 && (
        <div className="alert warn">
          {d.unconfirmedTotal} item{d.unconfirmedTotal === 1 ? "" : "s"} waiting for the player to confirm. Tap the player to confirm.
        </div>
      )}

      <section className="section">
        <h2>Players · {players.length}</h2>
        {players.length === 0 ? (
          <div className="empty">No one seated yet. Tap “Add player”.</div>
        ) : (
          <div className="list">
            {players.map((p, i) => (
              <Link key={p.id} href={`/sessions/${id}/players/${p.id}`} className="card pl-row">
                <Chip name={p.displayName} i={i} />
                <div className="grow">
                  <div className="name">{p.displayName}</div>
                  <div className="meta">
                    {p.buyIns.length} buy-in{p.buyIns.length === 1 ? "" : "s"} · {fmt(p.buyInTotal)}
                    {p.cashOut != null && ` · out ${fmt(p.cashOut)}`}
                  </div>
                  {p.unconfirmed > 0 ? (
                    <span className="flag wait">● {p.unconfirmed} unconfirmed</span>
                  ) : p.buyIns.length > 0 ? (
                    <span className="flag ok">✓ All confirmed</span>
                  ) : null}
                </div>
                <div className="stack-r">
                  {p.net != null ? (
                    <>
                      <Money cents={p.net} />
                      <span className="money-label">net</span>
                    </>
                  ) : (
                    <>
                      <span className="money zero">{fmt(p.buyInTotal)}</span>
                      <span className="money-label">playing</span>
                    </>
                  )}
                </div>
                <Chevron />
              </Link>
            ))}
          </div>
        )}
      </section>

      {s.notes && (
        <section className="section">
          <h2>Notes</h2>
          <div className="panel" style={{ whiteSpace: "pre-wrap" }}>
            {s.notes}
          </div>
        </section>
      )}

      {!isOpen && (
        <form action={reopenSessionAction}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton className="btn block" pendingText="Reopening…">
            Reopen session
          </SubmitButton>
        </form>
      )}

      {isOpen && (
        <div className="action-bar">
          <div className="inner">
            <Link href={`/sessions/${id}/buyin`} className="btn red big">
              Buy-in
            </Link>
            <Link href={`/sessions/${id}/cashout`} className="btn gold big">
              Cash out
            </Link>
            <Link href={`/sessions/${id}/add-player`} className="btn">
              + Add player
            </Link>
            <Link href={`/sessions/${id}/close`} className="btn">
              Close session
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
