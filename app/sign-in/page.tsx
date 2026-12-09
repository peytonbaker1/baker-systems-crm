// Sign-in page. Already signed in? Skip straight to contacts.
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getOptionalUser } from "@/lib/session";

// Reads the session on every request, so it can't be pre-built.
export const instant = false;

export default async function SignInPage() {
  if (await getOptionalUser()) redirect("/contacts");
  return <AuthForm mode="sign-in" />;
}
