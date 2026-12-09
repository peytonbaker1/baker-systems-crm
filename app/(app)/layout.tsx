// Shell for every signed-in page (contacts, tasks, capture, workflows).
// This is the REAL sign-in check for pages: the session is verified on the
// server, and a signed-out visitor is redirected before anything renders.
import { NavBar } from "@/components/nav-bar";
import { getCurrentUser } from "@/lib/session";

// Blocks on the session read so a signed-out visitor gets a real redirect.
export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <>
      <NavBar userName={user.name} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
