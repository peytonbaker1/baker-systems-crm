// Who is signed in? Two helpers, one for pages and one for API routes.
import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { auth } from "./auth";

export type CurrentUser = { id: string; name: string; email: string };

/** The signed-in user, or null. */
export async function getOptionalUser(): Promise<CurrentUser | null> {
  // Wait for a real request. Without this, Next.js may try the lookup during a
  // pre-render pass that cuts off database calls, and wrongly decide "signed out".
  await connection();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
}

/** For pages and layouts: the signed-in user, or a redirect to /sign-in. */
export async function getCurrentUser(): Promise<CurrentUser> {
  const user = await getOptionalUser();
  if (!user) redirect("/sign-in");
  return user;
}

/**
 * For API routes: the signed-in user, or a ready-made 401 response.
 * Every API route starts with:
 *   const user = await requireUser();
 *   if (user instanceof Response) return user;
 */
export async function requireUser(): Promise<CurrentUser | Response> {
  const user = await getOptionalUser();
  if (!user) {
    return Response.json({ error: "You need to sign in first." }, { status: 401 });
  }
  return user;
}

/**
 * May this user use features that call the Claude API (they cost money)?
 * Only emails listed in AI_ALLOWED_EMAILS (comma-separated) are allowed.
 * If the variable is missing or empty, NOBODY is allowed ("fail closed"),
 * so a forgotten setting can never open the paid API to every sign-up.
 * Server-only: process.env.AI_ALLOWED_EMAILS is never sent to the browser.
 */
export function canUseAI(user: CurrentUser): boolean {
  const allowed = (process.env.AI_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== "");
  return allowed.includes(user.email.trim().toLowerCase());
}

/** The message every AI feature shows to users who aren't on the allowlist. */
export const AI_PILOT_MESSAGE = "AI capture is in private pilot.";
