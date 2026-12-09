# Baker Systems CRM

A simple CRM for small service businesses, starting with local contractors. Keep every client in one place, log every call, text, email and meeting, attach research reports, and let follow-up tasks create themselves.

Built for Peyton Baker (Baker Systems) to manage his own contractor clients, and as his capstone for the MTC AI-Enabled Full-Stack Developer program. Works on a phone.

**Live app:** https://baker-systems-crm.vercel.app

## What it does

- **Accounts:** sign up, sign in, sign out. Each user only ever sees their own data.
- **Contacts:** people or companies, with phone, email, address and notes. Search by name, company, email or phone.
- **Activity log:** a timestamped history on every contact (notes, calls, voicemails, emails, meetings, texts), newest first. Add, edit or delete any entry.
- **Tasks:** a to-do list across all contacts, plus each contact's open tasks on their profile.
- **Research reports:** upload a `research.html` from the AEO engine to a client and open it full screen with **See research results**.
- **Workflows:** rules like "30 days after a contact is created, add a task: Check in with {{contact.name}}". Manage them at `/admin/workflows` and press **Run now**. Each rule fires once per contact, and every firing is logged on the contact.
- **Voice capture:** after a meeting, dictate into `/capture` with your phone keyboard's microphone. Claude turns it into a proposed contact, activity entry and follow-up task; you review and edit everything before anything is saved.

## Run it locally

You need Node.js 20+ and a free [Neon](https://neon.tech) Postgres database.

```bash
git clone https://github.com/peytonbaker1/baker-systems-crm.git
cd baker-systems-crm
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

1. `DATABASE_URL`: in the Neon dashboard, click **Connect** and copy the pooled connection string.
2. `BETTER_AUTH_SECRET`: make a random secret with
   `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`
3. `BETTER_AUTH_URL`: `http://localhost:3000`
4. `ANTHROPIC_API_KEY` (optional): only needed for voice capture.
5. `AI_ALLOWED_EMAILS` (optional): the email(s) you'll sign up with, comma-separated, to turn on voice capture for those accounts. Everyone else sees "AI capture is in private pilot."

Then create the tables and start the app:

```bash
npx drizzle-kit push
npm run dev
```

Open http://localhost:3000 and create an account.

## Environment variables

| Name | What it's for |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string |
| `BETTER_AUTH_SECRET` | Secret used to sign sign-in sessions |
| `BETTER_AUTH_URL` | The app's base URL |
| `ANTHROPIC_API_KEY` | Claude API key for voice capture (server-side only) |
| `ANTHROPIC_MODEL` | Optional Claude model, defaults to `claude-sonnet-5-5` |
| `AI_ALLOWED_EMAILS` | Comma-separated emails allowed to use AI capture. Empty or missing = nobody |

Secrets live only in `.env.local` (never committed) and in Vercel's environment settings.

## How it's built

- **Next.js 16** (App Router) + **TypeScript**, styled with **Tailwind CSS**
- **Neon Postgres** with **Drizzle ORM** (`drizzle/schema.ts`, applied with `npx drizzle-kit push`)
- **Better Auth** for email + password accounts
- **Claude API** (`@anthropic-ai/sdk`) for voice capture
- Deployed on **Vercel**

How the code is organised:

- `app/` holds the pages, and `app/api/` the API routes. Pages never touch the database; they call the API.
- `services/` has one file per table, with every query. Each query filters on the signed-in user's id, so another user's record looks the same as a missing one (404).
- `providers/` has the outside connections: `neon` (database) and `anthropic` (Claude).
- `lib/workflows/` is the workflow runner. Each trigger and action type is one file plus one line in its registry.
