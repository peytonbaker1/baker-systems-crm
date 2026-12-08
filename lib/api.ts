// Small helpers shared by every API route, so each route reads the same way:
//   1. const user = await requireUser(); if (user instanceof Response) return user;
//   2. const body = await readBody(request, someSchema); if (body instanceof Response) return body;
//   3. call a service, passing user.id
//   4. if the service says "not found" (null), return notFound()
import type { z } from "zod";

export function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

// Used both when a record doesn't exist AND when it belongs to someone else,
// so nobody can find out that another user's record exists.
export function notFound(what = "Record") {
  return Response.json({ error: `${what} not found.` }, { status: 404 });
}

/** Parse the JSON body and check it against a zod schema. Returns the data or a 400 response. */
export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T> | Response> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return badRequest("The request body must be JSON.");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.length ? `${issue.path.join(".")}: ` : "";
    return badRequest(`${field}${issue.message}`);
  }
  return result.data;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Ids in our tables are UUIDs. Anything else can't exist, so routes answer 404 early. */
export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

// The shape of a dynamic route's second argument, e.g. /api/contacts/[id].
export type IdParams = { params: Promise<{ id: string }> };
