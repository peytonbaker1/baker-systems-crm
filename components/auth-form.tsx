"use client";
// One form for both sign-up and sign-in (sign-up also asks for a name).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isSignUp = mode === "sign-up";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const result = isSignUp
      ? await authClient.signUp.email({ name, email, password })
      : await authClient.signIn.email({ email, password });
    setBusy(false);

    if (result.error) {
      setError(result.error.message ?? "Something went wrong. Please try again.");
      return;
    }
    router.push("/contacts");
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-12">
      <div>
        <Link href="/" className="text-sm font-semibold text-blue-700">
          Baker Systems CRM
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{isSignUp ? "Create your account" : "Sign in"}</h1>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4">
        {isSignUp && (
          <div>
            <label className="label" htmlFor="name">Your name</label>
            <input id="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="input"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignUp ? "new-password" : "current-password"}
          />
          {isSignUp && <p className="muted mt-1">At least 8 characters.</p>}
        </div>

        {error && <p className="error-text">{error}</p>}

        <button type="submit" className="btn btn-primary w-full" disabled={busy}>
          {busy ? "One moment…" : isSignUp ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className="text-center text-sm text-zinc-600">
        {isSignUp ? (
          <>Already have an account? <Link href="/sign-in" className="font-medium text-blue-700">Sign in</Link></>
        ) : (
          <>New here? <Link href="/sign-up" className="font-medium text-blue-700">Create an account</Link></>
        )}
      </p>
    </main>
  );
}
