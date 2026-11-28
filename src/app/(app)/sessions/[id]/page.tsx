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
  const allOut = players.length > 0 && players.every((p) => p.cashOut != null);
  const base = `/sessions/${id}`;

  const potPanel = (
    <div className="panel gold grid3">
      <div className="stat">
        <span className="label">Buy-ins</span>
        <span className="value">{fmt(pot.totalIn)}</span>
      </div>
      <div className="stat">
        <span className="label">Cashed out</span>
        <span className="value">{fmt(pot.totalOut)}</span>
      </div>
      {allOut ? (
        <div className="stat">
          <span className="label">Difference</span>
          <span className="value">
            <Money cents={pot.totalOut - pot.totalIn} />
          </span>
        </div>
      ) : (
        <div className="stat">
          <span className="label">On table</span>
          <span className="value" style={{ color: "var(--gold)" }}>
            {fmt(pot.onTable)}
          </span>
        </div>
      )}
    </div>
  );

  return (
    <main className={`page ${isOpen ? "with-actions" : ""}`}>
      <PageHead
        back="/sessions"
        title={s.sessionName}
        right={
          <>
            <StatusBadge status={s.status} />
            {isOpen && (
              <>
                <Link href={`${base}/buyin`} className="btn red desk-only">
                  Buy-in
                </Link>
                <Link href={`${base}/cashout`} className="btn gold desk-only">
                  Cash out
                </Link>
                <Link href={`${base}/add-player`} className="btn desk-only">
                  + Add player
                </Link>
                <Link href={`${base}/close`} className="btn desk-only">
                  Close session
                </Link>
              </>
            )}
            <Link href={`${base}/edit`} className="btn small">
              Edit
            </Link>
          </>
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

      <div className="session-cols">
        <div className="stack" style={{ gap: 18 }}>
          <div className="mob-only">{potPanel}</div>

          {!isOpen && d.warnings.length > 0 && (
            <div className="alert warn mob-only">
              <strong>{s.status === "closed_with_warnings" ? "Closed with warnings" : "Needs attention"}</strong>
              <ul>
                {d.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {isOpen && d.unconfirmedTotal > 0 && (
            <div className="alert warn mob-only">
              {d.unconfirmedTotal} item{d.unconfirmedTotal === 1 ? "" : "s"} waiting for the player to confirm. Tap the player to confirm.
            </div>
          )}

          <section className="section">
            <h2>Players · {players.length}</h2>
            {players.length === 0 ? (
              <div className="empty">No one seated yet. {isOpen && <Link href={`${base}/add-player`}>Add a player</Link>}</div>
            ) : (
              <>
                {/* Phone / iPad portrait: cards */}
                <div className="list grid-md mob-only">
                  {players.map((p, i) => (
                    <Link key={p.id} href={`${base}/players/${p.id}`} className="card pl-row">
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

                {/* Desktop / iPad landscape: table */}
                <div className="table-wrap desk-only">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Player</th>
                        <th className="r">Buy-ins</th>
                        <th className="r">Bought in</th>
                        <th className="r">Cashed out</th>
                        <th className="r">Net</th>
                        <th>Confirmed</th>
                        {isOpen && <th className="r">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {players.map((p, i) => (
                        <tr key={p.id}>
                          <td>
                            <Link href={`${base}/players/${p.id}`} className="name-cell row-link">
                              <Chip name={p.displayName} i={i} />
                              {p.displayName}
                            </Link>
                          </td>
                          <td className="r">{p.buyIns.length}</td>
                          <td className="r">{fmt(p.buyInTotal)}</td>
                          <td className="r">{p.cashOut == null ? <span className="sub-ink">playing</span> : fmt(p.cashOut)}</td>
                          <td className="r">{p.net == null ? <span className="sub-ink">—</span> : <Money cents={p.net} />}</td>
                          <td>
                            {p.unconfirmed > 0 ? (
                              <Link href={`${base}/players/${p.id}`} className="flag wait">
                                ● {p.unconfirmed} to confirm
                              </Link>
                            ) : p.buyIns.length > 0 ? (
                              <span className="flag ok">✓ All</span>
                            ) : (
                              <span className="sub-ink">—</span>
                            )}
                          </td>
                          {isOpen && (
                            <td>
                              <div className="actions">
                                {p.cashOut == null && (
                                  <Link href={`${base}/buyin?sp=${p.id}`} className="btn small outline-ink">
                                    Buy-in
                                  </Link>
                                )}
                                <Link href={`${base}/cashout?sp=${p.id}`} className="btn small outline-ink">
                                  {p.cashOut == null ? "Cash out" : "Edit out"}
                                </Link>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>Total</td>
                        <td className="r">{players.reduce((t, p) => t + p.buyIns.length, 0)}</td>
                        <td className="r">{fmt(pot.totalIn)}</td>
                        <td className="r">{fmt(pot.totalOut)}</td>
                        <td className="r">{allOut ? <Money cents={pot.totalOut - pot.totalIn} /> : ""}</td>
                        <td>{d.unconfirmedTotal > 0 ? `${d.unconfirmedTotal} pending` : ""}</td>
                        {isOpen && <td />}
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}
          </section>

          {s.notes && (
            <section className="section mob-only">
              <h2>Notes</h2>
              <div className="panel" style={{ whiteSpace: "pre-wrap" }}>
                {s.notes}
              </div>
            </section>
          )}
        </div>

        {/* Desktop side column */}
        <aside className="session-side desk-only">
          <h2>Pot</h2>
          {potPanel}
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
          {isOpen && d.warnings.length > 0 && (
            <div className="alert warn">
              <strong>Before closing</strong>
              <ul>
                {d.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {s.notes && (
            <>
              <h2>Notes</h2>
              <div className="panel" style={{ whiteSpace: "pre-wrap" }}>
                {s.notes}
              </div>
            </>
          )}
        </aside>
      </div>

      {!isOpen && (
        <form action={reopenSessionAction} style={{ maxWidth: 360 }}>
          <input type="hidden" name="id" value={id} />
          <SubmitButton className="btn block" pendingText="Reopening…">
            Reopen session
          </SubmitButton>
        </form>
      )}

      {isOpen && (
        <div className="action-bar">
          <div className="inner">
            <Link href={`${base}/buyin`} className="btn red big">
              Buy-in
            </Link>
            <Link href={`${base}/cashout`} className="btn gold big">
              Cash out
            </Link>
            <Link href={`${base}/add-player`} className="btn">
              + Add player
            </Link>
            <Link href={`${base}/close`} className="btn">
              Close session
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
