import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { recordPaymentAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { getPlayerBalance } from "@/lib/queries";
import { centsToInput, fmt } from "@/lib/money";
import { todayISO } from "@/lib/format";
import { PageHead } from "@/components/ui";
import { PaymentForm } from "../../payment-form";

export const metadata = { title: "Record payment" };

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ direction?: string; returnTo?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const [p] = await db
    .select()
    .from(schema.player)
    .where(and(eq(schema.player.id, id), eq(schema.player.active, true)))
    .limit(1)
    .catch(() => []);
  if (!p) notFound();
  const balance = await getPlayerBalance(id);

  // Pre-fill from the balance: a negative balance means they owe the bank.
  const direction: "to_bank" | "from_bank" =
    sp.direction === "to_bank" || sp.direction === "from_bank" ? sp.direction : balance > 0 ? "from_bank" : "to_bank";
  const settles = (direction === "to_bank" && balance < 0) || (direction === "from_bank" && balance > 0);
  const returnTo = sp.returnTo?.startsWith("/") && !sp.returnTo.startsWith("//") ? sp.returnTo : undefined;

  return (
    <main className="page narrow">
      <PageHead
        back={returnTo ?? `/players/${id}`}
        title="Record payment"
        sub={`${p.displayName} · ${balance === 0 ? "all square" : balance < 0 ? `owes the bank ${fmt(-balance)}` : `bank owes ${fmt(balance)}`}`}
      />
      <PaymentForm
        action={recordPaymentAction}
        playerId={id}
        playerName={p.displayName}
        returnTo={returnTo}
        initial={{
          direction,
          amount: settles ? centsToInput(Math.abs(balance)) : "",
          method: "cash",
          paidAt: todayISO(),
          note: "",
        }}
        submit="Record payment"
      />
    </main>
  );
}
