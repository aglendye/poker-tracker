import type { ActionState } from "@/app/actions";
import { ActionForm, MoneyInput, SubmitButton } from "@/components/forms";

const METHODS = [
  ["cash", "Cash"],
  ["venmo", "Venmo"],
  ["zelle", "Zelle"],
  ["cashapp", "Cash App"],
  ["other", "Other"],
] as const;

export function PaymentForm({
  action,
  playerId,
  playerName,
  initial,
  returnTo,
  submit,
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  playerId: string;
  playerName: string;
  initial: { id?: string; direction: "to_bank" | "from_bank"; amount: string; method: string; paidAt: string; note: string };
  returnTo?: string;
  submit: string;
}) {
  return (
    <ActionForm action={action}>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="playerId" value={playerId} />
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="sr-only">Direction</legend>
        <div className="seg">
          <label>
            <input type="radio" name="direction" value="to_bank" defaultChecked={initial.direction === "to_bank"} />
            <span>{playerName} paid the bank</span>
          </label>
          <label>
            <input type="radio" name="direction" value="from_bank" defaultChecked={initial.direction === "from_bank"} />
            <span>Bank paid {playerName}</span>
          </label>
        </div>
      </fieldset>
      <MoneyInput defaultValue={initial.amount} autoFocus={!initial.id} />
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontSize: 14, fontWeight: 600, color: "var(--muted)", marginBottom: 6 }}>Method</legend>
        <div className="seg" style={{ gridAutoFlow: "row", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {METHODS.map(([v, l]) => (
            <label key={v}>
              <input type="radio" name="method" value={v} defaultChecked={initial.method === v} />
              <span>{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>Date</span>
        <input type="date" name="paidAt" defaultValue={initial.paidAt} required />
      </label>
      <label className="field">
        <span>Note</span>
        <input name="note" defaultValue={initial.note} maxLength={200} />
      </label>
      <SubmitButton>{submit}</SubmitButton>
    </ActionForm>
  );
}
