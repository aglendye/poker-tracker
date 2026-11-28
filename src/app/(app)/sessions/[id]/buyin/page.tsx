import Link from "next/link";
import { notFound } from "next/navigation";
import { addBuyInAction } from "@/app/actions";
import { requireUser } from "@/lib/auth";
import { getSessionDetail } from "@/lib/queries";
import { centsToInput, fmt } from "@/lib/money";
import { ActionForm, MoneyInput, SubmitButton } from "@/components/forms";
import { Chevron, Chip, PageHead } from "@/components/ui";

export const metadata = { title: "Buy-in" };

export default async function BuyInPage({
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
        <PageHead back={`/sessions/${id}`} title="Buy-in: who?" />
        {seated.length === 0 ? (
          <div className="empty">
            Nobody at the table. <Link href={`/sessions/${id}/add-player`}>Add a player</Link>.
          </div>
        ) : (
          <div className="list">
            {seated.map((p, i) => (
              <Link key={p.id} href={`/sessions/${id}/buyin?sp=${p.id}`} className="card">
                <Chip name={p.displayName} i={i} />
                <div className="grow">
                  <div className="name">{p.displayName}</div>
                  <div className="meta">
                    {p.buyIns.length} buy-in{p.buyIns.length === 1 ? "" : "s"} · {fmt(p.buyInTotal)}
                  </div>
                </div>
                <Chevron />
              </Link>
            ))}
          </div>
        )}
        <Link href={`/sessions/${id}/add-player`} className="btn block">
          + Someone new
        </Link>
      </main>
    );
  }

  const last = chosen.buyIns.at(-1)?.amount ?? d.players.flatMap((p) => p.buyIns).at(-1)?.amount;
  return (
    <main className="page narrow">
      <PageHead
        back={`/sessions/${id}/buyin`}
        title={`${chosen.displayName} — buy-in #${chosen.buyIns.length + 1}`}
        sub={chosen.buyIns.length ? `So far: ${fmt(chosen.buyInTotal)}` : "First buy-in tonight"}
      />
      <ActionForm action={addBuyInAction}>
        <input type="hidden" name="spId" value={chosen.id} />
        <MoneyInput defaultValue={centsToInput(last)} quick={[20, 50, 100, 200]} autoFocus />
        <SubmitButton className="btn red big block" pendingText="Adding…">
          Next: hand to {chosen.displayName}
        </SubmitButton>
      </ActionForm>
    </main>
  );
}
