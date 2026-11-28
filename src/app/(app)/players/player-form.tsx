import type { ActionState } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/forms";

type P = {
  id: string;
  fullName: string;
  displayName: string;
  phone: string | null;
  venmoHandle: string | null;
  zelleHandle: string | null;
  cashappHandle: string | null;
  notes: string | null;
};

export function PlayerForm({
  action,
  initial,
  submit,
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: P;
  submit: string;
}) {
  return (
    <ActionForm action={action}>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="field">
        <span>Display name</span>
        <input name="displayName" defaultValue={initial?.displayName} required maxLength={60} autoCapitalize="words" />
      </label>
      <label className="field">
        <span>Full name</span>
        <input name="fullName" defaultValue={initial?.fullName} required={!!initial} maxLength={120} autoCapitalize="words" />
      </label>
      <label className="field">
        <span>Phone</span>
        <input name="phone" type="tel" defaultValue={initial?.phone ?? ""} maxLength={40} />
      </label>
      <div className="grid2">
        <label className="field">
          <span>Venmo</span>
          <input name="venmoHandle" defaultValue={initial?.venmoHandle ?? ""} placeholder="@handle" autoCapitalize="none" maxLength={60} />
        </label>
        <label className="field">
          <span>Cash App</span>
          <input name="cashappHandle" defaultValue={initial?.cashappHandle ?? ""} placeholder="$cashtag" autoCapitalize="none" maxLength={60} />
        </label>
      </div>
      <label className="field">
        <span>Zelle</span>
        <input name="zelleHandle" defaultValue={initial?.zelleHandle ?? ""} placeholder="email or phone" autoCapitalize="none" maxLength={120} />
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" defaultValue={initial?.notes ?? ""} />
      </label>
      <SubmitButton>{submit}</SubmitButton>
    </ActionForm>
  );
}
