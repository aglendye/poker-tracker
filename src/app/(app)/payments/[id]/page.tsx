import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { deactivatePaymentAction, updatePaymentAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { centsToInput } from "@/lib/money";
import { ConfirmSubmit } from "@/components/forms";
import { PageHead } from "@/components/ui";
import { PaymentForm } from "../../players/payment-form";

export const metadata = { title: "Edit payment" };

export default async function EditPaymentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [row] = await db
    .select({ pay: schema.payment, name: schema.player.displayName })
    .from(schema.payment)
    .innerJoin(schema.player, eq(schema.player.id, schema.payment.playerId))
    .where(and(eq(schema.payment.id, id), eq(schema.payment.active, true)))
    .limit(1)
    .catch(() => []);
  if (!row) notFound();
  const p = row.pay;
  return (
    <main className="page narrow">
      <PageHead back={`/players/${p.playerId}`} title="Edit payment" sub={row.name} />
      <PaymentForm
        action={updatePaymentAction}
        playerId={p.playerId}
        playerName={row.name}
        initial={{ id: p.id, direction: p.direction, amount: centsToInput(p.amountCents), method: p.method, paidAt: p.paidAt, note: p.note ?? "" }}
        submit="Save changes"
      />
      <form action={deactivatePaymentAction}>
        <input type="hidden" name="id" value={p.id} />
        <ConfirmSubmit label="Delete payment" confirmLabel="Tap again to delete" />
      </form>
    </main>
  );
}
