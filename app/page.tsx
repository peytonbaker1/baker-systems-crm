// Placeholder home page for the stage 0 skeleton.
// The real landing page (what it is, who it's for, sign up / sign in) comes in stage 1.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="text-3xl font-semibold">Baker Systems CRM</h1>
      <p className="max-w-md text-zinc-600">
        A simple CRM for keeping track of clients, conversations and follow-ups.
        Coming soon.
      </p>
    </main>
  );
}
