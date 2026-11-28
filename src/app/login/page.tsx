import { redirect } from "next/navigation";
import { loginAction } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="auth">
      <div className="box">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">♠</span>
          <div>
            <h1>Poker Tracker</h1>
            <div className="sub">Admins only</div>
          </div>
        </div>
        <ActionForm action={loginAction}>
          <label className="field">
            <span>Username</span>
            <input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
          </label>
          <label className="field">
            <span>Password</span>
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
        </ActionForm>
      </div>
    </main>
  );
}
