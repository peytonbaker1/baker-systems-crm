// Date helpers shared by pages.

/** "Dec 8, 2026, 3:45 PM" */
export function formatDateTime(value: string | Date): string {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** "Dec 8, 2026" */
export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** A "YYYY-MM-DD" date with no time (e.g. a report's run date), shown without timezone shifts. */
export function formatPlainDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** Value for an <input type="datetime-local">, in the browser's local time. */
export function toDateTimeInput(value: string | Date): string {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Value for an <input type="date">. */
export function toDateInput(value: string | Date): string {
  return toDateTimeInput(value).slice(0, 10);
}

/** From a datetime-local input back to the ISO text our API expects. */
export function fromDateTimeInput(value: string): string {
  return new Date(value).toISOString();
}
