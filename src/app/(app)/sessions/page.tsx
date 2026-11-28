import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listSessions } from "@/lib/queries";
import { fmt } from "@/lib/money";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { Chevron, StatusBadge } from "@/components/ui";

export const metadata = { title: "Sessions" };

export default async function SessionsPage() {
  await requireUser();
  const sessions = await listSessions();
  const open = sessions.filter((s) => s.status === "open");
  const closed = sessions.filter((s) => s.status !== "open");

  return (
    <main className="page">
      <header className="page-head">
        <h1>Sessions</h1>
      </header>
      <Link href="/sessions/new" className="btn red big block">
        + Start session
      </Link>

      <section className="section">
        <h2>Open</h2>
        {open.length === 0 ? (
          <div className="empty">No open sessions.</div>
        ) : (
          <div className="list">
            {open.map((s) => (
              <Link key={s.id} href={`/sessions/${s.id}`} className="card">
                <div className="grow">
                  <div className="row between">
                    <span className="name">{s.name}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="meta">
                    Running: {s.host ?? "—"} · {s.gameType} · {s.players} players · {fmt(s.totalIn)} in
                  </div>
                  <div className="meta">
                    Started {fmtDateTime(s.startedAt)}
                    {s.unconfirmed > 0 && <span className="flag wait"> · {s.unconfirmed} unconfirmed</span>}
                  </div>
                </div>
                <Chevron />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="section">
        <h2>Closed</h2>
        {closed.length === 0 ? (
          <div className="empty">No closed sessions yet.</div>
        ) : (
          <div className="list">
            {closed.map((s) => (
              <Link key={s.id} href={`/sessions/${s.id}`} className="card">
                <div className="grow">
                  <div className="name">{s.name}</div>
                  <div className="meta">
                    {fmtDate(s.startedAt)} · {s.gameType} · {s.players} players · {fmt(s.totalIn)} in
                  </div>
                  <div style={{ marginTop: 4 }}>
                    <StatusBadge status={s.status} />
                  </div>
                </div>
                <Chevron />
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
