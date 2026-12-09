// Public landing page: what this is, who it's for, and how to get in.
import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-8 px-4 py-12">
      <div className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">Baker Systems CRM</p>
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">
          Keep track of every client, every conversation, and every follow-up.
        </h1>
        <p className="text-lg text-zinc-600">
          A simple CRM for small service businesses, starting with local contractors.
          Log calls and meetings, see a client&apos;s full history at a glance, and let
          follow-up reminders create themselves. Works on your phone.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/sign-up" className="btn btn-primary btn-big">
          Create a free account
        </Link>
        <Link href="/sign-in" className="btn btn-big">
          Sign in
        </Link>
      </div>

      <ul className="grid gap-3 text-sm text-zinc-700 sm:grid-cols-3">
        <li className="card">
          <strong className="block">Contacts</strong>People and companies, with notes and an address.
        </li>
        <li className="card">
          <strong className="block">Activity log</strong>Every call, text, email and meeting, newest first.
        </li>
        <li className="card">
          <strong className="block">Follow-ups</strong>Rules that add check-in tasks for you automatically.
        </li>
      </ul>
    </main>
  );
}
