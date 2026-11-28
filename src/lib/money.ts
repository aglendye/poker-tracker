// All money is integer cents. Inputs are dollars ("50", "12.5", "$1,200.00").

export function parseDollars(input: FormDataEntryValue | null | undefined): number | null {
  if (typeof input !== "string") return null;
  const s = input.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** "$1,234.50" or "$50" (drops .00). */
export function fmt(cents: number): string {
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = dollars.toLocaleString("en-US") + (rem ? "." + String(rem).padStart(2, "0") : "");
  return (cents < 0 ? "−$" : "$") + body;
}

/** Always shows a sign: "+$35", "−$70", "$0". */
export function fmtSigned(cents: number): string {
  if (cents === 0) return "$0";
  return (cents > 0 ? "+" : "") + fmt(cents);
}

/** For pre-filling inputs: 5000 → "50", 1250 → "12.50". */
export function centsToInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  const abs = Math.abs(cents);
  return abs % 100 ? (abs / 100).toFixed(2) : String(abs / 100);
}

/** CSS class for a balance or net: positive = bank owes the player. */
export function tone(cents: number): "pos" | "neg" | "zero" {
  return cents > 0 ? "pos" : cents < 0 ? "neg" : "zero";
}

export function blinds(sb: number | null, bb: number | null): string {
  if (sb == null && bb == null) return "";
  return `${sb != null ? fmt(sb) : "?"} / ${bb != null ? fmt(bb) : "?"}`;
}
