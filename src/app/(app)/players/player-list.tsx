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
      <label className="field">
        <span className="sr-only">Search players</span>
        <input type="search" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </label>
      {rows.length === 0 ? (
        <div className="empty">No players yet. Add your regulars.</div>
      ) : shown.length === 0 ? (
        <div className="empty">No match.</div>
      ) : (
        <div className="list">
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
      )}
    </div>
  );
}
