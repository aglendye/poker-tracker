"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import {
  attemptLogin,
  createSession,
  destroySession,
  hashPassword,
  MIN_PASSWORD,
  requireUser,
  revokeUserSessions,
} from "@/lib/auth";
import { verify } from "@node-rs/argon2";
import { parseDollars } from "@/lib/money";
import { getSessionDetail } from "@/lib/queries";
import { todayISO } from "@/lib/format";

const { users, player, gameType, session, sessionPlayer, sessionPlayerBuyIn, payment, appSettings } = schema;

export type ActionState = { error?: string; ok?: string } | undefined;

const uuid = z.string().uuid();
const str = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string).trim() : "");
const opt = (fd: FormData, k: string) => str(fd, k) || null;
const touch = (userId: string) => ({ updatedBy: userId, updatedAt: new Date() });
const refresh = () => revalidatePath("/", "layout");

function isUniqueViolation(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.code === "23505" || err?.cause?.code === "23505";
}

/** Only allow same-site relative return paths. */
function safeReturn(v: string, fallback: string) {
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}

// ───────────────────────────── Auth ─────────────────────────────

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const username = str(fd, "username");
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  if (!username || !password) return { error: "Enter your username and password." };
  const res = await attemptLogin(username, password);
  if (res.error) return { error: res.error };
  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function setupAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const expected = process.env.SETUP_TOKEN;
  if (!expected || str(fd, "token") !== expected) return { error: "This setup link isn't valid." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users);
  if (n > 0) return { error: "Setup is already done. Sign in instead." };

  const username = str(fd, "username");
  const password = (fd.get("password") as string) ?? "";
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(username)) return { error: "Username: 2–64 letters, numbers, dot, dash or underscore." };
  if (password.length < MIN_PASSWORD) return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
  if (password !== fd.get("confirm")) return { error: "Passwords don't match." };

  const [u] = await db.insert(users).values({ username, passwordHash: await hashPassword(password) }).returning();
  await db.insert(gameType).values(
    ["No-Limit Hold'em", "Pot-Limit Omaha", "Dealer's Choice"].map((name) => ({ name, createdBy: u.id })),
  );
  await db.insert(appSettings).values({ id: 1 }).onConflictDoNothing();
  await createSession(u.id);
  redirect("/");
}

// ───────────────────────────── Players ─────────────────────────────

const playerFields = (fd: FormData) => ({
  fullName: str(fd, "fullName").slice(0, 120),
  displayName: str(fd, "displayName").slice(0, 60),
  phone: opt(fd, "phone"),
  venmoHandle: opt(fd, "venmoHandle"),
  zelleHandle: opt(fd, "zelleHandle"),
  cashappHandle: opt(fd, "cashappHandle"),
  notes: opt(fd, "notes"),
});

export async function createPlayerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const f = playerFields(fd);
  if (!f.displayName) return { error: "Display name is required." };
  if (!f.fullName) f.fullName = f.displayName;
  let id: string;
  try {
    [{ id }] = await db.insert(player).values({ ...f, createdBy: me.id }).returning({ id: player.id });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "A player with that full name and display name already exists." };
    throw e;
  }
  // Quick-add from a live session: also seat them.
  const sessionId = str(fd, "sessionId");
  if (sessionId && uuid.safeParse(sessionId).success) {
    await db.insert(sessionPlayer).values({ sessionId, playerId: id, createdBy: me.id });
    refresh();
    redirect(`/sessions/${sessionId}`);
  }
  refresh();
  redirect(`/players/${id}`);
}

export async function updatePlayerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const f = playerFields(fd);
  if (!f.displayName || !f.fullName) return { error: "Full name and display name are required." };
  try {
    await db.update(player).set({ ...f, ...touch(me.id) }).where(eq(player.id, id));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "A player with that full name and display name already exists." };
    throw e;
  }
  refresh();
  redirect(`/players/${id}`);
}

export async function deactivatePlayerAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  await db.update(player).set({ active: false, ...touch(me.id) }).where(eq(player.id, id));
  refresh();
  redirect("/players");
}

// ───────────────────────────── Sessions ─────────────────────────────

function sessionFields(fd: FormData) {
  const sb = str(fd, "smallBlind") ? parseDollars(fd.get("smallBlind")) : null;
  const bb = str(fd, "bigBlind") ? parseDollars(fd.get("bigBlind")) : null;
  const startedIso = str(fd, "startedAt");
  const startedAt = startedIso ? new Date(startedIso) : new Date();
  return {
    sessionName: str(fd, "sessionName").slice(0, 120),
    gameTypeId: str(fd, "gameTypeId"),
    smallBlindCents: sb,
    bigBlindCents: bb,
    startedAt,
    notes: opt(fd, "notes"),
    badBlind: (str(fd, "smallBlind") && sb == null) || (str(fd, "bigBlind") && bb == null),
  };
}

export async function createSessionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const { badBlind, ...f } = sessionFields(fd);
  if (!f.sessionName) return { error: "Give the session a name." };
  if (!uuid.safeParse(f.gameTypeId).success) return { error: "Pick a game type." };
  if (badBlind) return { error: "Blinds should be dollar amounts, like 0.25." };
  if (isNaN(f.startedAt.getTime())) return { error: "Start time isn't valid." };
  const [s] = await db
    .insert(session)
    .values({ ...f, hostUserId: me.id, createdBy: me.id })
    .returning({ id: session.id });
  refresh();
  redirect(`/sessions/${s.id}`);
}

export async function updateSessionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const { badBlind, ...f } = sessionFields(fd);
  if (!f.sessionName) return { error: "Give the session a name." };
  if (!uuid.safeParse(f.gameTypeId).success) return { error: "Pick a game type." };
  if (badBlind) return { error: "Blinds should be dollar amounts, like 0.25." };
  if (isNaN(f.startedAt.getTime())) return { error: "Start time isn't valid." };
  const host = str(fd, "hostUserId");
  await db
    .update(session)
    .set({ ...f, hostUserId: uuid.safeParse(host).success ? host : me.id, ...touch(me.id) })
    .where(eq(session.id, id));
  refresh();
  redirect(`/sessions/${id}`);
}

export async function deactivateSessionAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  await db.update(session).set({ active: false, ...touch(me.id) }).where(eq(session.id, id));
  refresh();
  redirect("/sessions");
}

export async function addPlayerToSessionAction(fd: FormData) {
  const me = await requireUser();
  const sessionId = uuid.parse(str(fd, "sessionId"));
  const playerId = uuid.parse(str(fd, "playerId"));
  try {
    await db.insert(sessionPlayer).values({ sessionId, playerId, createdBy: me.id });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e; // already seated: fine
  }
  refresh();
  redirect(`/sessions/${sessionId}`);
}

export async function removeSessionPlayerAction(fd: FormData) {
  const me = await requireUser();
  const spId = uuid.parse(str(fd, "spId"));
  const [sp] = await db
    .update(sessionPlayer)
    .set({ active: false, ...touch(me.id) })
    .where(eq(sessionPlayer.id, spId))
    .returning({ sessionId: sessionPlayer.sessionId });
  await db.update(sessionPlayerBuyIn).set({ active: false, ...touch(me.id) }).where(eq(sessionPlayerBuyIn.sessionPlayerId, spId));
  await resyncClosedStatus(sp.sessionId);
  refresh();
  redirect(`/sessions/${sp.sessionId}`);
}

/** Edits to a closed session keep its status truthful (closed vs closed_with_warnings). */
async function resyncClosedStatus(sessionId: string | null) {
  if (!sessionId) return;
  const d = await getSessionDetail(sessionId);
  if (!d || d.session.status === "open") return;
  const status = d.warnings.length ? "closed_with_warnings" : "closed";
  if (status !== d.session.status) await db.update(session).set({ status }).where(eq(session.id, sessionId));
}

async function sessionOfSp(spId: string) {
  const [row] = await db
    .select({ sessionId: sessionPlayer.sessionId })
    .from(sessionPlayer)
    .where(and(eq(sessionPlayer.id, spId), eq(sessionPlayer.active, true)))
    .limit(1);
  return row?.sessionId ?? null;
}

export async function addBuyInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const spId = str(fd, "spId");
  if (!uuid.safeParse(spId).success) return { error: "Pick a player." };
  const cents = parseDollars(fd.get("amount"));
  if (!cents) return { error: "Enter a buy-in amount, like 50." };
  const sessionId = await sessionOfSp(spId);
  if (!sessionId) return { error: "That player isn't in this session." };
  const [b] = await db
    .insert(sessionPlayerBuyIn)
    .values({ sessionPlayerId: spId, buyInAmountCents: cents, createdBy: me.id })
    .returning({ id: sessionPlayerBuyIn.id });
  await resyncClosedStatus(sessionId);
  refresh();
  redirect(`/sessions/${sessionId}/confirm/buyin/${b.id}`);
}

export async function confirmBuyInAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const [b] = await db
    .update(sessionPlayerBuyIn)
    .set({ acknowledgedAt: new Date(), ...touch(me.id) })
    .where(eq(sessionPlayerBuyIn.id, id))
    .returning({ spId: sessionPlayerBuyIn.sessionPlayerId });
  const sessionId = await sessionOfSp(b.spId);
  await resyncClosedStatus(sessionId);
  refresh();
  redirect(`/sessions/${sessionId}`);
}

/** Spec §3.4 guard: changing an acknowledged amount clears the acknowledgement. */
export async function updateBuyInAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const cents = parseDollars(fd.get("amount"));
  if (!cents) return { error: "Enter an amount greater than $0." };
  const [cur] = await db.select().from(sessionPlayerBuyIn).where(eq(sessionPlayerBuyIn.id, id)).limit(1);
  if (!cur) return { error: "Buy-in not found." };
  const changed = cur.buyInAmountCents !== cents;
  await db
    .update(sessionPlayerBuyIn)
    .set({ buyInAmountCents: cents, ...(changed ? { acknowledgedAt: null } : {}), ...touch(me.id) })
    .where(eq(sessionPlayerBuyIn.id, id));
  const sessionId = await sessionOfSp(cur.sessionPlayerId);
  await resyncClosedStatus(sessionId);
  refresh();
  redirect(`/sessions/${sessionId}/players/${cur.sessionPlayerId}`);
}

export async function deactivateBuyInAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const [b] = await db
    .update(sessionPlayerBuyIn)
    .set({ active: false, ...touch(me.id) })
    .where(eq(sessionPlayerBuyIn.id, id))
    .returning({ spId: sessionPlayerBuyIn.sessionPlayerId });
  const sessionId = await sessionOfSp(b.spId);
  await resyncClosedStatus(sessionId);
  refresh();
  redirect(`/sessions/${sessionId}/players/${b.spId}`);
}

export async function cashOutAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const spId = str(fd, "spId");
  if (!uuid.safeParse(spId).success) return { error: "Pick a player." };
  const raw = str(fd, "amount");
  const cents = raw === "" ? null : parseDollars(raw);
  if (cents == null) return { error: "Enter the cash-out amount (0 if they're busted)." };
  const [cur] = await db.select().from(sessionPlayer).where(eq(sessionPlayer.id, spId)).limit(1);
  if (!cur || !cur.active) return { error: "That player isn't in this session." };
  const changed = cur.cashOutCents !== cents;
  await db
    .update(sessionPlayer)
    .set({
      cashOutCents: cents,
      cashedOutAt: cur.cashedOutAt ?? new Date(),
      ...(changed ? { cashOutAcknowledgedAt: null } : {}),
      ...touch(me.id),
    })
    .where(eq(sessionPlayer.id, spId));
  await resyncClosedStatus(cur.sessionId);
  refresh();
  if (!changed && cur.cashOutAcknowledgedAt) redirect(`/sessions/${cur.sessionId}/players/${spId}`);
  redirect(`/sessions/${cur.sessionId}/confirm/cashout/${spId}`);
}

export async function confirmCashOutAction(fd: FormData) {
  const me = await requireUser();
  const spId = uuid.parse(str(fd, "spId"));
  const [sp] = await db
    .update(sessionPlayer)
    .set({ cashOutAcknowledgedAt: new Date(), ...touch(me.id) })
    .where(eq(sessionPlayer.id, spId))
    .returning({ sessionId: sessionPlayer.sessionId });
  await resyncClosedStatus(sp.sessionId);
  refresh();
  redirect(`/sessions/${sp.sessionId}`);
}

export async function undoCashOutAction(fd: FormData) {
  const me = await requireUser();
  const spId = uuid.parse(str(fd, "spId"));
  const [sp] = await db
    .update(sessionPlayer)
    .set({ cashOutCents: null, cashedOutAt: null, cashOutAcknowledgedAt: null, ...touch(me.id) })
    .where(eq(sessionPlayer.id, spId))
    .returning({ sessionId: sessionPlayer.sessionId });
  await resyncClosedStatus(sp.sessionId);
  refresh();
  redirect(`/sessions/${sp.sessionId}/players/${spId}`);
}

export async function closeSessionAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const detail = await getSessionDetail(id);
  if (!detail) return { error: "Session not found." };
  const status = detail.warnings.length ? "closed_with_warnings" : "closed";
  await db
    .update(session)
    .set({ status, endedAt: new Date(), ...touch(me.id) })
    .where(eq(session.id, id));
  refresh();
  redirect(`/sessions/${id}`);
}

export async function reopenSessionAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  await db
    .update(session)
    .set({ status: "open", endedAt: null, hostUserId: me.id, ...touch(me.id) })
    .where(eq(session.id, id));
  refresh();
  redirect(`/sessions/${id}`);
}

// ───────────────────────────── Payments ─────────────────────────────

const paymentSchema = z.object({
  playerId: uuid,
  direction: z.enum(["to_bank", "from_bank"]),
  method: z.enum(["cash", "venmo", "zelle", "cashapp", "other"]),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

function parsePayment(fd: FormData) {
  const p = paymentSchema.safeParse({
    playerId: str(fd, "playerId"),
    direction: str(fd, "direction"),
    method: str(fd, "method"),
    paidAt: str(fd, "paidAt") || todayISO(),
  });
  const amountCents = parseDollars(fd.get("amount"));
  if (!p.success) return { error: "Check the direction, method and date." } as const;
  if (!amountCents) return { error: "Enter an amount greater than $0." } as const;
  return { data: { ...p.data, amountCents, note: opt(fd, "note") } } as const;
}

export async function recordPaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const p = parsePayment(fd);
  if ("error" in p) return { error: p.error };
  await db.insert(payment).values({ ...p.data, createdBy: me.id });
  refresh();
  redirect(safeReturn(str(fd, "returnTo"), `/players/${p.data.playerId}`));
}

export async function updatePaymentAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const p = parsePayment(fd);
  if ("error" in p) return { error: p.error };
  await db.update(payment).set({ ...p.data, ...touch(me.id) }).where(eq(payment.id, id));
  refresh();
  redirect(`/players/${p.data.playerId}`);
}

export async function deactivatePaymentAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const [p] = await db
    .update(payment)
    .set({ active: false, ...touch(me.id) })
    .where(eq(payment.id, id))
    .returning({ playerId: payment.playerId });
  refresh();
  redirect(`/players/${p.playerId}`);
}

// ───────────────────────────── Settings ─────────────────────────────

export async function addGameTypeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const name = str(fd, "name").slice(0, 60);
  if (!name) return { error: "Enter a name." };
  try {
    await db.insert(gameType).values({ name, createdBy: me.id });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That game type already exists." };
    throw e;
  }
  refresh();
  return { ok: `Added ${name}.` };
}

export async function renameGameTypeAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const name = str(fd, "name").slice(0, 60);
  if (!name) return { error: "Enter a name." };
  try {
    await db.update(gameType).set({ name, ...touch(me.id) }).where(eq(gameType.id, id));
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That game type already exists." };
    throw e;
  }
  refresh();
  return { ok: "Saved." };
}

export async function deactivateGameTypeAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  await db.update(gameType).set({ active: false, ...touch(me.id) }).where(eq(gameType.id, id));
  refresh();
}

export async function createAdminAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const username = str(fd, "username");
  const password = (fd.get("password") as string) ?? "";
  if (!/^[A-Za-z0-9._-]{2,64}$/.test(username)) return { error: "Username: 2–64 letters, numbers, dot, dash or underscore." };
  if (password.length < MIN_PASSWORD) return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
  try {
    await db.insert(users).values({ username, passwordHash: await hashPassword(password), createdBy: me.id });
  } catch (e) {
    if (isUniqueViolation(e)) return { error: "That username is taken." };
    throw e;
  }
  refresh();
  return { ok: `Admin ${username} created. Share the password with them privately.` };
}

export async function deactivateAdminAction(fd: FormData) {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  if (id === me.id) return;
  await db.update(users).set({ active: false, ...touch(me.id) }).where(and(eq(users.id, id), ne(users.id, me.id)));
  await revokeUserSessions(id);
  refresh();
}

export async function resetAdminPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = uuid.parse(str(fd, "id"));
  const password = (fd.get("password") as string) ?? "";
  if (password.length < MIN_PASSWORD) return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), failedLoginCount: 0, lockedUntil: null, ...touch(me.id) })
    .where(eq(users.id, id));
  if (id !== me.id) await revokeUserSessions(id);
  refresh();
  return { ok: "Password reset. They'll need to sign in again." };
}

export async function changeOwnPasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const current = (fd.get("current") as string) ?? "";
  const next = (fd.get("password") as string) ?? "";
  if (next.length < MIN_PASSWORD) return { error: `New password must be at least ${MIN_PASSWORD} characters.` };
  if (next !== fd.get("confirm")) return { error: "New passwords don't match." };
  const [u] = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  if (!u || !(await verify(u.passwordHash, current).catch(() => false))) return { error: "Current password is wrong." };
  await db.update(users).set({ passwordHash: await hashPassword(next), ...touch(me.id) }).where(eq(users.id, me.id));
  // Sign out other devices, keep this one.
  await revokeUserSessions(me.id);
  await createSession(me.id);
  return { ok: "Password changed. Other devices were signed out." };
}

export async function setBankPlayerAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireUser();
  const v = str(fd, "bankPlayerId");
  const bankPlayerId = uuid.safeParse(v).success ? v : null;
  await db
    .insert(appSettings)
    .values({ id: 1, bankPlayerId, ...touch(me.id) })
    .onConflictDoUpdate({ target: appSettings.id, set: { bankPlayerId, ...touch(me.id) } });
  refresh();
  return { ok: "Saved." };
}
