import Link from "next/link";
import { notFound } from "next/navigation";
import { cashOutAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { centsToInput, fmt } from "@/lib/money";
import { ActionForm, MoneyInput, SubmitButton } from "@/components/forms";
import { Chevron, Chip, PageHead } from "@/components/ui";

export const metadata = { title: "Cash out" };

export default async function CashOutPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sp?: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const { sp } = await searchParams;
  const d = await getSessionDetail(id).catch(() => null);
  if (!d) notFound();
  const chosen = d.players.find((p) => p.id === sp);

  if (!chosen) {
    const seated = d.players.filter((p) => p.cashOut == null);
    return (
      <main className="page narrow">
        <PageHead back={`/sessions/${id}`} title="Cash out: who?" />
        {seated.length === 0 ? (
          <div className="empty">Everyone has cashed out.</div>
        ) : (
          <div className="list">
            {seated.map((p, i) => (
              <Link key={p.id} href={`/sessions/${id}/cashout?sp=${p.id}`} className="card">
                <Chip name={p.displayName} i={i} />
                <div className="grow">
                  <div className="name">{p.displayName}</div>
                  <div className="meta">In for {fmt(p.buyInTotal)}</div>
                </div>
                <Chevron />
              </Link>
            ))}
          </div>
        )}
      </main>
    );
  }

  const others = d.players.filter((p) => p.id !== chosen.id && p.cashOut == null);
  // If they're the last one at the table, the rest of the pot is theirs.
  const remainder = others.length === 0 ? d.pot.onTable + (chosen.cashOut ?? 0) : null;

  return (
    <main className="page narrow">
      <PageHead
        back={`/sessions/${id}/cashout`}
        title={`${chosen.displayName} — cash out`}
        sub={`In for ${fmt(chosen.buyInTotal)} · ${d.pot.onTable >= 0 ? fmt(d.pot.onTable) : "−" + fmt(-d.pot.onTable)} on the table`}
      />
      <ActionForm action={cashOutAction}>
        <input type="hidden" name="spId" value={chosen.id} />
        <MoneyInput
          label="Chips counted"
          defaultValue={centsToInput(chosen.cashOut ?? (remainder != null && remainder >= 0 ? remainder : null))}
          autoFocus
        />
        {remainder != null && remainder >= 0 && (
          <div className="sub">Last one at the table: {fmt(remainder)} would balance the pot.</div>
        )}
        <SubmitButton className="btn gold big block" pendingText="Saving…">
          Next: hand to {chosen.displayName}
        </SubmitButton>
      </ActionForm>
    </main>
  );
}
