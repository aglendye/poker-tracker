import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { fmt } from "./money";
import { APP_TZ } from "./format";

const dayInTz = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ }).format(d);

const { player, session, sessionPlayer, sessionPlayerBuyIn, payment, gameType, users, appSettings } = schema;

export async function getBankPlayerId(): Promise<string | null> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.id, 1)).limit(1);
  return row?.bankPlayerId ?? null;
}

export type BalanceRow = { id: string; displayName: string; fullName: string; balance: number; isBank: boolean };

/** balance = Σ session nets + Σ payments to bank − Σ payouts from bank (positive = bank owes the player). */
export async function getBalances(): Promise<BalanceRow[]> {
  const bankId = await getBankPlayerId();
  const res = await db.execute<{ id: string; display_name: string; full_name: string; balance: number }>(sql`
    select p.id, p.display_name, p.full_name,
           (coalesce(n.net, 0) + coalesce(pay.amt, 0))::int as balance
    from player p
    left join (
      select sp.player_id, sum(sp.cash_out_cents - coalesce(b.total, 0)) as net
      from session_player sp
      join session s on s.id = sp.session_id and s.active
      left join (
        select session_player_id, sum(buy_in_amount_cents) as total
        from session_player_buy_in where active group by session_player_id
      ) b on b.session_player_id = sp.id
      where sp.active and sp.cash_out_cents is not null
      group by sp.player_id
    ) n on n.player_id = p.id
    left join (
      select player_id, sum(case when direction = 'to_bank' then amount_cents else -amount_cents end) as amt
      from payment where active group by player_id
    ) pay on pay.player_id = p.id
    where p.active
    order by p.display_name
  `);
  return res.rows.map((r) => ({
    id: r.id,
    displayName: r.display_name,
    fullName: r.full_name,
    balance: Number(r.balance),
    isBank: r.id === bankId,
  }));
}

export async function getPlayerBalance(playerId: string): Promise<number> {
  const rows = await getBalances();
  return rows.find((r) => r.id === playerId)?.balance ?? 0;
}

export function summarizeBalances(rows: BalanceRow[]) {
  const others = rows.filter((r) => !r.isBank);
  const owedToBank = others.filter((r) => r.balance < 0).reduce((s, r) => s - r.balance, 0);
  const owedByBank = others.filter((r) => r.balance > 0).reduce((s, r) => s + r.balance, 0);
  const debtors = others.filter((r) => r.balance < 0).sort((a, b) => a.balance - b.balance);
  const creditors = others.filter((r) => r.balance > 0).sort((a, b) => b.balance - a.balance);
  return { owedToBank, owedByBank, bankNet: owedToBank - owedByBank, debtors, creditors };
}

export type SessionPlayerRow = {
  id: string;
  playerId: string;
  displayName: string;
  fullName: string;
  buyIns: { id: string; amount: number; acknowledgedAt: Date | null; createdAt: Date }[];
  buyInTotal: number;
  cashOut: number | null;
  cashedOutAt: Date | null;
  cashOutAck: Date | null;
  net: number | null;
  unconfirmed: number;
};

export async function getSessionDetail(id: string) {
  const [s] = await db
    .select({
      id: session.id,
      sessionName: session.sessionName,
      gameTypeId: session.gameTypeId,
      gameTypeName: gameType.name,
      smallBlindCents: session.smallBlindCents,
      bigBlindCents: session.bigBlindCents,
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      status: session.status,
      hostUserId: session.hostUserId,
      hostName: users.username,
      notes: session.notes,
      updatedAt: session.updatedAt,
    })
    .from(session)
    .innerJoin(gameType, eq(gameType.id, session.gameTypeId))
    .leftJoin(users, eq(users.id, session.hostUserId))
    .where(and(eq(session.id, id), eq(session.active, true)))
    .limit(1);
  if (!s) return null;

  const sps = await db
    .select({
      id: sessionPlayer.id,
      playerId: sessionPlayer.playerId,
      displayName: player.displayName,
      fullName: player.fullName,
      cashOut: sessionPlayer.cashOutCents,
      cashedOutAt: sessionPlayer.cashedOutAt,
      cashOutAck: sessionPlayer.cashOutAcknowledgedAt,
      createdAt: sessionPlayer.createdAt,
    })
    .from(sessionPlayer)
    .innerJoin(player, eq(player.id, sessionPlayer.playerId))
    .where(and(eq(sessionPlayer.sessionId, id), eq(sessionPlayer.active, true)))
    .orderBy(asc(sessionPlayer.createdAt));

  const buys = sps.length
    ? await db
        .select()
        .from(sessionPlayerBuyIn)
        .where(
          and(
            inArray(
              sessionPlayerBuyIn.sessionPlayerId,
              sps.map((p) => p.id),
            ),
            eq(sessionPlayerBuyIn.active, true),
          ),
        )
        .orderBy(asc(sessionPlayerBuyIn.createdAt))
    : [];

  const players: SessionPlayerRow[] = sps.map((p) => {
    const mine = buys
      .filter((b) => b.sessionPlayerId === p.id)
      .map((b) => ({ id: b.id, amount: b.buyInAmountCents, acknowledgedAt: b.acknowledgedAt, createdAt: b.createdAt }));
    const buyInTotal = mine.reduce((t, b) => t + b.amount, 0);
    const unconfirmed = mine.filter((b) => !b.acknowledgedAt).length + (p.cashOut != null && !p.cashOutAck ? 1 : 0);
    return {
      id: p.id,
      playerId: p.playerId,
      displayName: p.displayName,
      fullName: p.fullName,
      buyIns: mine,
      buyInTotal,
      cashOut: p.cashOut,
      cashedOutAt: p.cashedOutAt,
      cashOutAck: p.cashOutAck,
      net: p.cashOut == null ? null : p.cashOut - buyInTotal,
      unconfirmed,
    };
  });

  const totalIn = players.reduce((t, p) => t + p.buyInTotal, 0);
  const totalOut = players.reduce((t, p) => t + (p.cashOut ?? 0), 0);
  const stillIn = players.filter((p) => p.cashOut == null);
  const unconfirmedBuyIns = players.reduce((t, p) => t + p.buyIns.filter((b) => !b.acknowledgedAt).length, 0);
  const unconfirmedCashOuts = players.filter((p) => p.cashOut != null && !p.cashOutAck).length;

  const warnings: string[] = [];
  if (stillIn.length)
    warnings.push(
      `${stillIn.length} player${stillIn.length === 1 ? " hasn't" : "s haven't"} cashed out (${stillIn
        .map((p) => p.displayName)
        .join(", ")})`,
    );
  if (stillIn.length === 0 && totalIn !== totalOut) {
    const diff = totalOut - totalIn;
    warnings.push(diff > 0 ? `Pot is ${fmt(diff)} over (more cashed out than bought in)` : `Pot is ${fmt(-diff)} short`);
  }
  if (unconfirmedBuyIns) warnings.push(`${unconfirmedBuyIns} unconfirmed buy-in${unconfirmedBuyIns === 1 ? "" : "s"}`);
  if (unconfirmedCashOuts) warnings.push(`${unconfirmedCashOuts} unconfirmed cash-out${unconfirmedCashOuts === 1 ? "" : "s"}`);

  return {
    session: s,
    players,
    pot: { totalIn, totalOut, onTable: totalIn - totalOut },
    warnings,
    unconfirmedTotal: unconfirmedBuyIns + unconfirmedCashOuts,
  };
}

export type SessionDetail = NonNullable<Awaited<ReturnType<typeof getSessionDetail>>>;

export async function listSessions() {
  const res = await db.execute<{
    id: string;
    session_name: string;
    status: "open" | "closed" | "closed_with_warnings";
    started_at: string;
    ended_at: string | null;
    game_type: string;
    host: string | null;
    players: number;
    total_in: number;
    unconfirmed: number;
  }>(sql`
    select s.id, s.session_name, s.status, s.started_at, s.ended_at, g.name as game_type, u.username as host,
      (select count(*) from session_player sp where sp.session_id = s.id and sp.active)::int as players,
      (select coalesce(sum(b.buy_in_amount_cents), 0) from session_player_buy_in b
         join session_player sp on sp.id = b.session_player_id
        where sp.session_id = s.id and sp.active and b.active)::int as total_in,
      ((select count(*) from session_player_buy_in b join session_player sp on sp.id = b.session_player_id
         where sp.session_id = s.id and sp.active and b.active and b.acknowledged_at is null)
       + (select count(*) from session_player sp where sp.session_id = s.id and sp.active
          and sp.cash_out_cents is not null and sp.cash_out_acknowledged_at is null))::int as unconfirmed
    from session s
    join game_type g on g.id = s.game_type_id
    left join users u on u.id = s.host_user_id
    where s.active
    order by (s.status = 'open') desc, s.started_at desc
  `);
  return res.rows.map((r) => ({
    id: r.id,
    name: r.session_name,
    status: r.status,
    startedAt: new Date(r.started_at),
    endedAt: r.ended_at ? new Date(r.ended_at) : null,
    gameType: r.game_type,
    host: r.host,
    players: Number(r.players),
    totalIn: Number(r.total_in),
    unconfirmed: Number(r.unconfirmed),
  }));
}

export type LedgerEntry = {
  key: string;
  date: Date;
  kind: "session" | "to_bank" | "from_bank";
  label: string;
  detail: string;
  amount: number; // effect on the player's balance
  running: number;
  href: string;
};

export async function getPlayerLedger(playerId: string): Promise<LedgerEntry[]> {
  const nets = await db.execute<{ sp_id: string; session_id: string; session_name: string; started_at: string; net: number; buy_ins: number }>(sql`
    select sp.id as sp_id, s.id as session_id, s.session_name, s.started_at,
      (sp.cash_out_cents - coalesce(b.total, 0))::int as net,
      coalesce(b.cnt, 0)::int as buy_ins
    from session_player sp
    join session s on s.id = sp.session_id and s.active
    left join (select session_player_id, sum(buy_in_amount_cents) total, count(*) cnt
               from session_player_buy_in where active group by session_player_id) b on b.session_player_id = sp.id
    where sp.player_id = ${playerId} and sp.active and sp.cash_out_cents is not null
  `);
  const pays = await db
    .select()
    .from(payment)
    .where(and(eq(payment.playerId, playerId), eq(payment.active, true)))
    .orderBy(desc(payment.paidAt));

  const methodLabel: Record<string, string> = { cash: "Cash", venmo: "Venmo", zelle: "Zelle", cashapp: "Cash App", other: "Other" };
  const entries: Omit<LedgerEntry, "running">[] = [
    ...nets.rows.map((n) => ({
      key: "s" + n.sp_id,
      date: new Date(n.started_at),
      kind: "session" as const,
      label: n.session_name,
      detail: `Session net · ${n.buy_ins} buy-in${Number(n.buy_ins) === 1 ? "" : "s"}`,
      amount: Number(n.net),
      href: `/sessions/${n.session_id}`,
    })),
    ...pays.map((p) => ({
      key: "p" + p.id,
      // paid_at is a date. If it was entered that same day, order by entry time; otherwise anchor at noon.
      date: dayInTz(p.createdAt) === p.paidAt ? p.createdAt : new Date(p.paidAt + "T12:00:00Z"),
      kind: p.direction,
      label: p.direction === "to_bank" ? "Paid the bank" : "Paid out by the bank",
      detail: methodLabel[p.method] + (p.note ? ` · ${p.note}` : ""),
      amount: p.direction === "to_bank" ? p.amountCents : -p.amountCents,
      href: `/payments/${p.id}`,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  let running = 0;
  return entries.map((e) => ({ ...e, running: (running += e.amount) })).reverse();
}

export async function listPlayers() {
  return db
    .select({ id: player.id, displayName: player.displayName, fullName: player.fullName })
    .from(player)
    .where(eq(player.active, true))
    .orderBy(asc(sql`lower(${player.displayName})`));
}

export async function listGameTypes() {
  return db
    .select({ id: gameType.id, name: gameType.name })
    .from(gameType)
    .where(eq(gameType.active, true))
    .orderBy(asc(gameType.createdAt), asc(gameType.name));
}
