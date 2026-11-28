import Link from "next/link";
import { createSessionAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { listGameTypes } from "@/lib/queries";
import { PageHead } from "@/components/ui";
import { SessionForm } from "../session-form";

export const metadata = { title: "Start session" };

export default async function NewSessionPage() {
  await requireUser();
  const gameTypes = await listGameTypes();
  return (
    <main className="page narrow">
      <PageHead back="/sessions" title="Start a session" />
      {gameTypes.length === 0 ? (
        <div className="empty">
          Add a game type in <Link href="/settings">Settings</Link> first.
        </div>
      ) : (
        <SessionForm action={createSessionAction} gameTypes={gameTypes} submit="Start session" />
      )}
    </main>
  );
}
