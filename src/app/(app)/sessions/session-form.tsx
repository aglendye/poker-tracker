import { ActionForm, DateTimeField, SubmitButton } from "@/components/forms";
import type { ActionState } from "@/app/actions";
import { centsToInput } from "@/lib/money";

type Props = {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  gameTypes: { id: string; name: string }[];
  admins?: { id: string; username: string }[];
  initial?: {
    id: string;
    sessionName: string;
    gameTypeId: string;
    smallBlindCents: number | null;
    bigBlindCents: number | null;
    startedAt: Date;
    notes: string | null;
    hostUserId: string | null;
  };
  submit: string;
};

export function SessionForm({ action, gameTypes, admins, initial, submit }: Props) {
  const defaultName = `${new Date().toLocaleDateString("en-US", { weekday: "long", timeZone: process.env.APP_TZ || "America/New_York" })} game`;
  return (
    <ActionForm action={action}>
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="field">
        <span>Session name</span>
        <input name="sessionName" defaultValue={initial?.sessionName ?? defaultName} required maxLength={120} />
      </label>
      <label className="field">
        <span>Game</span>
        <select name="gameTypeId" defaultValue={initial?.gameTypeId ?? gameTypes[0]?.id} required>
          {gameTypes.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <div className="grid2">
        <label className="field">
          <span>Small blind</span>
          <input name="smallBlind" inputMode="decimal" placeholder="0.25" defaultValue={centsToInput(initial?.smallBlindCents)} />
        </label>
        <label className="field">
          <span>Big blind</span>
          <input name="bigBlind" inputMode="decimal" placeholder="0.50" defaultValue={centsToInput(initial?.bigBlindCents)} />
        </label>
      </div>
      <DateTimeField name="startedAt" label="Started" defaultValue={initial?.startedAt.toISOString()} />
      {admins && initial && (
        <label className="field">
          <span>Running it</span>
          <select name="hostUserId" defaultValue={initial.hostUserId ?? ""}>
            {admins.map((a) => (
              <option key={a.id} value={a.id}>
                {a.username}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" defaultValue={initial?.notes ?? ""} />
      </label>
      <SubmitButton>{submit}</SubmitButton>
    </ActionForm>
  );
}
