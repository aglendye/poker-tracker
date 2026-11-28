"use client";

import Link from "next/link";
import { useState } from "react";
import { fmtSigned, tone } from "@/lib/money";
import type { BalanceRow } from "@/lib/queries";

export function PlayerList({ rows }: { rows: BalanceRow[] }) {
  const [q, setQ] = useState("");
  const n = q.trim().toLowerCase();
  const shown = n ? rows.filter((r) => r.displayName.toLowerCase().includes(n) || r.fullName.toLowerCase().includes(n)) : rows;
  return (
    <div className="stack">
      <label className="field" style={{ maxWidth: 420 }}>
        <span className="sr-only">Search players</span>
        <input type="search" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </label>
      {rows.length === 0 ? (
        <div className="empty">No players yet. Add your regulars.</div>
      ) : shown.length === 0 ? (
        <div className="empty">No match.</div>
      ) : (
        <>
          <div className="list grid-md mob-only">
            {shown.map((p, i) => (
              <Link key={p.id} href={`/players/${p.id}`} className="card">
                <span className={`chip c${(i % 5) + 1}`} aria-hidden="true">
                  {p.displayName.charAt(0).toUpperCase()}
                </span>
                <div className="grow">
                  <div className="name">
                    {p.displayName}
                    {p.isBank && <span className="badge closed" style={{ marginLeft: 8 }}>Bank</span>}
                  </div>
                  {p.fullName !== p.displayName && <div className="meta">{p.fullName}</div>}
                </div>
                <span className={`money ${tone(p.balance)}`}>{fmtSigned(p.balance)}</span>
              </Link>
            ))}
          </div>
          <div className="table-wrap desk-only">
            <table className="data">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Full name</th>
                  <th className="r">Balance</th>
                  <th className="r" />
                </tr>
              </thead>
              <tbody>
                {shown.map((p, i) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/players/${p.id}`} className="name-cell row-link">
                        <span className={`chip c${(i % 5) + 1}`} aria-hidden="true">
                          {p.displayName.charAt(0).toUpperCase()}
                        </span>
                        {p.displayName}
                        {p.isBank && <span className="badge closed">Bank</span>}
                      </Link>
                    </td>
                    <td className="sub-ink">{p.fullName}</td>
                    <td className="r">
                      <span className={`money ${tone(p.balance)}`}>{fmtSigned(p.balance)}</span>
                    </td>
                    <td>
                      <div className="actions">
                        <Link href={`/players/${p.id}/pay`} className="btn small outline-ink">
                          Record payment
                        </Link>
                        <Link href={`/players/${p.id}/edit`} className="btn small outline-ink">
                          Edit
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
