# Poker Tracker

Private, login-only app for running home poker games: players, sessions, buy-ins, cash-outs, and each player's running balance against the bank. Spec: [SPEC.md](SPEC.md).

**Stack:** Next.js 16 (App Router, TypeScript) on Vercel · Neon Postgres · Drizzle ORM · zod · argon2id auth.

## Install on a phone or iPad

Open the site in Safari → Share → **Add to Home Screen**. It launches full-screen like an app (Android/Chrome: menu → Install app).

## First admin

The first admin is created on a one-time screen, so nobody else ever handles the password:

```
https://<your-site>/setup?token=<SETUP_TOKEN>&u=adam
```

`SETUP_TOKEN` is set in the Vercel project's environment variables. The page returns 404 once any admin exists. After that, admins create other admins in **Settings**.

## Environment

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Neon pooled connection string. A `localhost` URL switches to a plain Postgres driver for local development. |
| `SETUP_TOKEN` | Unlocks `/setup` while no admins exist. |
| `APP_TZ` | Time zone for displayed dates (default `America/New_York`). |

## Local development

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL (or: npx vercel env pull .env.local)
npm run dev
```

## Database changes

Schema lives in `src/lib/schema.ts`. After changing it:

```bash
npm run db:generate              # writes a new SQL file to drizzle/
npx drizzle-kit migrate          # applies it to DATABASE_URL
```

## How the money works

- All amounts are integer cents.
- Session net = cash-out − buy-ins (only once the player has cashed out).
- Balance = Σ session nets + payments to the bank − payouts from the bank. Positive means the bank owes the player.
- The banker's own player row (Settings → The bank) is left out of the who-owes lists.
- Changing the amount of a confirmed buy-in or cash-out clears the confirmation, so the player re-confirms.
- Nothing is hard-deleted; "delete" sets `active = false`.

## Security

- Passwords hashed with argon2id; 5 failed logins lock an account for 15 minutes; 20 failures from one IP in 15 minutes are blocked.
- Sessions are random tokens in httpOnly, Secure, SameSite=Lax cookies; only a SHA-256 of the token is stored.
- All mutations are Next.js Server Actions (built-in Origin check against CSRF) and re-check the session server-side.
