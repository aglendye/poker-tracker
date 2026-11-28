import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "./db";

export const SESSION_COOKIE = "pt_session";
const SESSION_DAYS = 30;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const IP_WINDOW_MINUTES = 15;
const IP_MAX_FAILS = 20;
export const MIN_PASSWORD = 10;

// argon2id (algorithm 2) with OWASP-recommended parameters.
const ARGON = { algorithm: 2 as const, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export function hashPassword(pw: string) {
  return hash(pw, ARGON);
}

let dummyHash: Promise<string> | null = null;
async function verifyPassword(hashed: string | null, pw: string) {
  if (!hashed) {
    // Spend the same time when the user doesn't exist, so usernames can't be probed.
    dummyHash ??= hashPassword("not-a-real-password-" + randomBytes(8).toString("hex"));
    await verify(await dummyHash, pw).catch(() => false);
    return false;
  }
  return verify(hashed, pw).catch(() => false);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export type CurrentUser = { id: string; username: string };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ id: schema.users.id, username: schema.users.username })
    .from(schema.authSession)
    .innerJoin(schema.users, eq(schema.users.id, schema.authSession.userId))
    .where(
      and(
        eq(schema.authSession.tokenHash, sha256(token)),
        gt(schema.authSession.expiresAt, new Date()),
        eq(schema.users.active, true),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
});

export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  return u;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.insert(schema.authSession).values({ userId, tokenHash: sha256(token), expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.authSession).where(eq(schema.authSession.tokenHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}

export async function revokeUserSessions(userId: string) {
  await db.delete(schema.authSession).where(eq(schema.authSession.userId, userId));
}

async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}

export async function attemptLogin(usernameRaw: string, password: string): Promise<{ error?: string }> {
  const username = usernameRaw.trim().slice(0, 64);
  const ip = await clientIp();
  const generic = { error: "Wrong username or password." };

  const [{ fails }] = await db
    .select({ fails: sql<number>`count(*)::int` })
    .from(schema.loginAttempt)
    .where(
      and(
        eq(schema.loginAttempt.ip, ip),
        eq(schema.loginAttempt.success, false),
        gt(schema.loginAttempt.at, sql`now() - make_interval(mins => ${IP_WINDOW_MINUTES})`),
      ),
    );
  if (fails >= IP_MAX_FAILS) return { error: "Too many attempts from this device. Try again in 15 minutes." };

  const [user] = await db
    .select()
    .from(schema.users)
    .where(and(sql`lower(${schema.users.username}) = lower(${username})`, eq(schema.users.active, true)))
    .limit(1);

  const record = (success: boolean) => db.insert(schema.loginAttempt).values({ ip, username, success });

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    await verifyPassword(null, password);
    await record(false);
    const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: `Too many failed attempts. This account is locked for ${mins} more minute${mins === 1 ? "" : "s"}.` };
  }

  const ok = await verifyPassword(user?.passwordHash ?? null, password);
  if (!user || !ok) {
    await record(false);
    if (user) {
      const count = user.failedLoginCount + 1;
      await db
        .update(schema.users)
        .set(
          count >= MAX_FAILS
            ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60000) }
            : { failedLoginCount: count },
        )
        .where(eq(schema.users.id, user.id));
    }
    return generic;
  }

  await record(true);
  await db
    .update(schema.users)
    .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() })
    .where(eq(schema.users.id, user.id));
  await createSession(user.id);
  return {};
}
