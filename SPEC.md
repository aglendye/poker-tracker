# TAJ Poker — Specification

(Originally "Poker Tracker"; renamed to TAJ Poker on 2026-11-28.)

A private, login-only web app for a small group of admins to run home poker games: track players, sessions, buy-ins, cash-outs, and a running balance per player against a single bank.

Status: v1 built and deployed 2026-11-28 (see §8). Visual design: Felt Room (§7).

---

## 1. Context and core concepts

- **Admins** (`users`) are the only people with logins. There are a few of them, all equal. They host games. There is no public sign-up; admins create other admins.
- **Players** (`player`) are everyone who plays, admins included. Players never log in. An admin who plays has a separate `player` row, deliberately **not linked** to their `users` row.
- **The bank** is a single global entity: the same person always collects and pays out the money. Every debt is between a player and the bank. There are no player-to-player debts.
- **Sessions** are individual games. Several sessions can be open at once, each run by a different admin. Only one person enters data for a given session.
- **Balances run across sessions.** Each player has one running balance against the bank. Payments go against that balance, not against a session.

### Money rules
- All money is stored as **integer cents**.
- Every buy-in is a debt to the bank. Any money that actually changes hands, at the table or later, is recorded as a **payment**.
- Session net for a player = `cash_out − Σ buy-ins`.
- Player balance (positive = bank owes the player, negative = player owes the bank):
  `balance = Σ session nets + Σ payments to bank − Σ payouts from bank`
- If the banker also plays, their player row is marked as the bank's (`app_settings.bank_player_id`). It is left out of the "who owes / who is owed" views, because their money is the bank's money.

---

## 2. Data model (Postgres)

Conventions on every table: `id uuid pk default gen_random_uuid()`, `created_by uuid → users.id`, `created_at timestamptz default now()`, `updated_by uuid → users.id`, `updated_at timestamptz`, `active boolean default true`. Records are **never hard-deleted**; "delete" sets `active = false`, and every query filters on `active` by default.

### users (admins)
| column | type | notes |
|---|---|---|
| username | varchar | unique, case-insensitive (citext or lower() unique index) |
| password_hash | varchar | argon2id |
| failed_login_count | int | default 0 |
| locked_until | timestamptz | null unless locked |
| last_login_at | timestamptz | |

### player
| column | type | notes |
|---|---|---|
| full_name | varchar | required |
| display_name | varchar | required |
| phone | varchar | nullable |
| venmo_handle | varchar | nullable |
| zelle_handle | varchar | nullable |
| cashapp_handle | varchar | nullable |
| notes | text | nullable |

Unique index on `(lower(full_name), lower(display_name))` across active players.

### game_type
| column | type | notes |
|---|---|---|
| name | varchar | unique; admin-managed lookup (e.g. NLHE, PLO, Dealer's Choice) |

### session
| column | type | notes |
|---|---|---|
| session_name | varchar | required |
| game_type_id | uuid → game_type | required |
| small_blind_cents | int | |
| big_blind_cents | int | |
| started_at | timestamptz | required (replaces session_start_date) |
| ended_at | timestamptz | set on close |
| status | enum `open` \| `closed` \| `closed_with_warnings` | default `open` |
| host_user_id | uuid → users | the admin running it; shown as "Running: <name>" |
| notes | text | |

### session_player
| column | type | notes |
|---|---|---|
| session_id | uuid → session | |
| player_id | uuid → player | unique (session_id, player_id) among active rows |
| cash_out_cents | int | null until the player cashes out |
| cashed_out_at | timestamptz | |
| cash_out_acknowledged_at | timestamptz | set when the player taps "I confirm" |

### session_player_buy_in
| column | type | notes |
|---|---|---|
| session_player_id | uuid → session_player | |
| buy_in_amount_cents | int | > 0 |
| acknowledged_at | timestamptz | replaces the `signature` boolean |

Your original `buy_in_type` and `buy_in_type` table are **removed**: payment method lives on payments.

### payment
| column | type | notes |
|---|---|---|
| player_id | uuid → player | |
| direction | enum `to_bank` \| `from_bank` | |
| amount_cents | int | > 0 |
| method | enum `cash` \| `venmo` \| `zelle` \| `cashapp` \| `other` | |
| paid_at | date | default today |
| note | text | |

### app_settings (single row)
| column | type | notes |
|---|---|---|
| bank_player_id | uuid → player | nullable; the banker's own player row |

### Derived (views or queries, not stored)
- `session_player_net` = cash_out − Σ active buy-ins (null while not cashed out)
- `player_balance` = per the formula in §1
- Session warnings: pot mismatch (Σ cash-outs ≠ Σ buy-ins), unacknowledged buy-ins or cash-outs, players not yet cashed out

---

## 3. Functional requirements

### 3.1 Authentication and security
- Username and password only. Passwords are hashed with argon2id.
- Rate-limit login attempts. Lock the account temporarily after repeated failures (e.g. 5 failures → 15-minute lock).
- Sessions use httpOnly, Secure, SameSite=Lax cookies, server-side validated.
- **No sign-up route.** An admin creates other admins and can deactivate them. Admins can change their own password.
- Every page and API route requires auth except `/login`. Use CSRF protection on mutations.
- The first admin is created with a seed script or CLI command.

### 3.2 Players
- Create, edit, deactivate. Full name and display name are required, and the pair is unique.
- Player page: current balance, a ledger (each session net and each payment in date order with a running balance), and record-payment buttons. **No stats or charts.**

### 3.3 Sessions (game-night flow)
- Start a session: name, game type, blinds, start time (default now), notes. The host defaults to the current admin.
- Add players at **any time** while the session is open, with search by name and quick-add of a new player.
- **Buy-in:** enter an amount, then hand the phone to the player, who sees a full-screen card ("Ryan — buy-in #2 — $50") and taps **I confirm**, which sets `acknowledged_at`. Unconfirmed buy-ins are visibly marked.
- **Cash-out:** any player can cash out individually whenever they leave. They confirm with the same tap card ("Ryan — cashing out $135").
- **Close session:** allowed whenever the host chooses. If there is a pot mismatch, unacknowledged items, or players not cashed out, show the warnings with amounts ("pot is $15 short", "2 unconfirmed"). Closing anyway sets status `closed_with_warnings`, and the session keeps a visible badge.
- Closed sessions can be reopened or edited by any admin.
- Multiple sessions can be open at once. There is no live sync and no hard locking; "Running: <admin>" is informational.

### 3.4 Editing
- Any admin can edit any record; `updated_by`/`updated_at` is the audit.
- **Guard:** if an edit changes the amount of an acknowledged buy-in or cash-out, clear its acknowledgement so the player must re-confirm. Edits to non-amount fields leave the acknowledgement in place.

### 3.5 Payments
- Plain form: player, direction (paid the bank / paid out by the bank), amount, method, date, note.
- Pre-fill the direction and amount from the player's current balance; the amount can be changed for partial payments.
- (Later, not v1: Venmo/Cash App deep links.)

### 3.6 Settings
- Manage game types.
- Manage admins (create, deactivate, reset password).
- Set which player row is the bank's.

---

## 4. Screens

1. **Login**
2. **Dashboard (home):** open sessions (with "Running: X" and quick resume), a "Start session" button, total outstanding (owed to the bank and owed by the bank), the bank's net position, and the top debtors and creditors (each linking to the full balances list).
3. **Balances:** all players with a non-zero balance, sorted, with record-payment buttons.
4. **Sessions list:** open sessions first, then closed sessions with status badges.
5. **Session (live):** player list with buy-in total, count, cash-out, net and confirmation state. Big buttons for Add player, Buy-in, Cash-out and Close. A pot summary (Σ buy-ins, Σ cash-outs, difference).
6. **Confirm card:** full-screen, high-contrast, single big "I confirm" button, for handing the phone across the table.
7. **Players list** and **player page** (balance, ledger, payments).
8. **Record payment** (sheet or modal).
9. **Settings** (game types, admins, bank player).

### UX principles
- Phone-first; tap targets of at least 44px; works one-handed at a card table in low light.
- Money is always shown as $ with sign and colour (owed vs owed-to). Inputs accept dollars and are stored as cents.
- Session actions take as few taps as possible: a buy-in is amount → hand over → confirm.

---

## 5. Tech stack

- **Next.js** (App Router, TypeScript), deployed on **Vercel**.
- **Neon Postgres**. A typed ORM with migrations (Drizzle recommended).
- Server actions or route handlers for mutations, validated with zod.
- Auth implemented in-app (argon2id, DB-backed sessions table) rather than a third-party identity provider, to match the username/password requirement.
- Free tiers on both are sufficient.
- Codebase lives in the `Poker Tracker` folder on Adam's Desktop.

---

## 6. Out of scope for v1
- Player logins or player-facing views
- Stats, charts, leaderboards
- Payment deep links or requests
- Live multi-device sync
- 2FA, passkeys, OAuth
- Per-session banks or player-to-player debts

---

## 7. Visual design (decided)
Adam chose **A · Felt Room** from three mock directions (Felt Room, Night Ledger, Daylight): dark felt-green background, cream player cards, red/gold chip-coloured buttons, Fraunces serif headings over Inter. Money on felt uses mint (+) / coral (−); on cream, deep green / deep red, always with a sign.

---

## 8. Build and deployment (v1)
- **Live:** https://taj-poker.vercel.app (also https://poker-tracker-cyan-phi.vercel.app; Vercel project `poker-tracker`, auto-deploys from `main`).
- **Code:** GitHub `aglendye/poker-tracker` (private); copy in the Desktop `Poker Tracker` folder.
- **Database:** Neon project `poker-tracker` (`damp-feather-99302403`), schema from `drizzle/0000_init.sql`.
- **First admin:** one-time `/setup?token=…` screen (token in Vercel env `SETUP_TOKEN`); 404 once any admin exists.
- **Installable:** web app manifest + Apple touch icon; Add to Home Screen on iPhone/iPad.
- Implementation choices beyond the spec: per-IP login throttle (20 failures / 15 min) on top of per-account lockout; editing a closed session re-derives `closed` vs `closed_with_warnings`; cash-out of the last player pre-fills the pot remainder; "Undo cash-out" for players who return to the table.
