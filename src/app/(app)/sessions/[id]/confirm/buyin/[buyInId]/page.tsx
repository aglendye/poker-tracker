import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { confirmBuyInAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { fmt } from "@/lib/money";
import { SubmitButton } from "@/components/forms";

export const metadata = { title: "Confirm buy-in" };

export default async function ConfirmBuyIn({ params }: { params: Promise<{ id: string; buyInId: string }> }) {
  await requireUser();
  const { id, buyInId } = await params;
  const d = await getSessionDetail(id).catch(() => null);
  if (!d) notFound();
  const p = d.players.find((x) => x.buyIns.some((b) => b.id === buyInId));
  if (!p) notFound();
  const idx = p.buyIns.findIndex((b) => b.id === buyInId);
  const b = p.buyIns[idx];
  if (b.acknowledgedAt) redirect(`/sessions/${id}`);

  return (
    <div className="confirm-screen" role="dialog" aria-modal="true" aria-labelledby="who">
      <div className="body">
        <div className="chip-row" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="who" id="who">
          {p.displayName}
        </div>
        <div className="what">Buy-in #{idx + 1}</div>
        <div className="amount">{fmt(b.amount)}</div>
        <div className="note">
          You owe the bank this amount. Tonight’s total: {fmt(p.buyInTotal)}.
        </div>
      </div>
      <form action={confirmBuyInAction}>
        <input type="hidden" name="id" value={b.id} />
        <SubmitButton className="confirm-btn" pendingText="Confirming…">
          I confirm
        </SubmitButton>
      </form>
      <Link href={`/sessions/${id}`} className="later">
        Not now (leave unconfirmed)
      </Link>
    </div>
  );
}
