import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listSessions } from "@/lib/queries";
import { fmt } from "@/lib/money";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { Chevron, PageHead, StatusBadge } from "@/components/ui";

export const metadata = { title: "Sessions" };

type Row = Awaited<ReturnType<typeof listSessions>>[number];

function SessionTable({ rows }: { rows: Row[] }) {
  return (
    <div className="table-wrap desk-only">
      <table className="data">
        <thead>
          <tr>
            <th>Session</th>
            <th>Started</th>
            <th>Game</th>
            <th>Running</th>
            <th className="r">Players</th>
            <th className="r">Buy-ins</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td>
                <Link href={`/sessions/${s.id}`} className="row-link">
                  {s.name}
                </Link>
              </td>
              <td>{fmtDateTime(s.startedAt)}</td>
              <td>{s.gameType}</td>
              <td>{s.host ?? "—"}</td>
              <td className="r">{s.players}</td>
              <td className="r">{fmt(s.totalIn)}</td>
              <td>
                <StatusBadge status={s.status} />
                {s.unconfirmed > 0 && <span className="flag wait"> · {s.unconfirmed} unconfirmed</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function SessionsPage() {
  await requireUser();
  const sessions = await listSessions();
  const open = sessions.filter((s) => s.status === "open");
  const closed = sessions.filter((s) => s.status !== "open");

  return (
    <main className="page">
      <PageHead
        title="Sessions"
        right={
          <Link href="/sessions/new" className="btn red desk-only">
            + Start session
          </Link>
        }
      />
      <Link href="/sessions/new" className="btn red big block page-cta">
        + Start session
      </Link>

      <section className="section">
        <h2>Open</h2>
        {open.length === 0 ? (
          <div className="empty">No open sessions.</div>
        ) : (
          <>
            <div className="list grid-md mob-only">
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
            <SessionTable rows={open} />
          </>
        )}
      </section>

      <section className="section">
        <h2>Closed</h2>
        {closed.length === 0 ? (
          <div className="empty">No closed sessions yet.</div>
        ) : (
          <>
            <div className="list grid-md mob-only">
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
            <SessionTable rows={closed} />
          </>
        )}
      </section>
    </main>
  );
}
