// Browser-side helper for calling OUR API routes from pages.
// Pages never touch the database; they always go through /api/... like this.

/**
 * Call one of our API routes and return its JSON.
 * Throws an Error with the API's plain-language message if something goes wrong.
 */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method: options.method ?? "GET",
    headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 401) {
    // Session ran out: send them to sign in (a full reload on purpose, since this runs outside any component).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/sign-in";
    throw new Error("Please sign in again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error ?? `Something went wrong (error ${response.status}).`);
  }
  return data as T;
}

/** Records arrive as JSON, so their dates are strings. Json<Contact> describes that. */
export type Json<T> = {
  [K in keyof T]: T[K] extends Date ? string : T[K] extends Date | null ? string | null : T[K];
};
