// lib/money.ts
// Money utilities — integer minor units, AFN only currency.
// All amounts stored as integer minor units (e.g. 100 AFN = 10000 puls).

/** Convert a major-unit amount (e.g. 12.34) to integer minor units (1234). */
export function toMinor(major: number): number {
  return Math.round(major * 100);
}

/** Convert integer minor units back to a major-unit number (e.g. 1234 -> 12.34). */
export function fromMinor(minor: number): number {
  return minor / 100;
}

/** Round a major-unit amount to 2 decimal places. */
export function roundCurrency(major: number): number {
  return Math.round(major * 100) / 100;
}

/** Format a major-unit amount with AFN currency symbol. */
export function formatMoney(amount: number): string {
  return `AFN ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Format integer minor units with AFN currency symbol. */
export function formatMinor(minor: number): string {
  return formatMoney(fromMinor(minor));
}

/** Split an amount into integer minor-unit parts that sum exactly to the total. */
export function splitMinor(totalMinor: number, parts: number[]): number[] {
  const sum = parts.reduce((a, b) => a + b, 0);
  if (sum <= 0 || parts.length === 0) return parts.map(() => 0);
  const result = parts.map((p) => Math.round((p / sum) * totalMinor));
  // Fix rounding drift on last element
  const drift = totalMinor - result.reduce((a, b) => a + b, 0);
  result[result.length - 1] += drift;
  return result;
}