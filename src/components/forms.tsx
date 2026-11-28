"use client";

import { createContext, startTransition, useActionState, useContext, useState, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/actions";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

const PendingCtx = createContext(false);
function usePending() {
  const { pending } = useFormStatus();
  return useContext(PendingCtx) || pending;
}

/** Form bound to a server action that can return { error } or { ok }. */
export function ActionForm({
  action,
  children,
  className = "form",
  resetOnOk = false,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnOk?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // Submit manually so React doesn't clear the inputs when the server returns a validation error.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => formAction(fd));
  };
  return (
    <form onSubmit={onSubmit} className={className} key={resetOnOk ? (state?.ok ?? "") : undefined} aria-busy={pending}>
      {state?.error && (
        <div className="alert error" role="alert">
          {state.error}
        </div>
      )}
      {state?.ok && (
        <div className="alert ok" role="status">
          {state.ok}
        </div>
      )}
      <PendingCtx.Provider value={pending}>{children}</PendingCtx.Provider>
    </form>
  );
}

export function SubmitButton({
  children,
  className = "btn gold big block",
  pendingText,
  name,
  value,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const pending = usePending();
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending ? (pendingText ?? "Saving…") : children}
    </button>
  );
}

/** A destructive button that needs a second tap. Must sit inside a <form>. */
export function ConfirmSubmit({ label, confirmLabel = "Tap again to confirm", className = "btn danger block" }: { label: string; confirmLabel?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  const pending = usePending();
  if (!armed)
    return (
      <button type="button" className={className} onClick={() => setArmed(true)}>
        {label}
      </button>
    );
  return (
    <button type="submit" className={className.replace("danger", "red")} disabled={pending} onBlur={() => setArmed(false)} autoFocus>
      {pending ? "Working…" : confirmLabel}
    </button>
  );
}

/** Dollar input with optional quick-pick amounts. */
export function MoneyInput({
  name = "amount",
  defaultValue = "",
  quick,
  autoFocus,
  label = "Amount",
}: {
  name?: string;
  defaultValue?: string;
  quick?: number[];
  autoFocus?: boolean;
  label?: string;
}) {
  const [v, setV] = useState(defaultValue);
  return (
    <div className="field">
      <span>{label}</span>
      <div className="money-input">
        <input
          name={name}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={v}
          onChange={(e) => setV(e.target.value)}
          autoFocus={autoFocus}
          aria-label={label}
        />
      </div>
      {quick && (
        <div className="quick-amounts">
          {quick.map((q) => (
            <button key={q} type="button" className="btn small" onClick={() => setV(String(q))}>
              ${q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** datetime-local in the device's time zone, submitted as an ISO string. */
export function DateTimeField({ name, label, defaultValue }: { name: string; label: string; defaultValue?: string }) {
  const toLocal = (d: Date) => {
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  };
  const [local, setLocal] = useState(() => toLocal(defaultValue ? new Date(defaultValue) : new Date()));
  const iso = local ? new Date(local).toISOString() : "";
  return (
    <label className="field">
      <span>{label}</span>
      <input type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} />
      <input type="hidden" name={name} value={iso} />
    </label>
  );
}
