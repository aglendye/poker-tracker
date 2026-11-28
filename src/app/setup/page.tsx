import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { setupAction } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/forms";
import { db, schema } from "@/lib/db";
import { MIN_PASSWORD } from "@/lib/auth";

export const metadata = { title: "First-time setup" };

// One-time screen to create the first admin. Disappears once any admin exists.
export default async function SetupPage({ searchParams }: { searchParams: Promise<{ token?: string; u?: string }> }) {
  const { token = "", u = "" } = await searchParams;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.users);
  if (n > 0 || !process.env.SETUP_TOKEN || token !== process.env.SETUP_TOKEN) notFound();

  return (
    <main className="auth">
      <div className="box">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">♠</span>
          <div>
            <h1>Welcome</h1>
            <div className="sub">Create the first admin account</div>
          </div>
        </div>
        <ActionForm action={setupAction}>
          <input type="hidden" name="token" value={token} />
          <label className="field">
            <span>Username</span>
            <input name="username" defaultValue={u} autoComplete="username" autoCapitalize="none" autoCorrect="off" required />
          </label>
          <label className="field">
            <span>
              Password <span className="hint">· at least {MIN_PASSWORD} characters</span>
            </span>
            <input name="password" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <input name="confirm" type="password" autoComplete="new-password" minLength={MIN_PASSWORD} required />
          </label>
          <SubmitButton pendingText="Creating…">Create admin</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
