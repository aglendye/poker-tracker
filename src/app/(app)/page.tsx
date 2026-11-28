import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getBalances, listSessions, summarizeBalances } from "@/lib/queries";
import { fmt } from "@/lib/money";
import { fmtDateTime } from "@/lib/format";
import { Chevron, Chip, Money } from "@/components/ui";

export const metadata = { title: "Home" };

export default async function Dashboard() {
  const me = await requireUser();
  const [sessions, balances] = await Promise.all([listSessions(), getBalances()]);
  const open = sessions.filter((s) => s.status === "open");
  const sum = summarizeBalances(balances);

  const people = (rows: typeof sum.debtors, offset: number, empty: string) =>
    rows.length === 0 ? (
      <div className="empty">{empty}</div>
    ) : (
      <div className="list">
        {rows.slice(0, 5).map((p, i) => (
          <Link key={p.id} href={`/players/${p.id}`} className="card">
            <Chip name={p.displayName} i={i + offset} />
            <span className="grow name">{p.displayName}</span>
            <Money cents={p.balance} />
            <Chevron />
          </Link>
        ))}
      </div>
    );

  return (
    <main className="page">
      <header className="page-head">
        <div className="row between mob-only">
          <span className="brand-mark" aria-hidden="true">♠</span>
          <span className="sub">Signed in as {me.username}</span>
        </div>
        <h1>Tonight’s table</h1>
      </header>

      <Link href="/sessions/new" className="btn red big block page-cta">
        + Start session
      </Link>

      <div className="dash stack" style={{ gap: 22 }}>
        <section className="section">
          <h2>Open sessions</h2>
          {open.length === 0 ? (
            <div className="empty">
              No games running. <Link href="/sessions/new" className="desk-only" style={{ display: "inline" }}>Start one</Link>
            </div>
          ) : (
            <div className="list">
              {open.map((s) => (
                <Link key={s.id} href={`/sessions/${s.id}`} className="card">
                  <div className="grow">
                    <div className="name">{s.name}</div>
                    <div className="meta">
                      Running: {s.host ?? "—"} · {s.players} player{s.players === 1 ? "" : "s"} · {fmt(s.totalIn)} in
                      {s.unconfirmed > 0 && <span className="flag wait"> · {s.unconfirmed} unconfirmed</span>}
                    </div>
                    <div className="meta">Started {fmtDateTime(s.startedAt)}</div>
                  </div>
                  <span className="btn gold small" aria-hidden="true">
                    Resume
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="section">
          <h2>The bank</h2>
          <div className="panel gold grid3 bank-stack">
            <div className="stat">
              <span className="label">Owed to bank</span>
              <span className="value">{fmt(sum.owedToBank)}</span>
            </div>
            <div className="stat">
              <span className="label">Bank owes</span>
              <span className="value">{fmt(sum.owedByBank)}</span>
            </div>
            <div className="stat">
              <span className="label">Net position</span>
              <span className="value">
                <Money cents={sum.bankNet} />
              </span>
            </div>
          </div>
        </section>

        <div className="two-col stack full">
          <section className="section">
            <div className="section-head">
              <h2>Owes the bank</h2>
              <Link href="/balances">All balances</Link>
            </div>
            {people(sum.debtors, 0, "Nobody owes the bank.")}
          </section>
          <section className="section">
            <div className="section-head">
              <h2>Bank owes</h2>
              <Link href="/balances">All balances</Link>
            </div>
            {people(sum.creditors, 2, "The bank doesn’t owe anyone.")}
          </section>
        </div>
      </div>
    </main>
  );
}
