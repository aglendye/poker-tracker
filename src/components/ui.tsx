import Link from "next/link";
import type { ReactNode } from "react";
import { fmt, fmtSigned, tone } from "@/lib/money";

export function Money({ cents, signed = true, className = "" }: { cents: number; signed?: boolean; className?: string }) {
  return <span className={`money ${tone(cents)} ${className}`}>{signed ? fmtSigned(cents) : fmt(cents)}</span>;
}

export function Chip({ name, i = 0 }: { name: string; i?: number }) {
  return (
    <span className={`chip c${(i % 5) + 1}`} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function BackLink({ href, label = "Back" }: { href: string; label?: string }) {
  return (
    <Link href={href} className="icon-btn" aria-label={label}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </Link>
  );
}

export function Chevron() {
  return (
    <svg className="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function StatusBadge({ status }: { status: "open" | "closed" | "closed_with_warnings" }) {
  if (status === "open") return <span className="badge open">Open</span>;
  if (status === "closed_with_warnings") return <span className="badge warn">⚠ Closed with warnings</span>;
  return <span className="badge closed">Closed</span>;
}

/** Phone: back + actions on top, title below. Desktop: back · title · actions on one row. */
export function PageHead({ back, title, sub, right }: { back?: string; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="page-head ph">
      {back && (
        <div className="ph-back">
          <BackLink href={back} />
        </div>
      )}
      <div className="ph-title">
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {right && <div className="ph-right">{right}</div>}
    </header>
  );
}

/** Balance wording: positive = bank owes the player. */
export function balanceLabel(cents: number) {
  if (cents > 0) return "bank owes";
  if (cents < 0) return "owes bank";
  return "settled";
}
