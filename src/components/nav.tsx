"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions";

const tabs = [
  { href: "/", label: "Home", d: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/sessions", label: "Sessions", d: "M4 5h16v14H4zM4 9h16M9 5v14" },
  { href: "/players", label: "Players", d: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 20v-1a4 4 0 0 0-3-3.87M15.5 4.13a3.5 3.5 0 0 1 0 6.75" },
  { href: "/balances", label: "Balances", d: "M12 3v18M17 7.5C17 5.6 14.8 4.5 12 4.5S7 5.6 7 7.5 9.2 10.4 12 11s5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3" },
  { href: "/settings", label: "Settings", d: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** Phone and iPad-portrait navigation: bottom tab bar. */
export function TabBar() {
  const isActive = useActive();
  return (
    <div className="tabbar">
      <nav aria-label="Main">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={isActive(t.href) ? "active" : ""} aria-current={isActive(t.href) ? "page" : undefined}>
            <Icon d={t.d} />
            <span>{t.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Desktop and iPad-landscape navigation: left sidebar. */
export function Sidebar({ username }: { username: string }) {
  const isActive = useActive();
  return (
    <aside className="sidebar">
      <Link href="/" className="sidebar-brand">
        <span className="brand-mark small" aria-hidden="true">♠</span>
        <span>Poker Tracker</span>
      </Link>
      <Link href="/sessions/new" className="btn red block sidebar-cta">
        + Start session
      </Link>
      <nav aria-label="Main" className="sidebar-nav">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} className={isActive(t.href) ? "active" : ""} aria-current={isActive(t.href) ? "page" : undefined}>
            <Icon d={t.d} />
            {t.label}
          </Link>
        ))}
      </nav>
      <div className="sidebar-foot">
        <span className="sidebar-user">
          <span className="avatar" aria-hidden="true">{username.charAt(0).toUpperCase()}</span>
          {username}
        </span>
        <form action={logoutAction}>
          <button type="submit" className="btn ghost small">
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
