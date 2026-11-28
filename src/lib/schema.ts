import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// Audit columns shared by every business table (spec §2 conventions).
const audit = () => ({
  id: uuid("id").primaryKey().defaultRandom(),
  createdBy: uuid("created_by").references((): AnyPgColumn => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: uuid("updated_by").references((): AnyPgColumn => users.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }),
  active: boolean("active").notNull().default(true),
});

export const sessionStatus = pgEnum("session_status", ["open", "closed", "closed_with_warnings"]);
export const paymentDirection = pgEnum("payment_direction", ["to_bank", "from_bank"]);
export const paymentMethod = pgEnum("payment_method", ["cash", "venmo", "zelle", "cashapp", "other"]);

export const users = pgTable(
  "users",
  {
    ...audit(),
    username: varchar("username", { length: 64 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_username_lower_uq").on(sql`lower(${t.username})`)],
);

// DB-backed login sessions (only the SHA-256 of the cookie token is stored).
export const authSession = pgTable(
  "auth_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("auth_session_token_uq").on(t.tokenHash), index("auth_session_user_idx").on(t.userId)],
);

// Used for per-IP login rate limiting.
export const loginAttempt = pgTable(
  "login_attempt",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ip: varchar("ip", { length: 64 }).notNull(),
    username: varchar("username", { length: 64 }),
    success: boolean("success").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempt_ip_at_idx").on(t.ip, t.at)],
);

export const player = pgTable(
  "player",
  {
    ...audit(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    displayName: varchar("display_name", { length: 60 }).notNull(),
    phone: varchar("phone", { length: 40 }),
    venmoHandle: varchar("venmo_handle", { length: 60 }),
    zelleHandle: varchar("zelle_handle", { length: 120 }),
    cashappHandle: varchar("cashapp_handle", { length: 60 }),
    notes: text("notes"),
  },
  (t) => [
    uniqueIndex("player_name_pair_uq")
      .on(sql`lower(${t.fullName})`, sql`lower(${t.displayName})`)
      .where(sql`${t.active}`),
  ],
);

export const gameType = pgTable(
  "game_type",
  {
    ...audit(),
    name: varchar("name", { length: 60 }).notNull(),
  },
  (t) => [uniqueIndex("game_type_name_uq").on(sql`lower(${t.name})`).where(sql`${t.active}`)],
);

export const session = pgTable(
  "session",
  {
    ...audit(),
    sessionName: varchar("session_name", { length: 120 }).notNull(),
    gameTypeId: uuid("game_type_id").notNull().references(() => gameType.id),
    smallBlindCents: integer("small_blind_cents"),
    bigBlindCents: integer("big_blind_cents"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    status: sessionStatus("status").notNull().default("open"),
    hostUserId: uuid("host_user_id").references(() => users.id),
    notes: text("notes"),
  },
  (t) => [index("session_status_idx").on(t.status)],
);

export const sessionPlayer = pgTable(
  "session_player",
  {
    ...audit(),
    sessionId: uuid("session_id").notNull().references(() => session.id),
    playerId: uuid("player_id").notNull().references(() => player.id),
    cashOutCents: integer("cash_out_cents"),
    cashedOutAt: timestamp("cashed_out_at", { withTimezone: true }),
    cashOutAcknowledgedAt: timestamp("cash_out_acknowledged_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("session_player_uq").on(t.sessionId, t.playerId).where(sql`${t.active}`),
    index("session_player_player_idx").on(t.playerId),
    check("session_player_cash_out_nonneg", sql`${t.cashOutCents} is null or ${t.cashOutCents} >= 0`),
  ],
);

export const sessionPlayerBuyIn = pgTable(
  "session_player_buy_in",
  {
    ...audit(),
    sessionPlayerId: uuid("session_player_id").notNull().references(() => sessionPlayer.id),
    buyInAmountCents: integer("buy_in_amount_cents").notNull(),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
  },
  (t) => [
    index("buy_in_session_player_idx").on(t.sessionPlayerId),
    check("buy_in_positive", sql`${t.buyInAmountCents} > 0`),
  ],
);

export const payment = pgTable(
  "payment",
  {
    ...audit(),
    playerId: uuid("player_id").notNull().references(() => player.id),
    direction: paymentDirection("direction").notNull(),
    amountCents: integer("amount_cents").notNull(),
    method: paymentMethod("method").notNull(),
    paidAt: date("paid_at").notNull().default(sql`current_date`),
    note: text("note"),
  },
  (t) => [index("payment_player_idx").on(t.playerId), check("payment_positive", sql`${t.amountCents} > 0`)],
);

// Single-row settings table (id is always 1).
export const appSettings = pgTable(
  "app_settings",
  {
    id: integer("id").primaryKey().default(1),
    bankPlayerId: uuid("bank_player_id").references(() => player.id),
    updatedBy: uuid("updated_by").references(() => users.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }),
  },
  (t) => [check("app_settings_single_row", sql`${t.id} = 1`)],
);
