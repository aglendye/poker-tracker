import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getBalances, summarizeBalances } from "@/lib/queries";
import { fmt } from "@/lib/money";
import { Chip, Money, PageHead, balanceLabel } from "@/components/ui";

export const metadata = { title: "Balances" };

export default async function BalancesPage() {
  await requireUser();
  const all = await getBalances();
  const sum = summarizeBalances(all);
  const rows = [...sum.debtors, ...sum.creditors];
  const bank = all.find((r) => r.isBank);

  return (
    <main className="page">
      <PageHead title="Balances" sub="Everyone with money outstanding against the bank." />

      <div className="panel gold grid3">
        <div className="stat">
          <span className="label">Owed to bank</span>
          <span className="value">{fmt(sum.owedToBank)}</span>
        </div>
        <div className="stat">
          <span className="label">Bank owes</span>
          <span className="value">{fmt(sum.owedByBank)}</span>
        </div>
        <div className="stat">
          <span className="label">Net</span>
          <span className="value">
            <Money cents={sum.bankNet} />
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty">All square. Nobody owes anything.</div>
      ) : (
        <>
        <div className="list grid-md mob-only">
          {rows.map((p, i) => (
            <div key={p.id} className="card">
              <Chip name={p.displayName} i={i} />
              <Link href={`/players/${p.id}`} className="grow" style={{ color: "inherit" }}>
                <div className="name">{p.displayName}</div>
                <div className="meta">{balanceLabel(p.balance)}</div>
              </Link>
              <Money cents={p.balance} />
              <Link href={`/players/${p.id}/pay?returnTo=/balances`} className="btn cream small" style={{ border: "1px solid #c9bd9f" }}>
                {p.balance < 0 ? "Collect" : "Pay out"}
              </Link>
            </div>
          ))}
        </div>
        <div className="table-wrap desk-only">
          <table className="data">
            <thead>
              <tr>
                <th>Player</th>
                <th>Status</th>
                <th className="r">Balance</th>
                <th className="r" />
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/players/${p.id}`} className="name-cell row-link">
                      <Chip name={p.displayName} i={i} />
                      {p.displayName}
                    </Link>
                  </td>
                  <td className="sub-ink">{p.balance < 0 ? "Owes the bank" : "Bank owes them"}</td>
                  <td className="r">
                    <Money cents={p.balance} />
                  </td>
                  <td>
                    <div className="actions">
                      <Link href={`/players/${p.id}/pay?returnTo=/balances`} className="btn small outline-ink">
                        {p.balance < 0 ? "Collect" : "Pay out"}
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      {bank && bank.balance !== 0 && (
        <div className="sub">
          {bank.displayName} is the bank’s own player and isn’t counted above ({balanceLabel(bank.balance)}{" "}
          {fmt(Math.abs(bank.balance))}).
        </div>
      )}
    </main>
  );
}
