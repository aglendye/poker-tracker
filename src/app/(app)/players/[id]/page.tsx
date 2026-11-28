import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getBankPlayerId, getPlayerBalance, getPlayerLedger } from "@/lib/queries";
import { fmt, fmtSigned } from "@/lib/money";
import { fmtDate } from "@/lib/format";
import { Money, PageHead, balanceLabel } from "@/components/ui";

export const metadata = { title: "Player" };

export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [p] = await db
    .select()
    .from(schema.player)
    .where(and(eq(schema.player.id, id), eq(schema.player.active, true)))
    .limit(1)
    .catch(() => []);
  if (!p) notFound();
  const [balance, ledger, bankId] = await Promise.all([getPlayerBalance(id), getPlayerLedger(id), getBankPlayerId()]);

  const handles = [
    p.venmoHandle && `Venmo ${p.venmoHandle}`,
    p.cashappHandle && `Cash App ${p.cashappHandle}`,
    p.zelleHandle && `Zelle ${p.zelleHandle}`,
    p.phone && p.phone,
  ].filter(Boolean);

  return (
    <main className="page">
      <PageHead
        back="/players"
        title={p.displayName}
        right={
          <Link href={`/players/${id}/edit`} className="btn small">
            Edit
          </Link>
        }
        sub={
          <>
            {p.fullName !== p.displayName && <div>{p.fullName}</div>}
            {handles.length > 0 && <div>{handles.join(" · ")}</div>}
            {bankId === id && <div>This is the bank’s own player.</div>}
          </>
        }
      />

      <div className="split">
      <aside className="stack">
      <div className="panel gold" style={{ textAlign: "center" }}>
        <div className="sub">{balance === 0 ? "All square" : balance > 0 ? "The bank owes them" : "They owe the bank"}</div>
        <div style={{ fontSize: 44, marginTop: 4 }}>
          <Money cents={balance} />
        </div>
      </div>

      <div className="grid2">
        <Link href={`/players/${id}/pay?direction=to_bank`} className={`btn big ${balance < 0 ? "gold" : ""}`}>
          They paid the bank
        </Link>
        <Link href={`/players/${id}/pay?direction=from_bank`} className={`btn big ${balance > 0 ? "gold" : ""}`}>
          Bank paid them
        </Link>
      </div>
      </aside>
      <div className="stack" style={{ gap: 18 }}>

      <section className="section">
        <h2>Ledger</h2>
        {ledger.length === 0 ? (
          <div className="empty">No sessions or payments yet.</div>
        ) : (
          <div className="ledger">
            {ledger.map((e) => (
              <Link key={e.key} href={e.href}>
                <span className="l-title">{e.label}</span>
                <Money cents={e.amount} />
                <span className="l-meta">
                  {fmtDate(e.date)} · {e.detail}
                </span>
                <span className="l-run">bal {fmtSigned(e.running)}</span>
              </Link>
            ))}
          </div>
        )}
        {ledger.length > 0 && (
          <div className="sub">
            Balance {balanceLabel(balance)} {balance !== 0 && fmt(Math.abs(balance))}. Newest first; “bal” is the running balance after each line.
          </div>
        )}
      </section>

      {p.notes && (
        <section className="section">
          <h2>Notes</h2>
          <div className="panel" style={{ whiteSpace: "pre-wrap" }}>
            {p.notes}
          </div>
        </section>
      )}
      </div>
      </div>
    </main>
  );
}
