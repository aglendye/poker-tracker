import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { confirmCashOutAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { fmt, fmtSigned } from "@/lib/money";
import { SubmitButton } from "@/components/forms";

export const metadata = { title: "Confirm cash-out" };

export default async function ConfirmCashOut({ params }: { params: Promise<{ id: string; spId: string }> }) {
  await requireUser();
  const { id, spId } = await params;
  const d = await getSessionDetail(id).catch(() => null);
  if (!d) notFound();
  const p = d.players.find((x) => x.id === spId);
  if (!p || p.cashOut == null) notFound();
  if (p.cashOutAck) redirect(`/sessions/${id}`);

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
        <div className="what">Cashing out</div>
        <div className="amount">{fmt(p.cashOut)}</div>
        <div className="note">
          Bought in for {fmt(p.buyInTotal)} · tonight’s net {fmtSigned(p.net ?? 0)}
        </div>
      </div>
      <form action={confirmCashOutAction}>
        <input type="hidden" name="spId" value={p.id} />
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
