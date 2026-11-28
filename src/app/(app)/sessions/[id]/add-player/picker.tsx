"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { addPlayerToSessionAction } from "@/app/actions";

function SeatButton({ name, initial, i }: { name: string; initial: string; i: number }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="card" style={{ width: "100%", border: 0, font: "inherit", textAlign: "left", cursor: "pointer" }} disabled={pending}>
      <span className={`chip c${(i % 5) + 1}`} aria-hidden="true">
        {initial}
      </span>
      <span className="grow name">{name}</span>
      <span className="btn gold small" aria-hidden="true">
        {pending ? "Seating…" : "Seat"}
      </span>
    </button>
  );
}

export function PlayerPicker({ sessionId, players }: { sessionId: string; players: { id: string; displayName: string; fullName: string }[] }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? players.filter((p) => p.displayName.toLowerCase().includes(needle) || p.fullName.toLowerCase().includes(needle))
    : players;
  return (
    <div className="stack">
      <label className="field">
        <span className="sr-only">Search players</span>
        <input type="search" placeholder="Search by name" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
      </label>
      {players.length === 0 ? (
        <div className="empty">Everyone you know is already seated. Add someone new below.</div>
      ) : shown.length === 0 ? (
        <div className="empty">No match for “{q}”. Add them as a new player below.</div>
      ) : (
        <div className="list">
          {shown.map((p, i) => (
            <form key={p.id} action={addPlayerToSessionAction}>
              <input type="hidden" name="sessionId" value={sessionId} />
              <input type="hidden" name="playerId" value={p.id} />
              <SeatButton name={p.displayName === p.fullName ? p.displayName : `${p.displayName} · ${p.fullName}`} initial={p.displayName.charAt(0).toUpperCase()} i={i} />
            </form>
          ))}
        </div>
      )}
    </div>
  );
}
