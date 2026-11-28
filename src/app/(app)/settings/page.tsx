import { asc, eq } from "drizzle-orm";
import {
  addGameTypeAction,
  changeOwnPasswordAction,
  createAdminAction,
  deactivateAdminAction,
  deactivateGameTypeAction,
  logoutAction,
  renameGameTypeAction,
  resetAdminPasswordAction,
  setBankPlayerAction,
} from "@/app/actions";
import { MIN_PASSWORD, requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getBankPlayerId, listGameTypes, listPlayers } from "@/lib/queries";
import { fmtDateTime } from "@/lib/format";
import { ActionForm, ConfirmSubmit, SubmitButton } from "@/components/forms";
import { PageHead } from "@/components/ui";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const me = await requireUser();
  const [gameTypes, players, bankId, admins] = await Promise.all([
    listGameTypes(),
    listPlayers(),
    getBankPlayerId(),
    db
      .select({ id: schema.users.id, username: schema.users.username, lastLoginAt: schema.users.lastLoginAt, lockedUntil: schema.users.lockedUntil })
      .from(schema.users)
      .where(eq(schema.users.active, true))
      .orderBy(asc(schema.users.username)),
  ]);

  return (
    <main className="page">
      <PageHead title="Settings" sub={`Signed in as ${me.username}`} />

      <div className="settings-grid stack" style={{ gap: 22 }}>
      <section className="section">
        <h2>The bank</h2>
        <div className="panel">
          <ActionForm action={setBankPlayerAction}>
            <label className="field">
              <span>
                Banker’s own player row <span className="hint">· left out of who-owes lists</span>
              </span>
              <select name="bankPlayerId" defaultValue={bankId ?? ""}>
                <option value="">None (the banker doesn’t play)</option>
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                    {p.fullName !== p.displayName ? ` (${p.fullName})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton className="btn gold block">Save</SubmitButton>
          </ActionForm>
        </div>
      </section>

      <section className="section">
        <h2>Game types</h2>
        <div className="list">
          {gameTypes.map((g) => (
            <details key={g.id} className="panel">
              <summary className="row between" style={{ minHeight: 44 }}>
                <strong>{g.name}</strong>
                <span className="sub">Edit</span>
              </summary>
              <div className="stack" style={{ marginTop: 10 }}>
                <ActionForm action={renameGameTypeAction} className="row">
                  <input type="hidden" name="id" value={g.id} />
                  <input name="name" defaultValue={g.name} aria-label="Name" maxLength={60} required />
                  <SubmitButton className="btn gold small">Save</SubmitButton>
                </ActionForm>
                <form action={deactivateGameTypeAction}>
                  <input type="hidden" name="id" value={g.id} />
                  <ConfirmSubmit label="Remove" className="btn danger block small" />
                </form>
              </div>
            </details>
          ))}
        </div>
        <ActionForm action={addGameTypeAction} className="row" resetOnOk>
          <input name="name" placeholder="New game type" aria-label="New game type" maxLength={60} required />
          <SubmitButton className="btn gold small">Add</SubmitButton>
        </ActionForm>
      </section>

      <section className="section">
        <h2>Admins</h2>
        <div className="list">
          {admins.map((a) => (
            <details key={a.id} className="panel">
              <summary className="row between" style={{ minHeight: 44 }}>
                <div>
                  <strong>{a.username}</strong>
                  {a.id === me.id && <span className="sub"> · you</span>}
                  <div className="sub" style={{ fontSize: 12 }}>
                    {a.lastLoginAt ? `Last sign-in ${fmtDateTime(a.lastLoginAt)}` : "Never signed in"}
                    {a.lockedUntil && a.lockedUntil > new Date() && " · locked"}
                  </div>
                </div>
                <span className="sub">Manage</span>
              </summary>
              <div className="stack" style={{ marginTop: 10 }}>
                {a.id === me.id ? (
                  <ActionForm action={changeOwnPasswordAction}>
                    <label className="field">
                      <span>Current password</span>
                      <input name="current" type="password" autoComplete="current-password" required />
                    </label>
                    <label className="field">
                      <span>New password</span>
                      <input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
                    </label>
                    <label className="field">
                      <span>Confirm new password</span>
                      <input name="confirm" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
                    </label>
                    <SubmitButton className="btn gold block">Change my password</SubmitButton>
                  </ActionForm>
                ) : (
                  <>
                    <ActionForm action={resetAdminPasswordAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <label className="field">
                        <span>New password for {a.username}</span>
                        <input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
                      </label>
                      <SubmitButton className="btn gold block">Reset password</SubmitButton>
                    </ActionForm>
                    <form action={deactivateAdminAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <ConfirmSubmit label={`Deactivate ${a.username}`} />
                    </form>
                  </>
                )}
              </div>
            </details>
          ))}
        </div>
        <details className="panel">
          <summary className="row between" style={{ minHeight: 44 }}>
            <strong>+ New admin</strong>
          </summary>
          <div style={{ marginTop: 10 }}>
            <ActionForm action={createAdminAction} resetOnOk>
              <label className="field">
                <span>Username</span>
                <input name="username" autoCapitalize="none" autoCorrect="off" required />
              </label>
              <label className="field">
                <span>
                  Temporary password <span className="hint">· at least {MIN_PASSWORD} characters; they can change it</span>
                </span>
                <input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
              </label>
              <SubmitButton className="btn gold block">Create admin</SubmitButton>
            </ActionForm>
          </div>
        </details>
      </section>

      </div>

      <form action={logoutAction} className="mob-only">
        <SubmitButton className="btn block" pendingText="Signing out…">
          Sign out
        </SubmitButton>
      </form>
    </main>
  );
}
