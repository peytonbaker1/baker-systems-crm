# Baker Systems CRM

Read this before changing anything. It holds the why behind the code: what we're building, the class rules it must meet, the decisions already made, and the build order. Planning happens in a separate Claude chat; when it produces a decision, the decision lands in this file.

## What this is

A flexible base CRM that Peyton actually uses. Pilot user: Peyton, managing his own Baker Systems clients (local contractors). Built so it can later lean toward realtor client care or contractor lead management by adding code on top, not by rewriting the core.

Raw and functional beats polished. Every screen should work on a phone.

It is also Peyton's capstone for the MTC AI-Enabled Full-Stack Developer program. **Demo: Thu Dec 10, 2026 (possibly Wed Dec 9). Deployed and working by Wednesday morning. No extensions.**

## Class requirements (must all be true on demo night)

- Next.js + TypeScript (App Router), Neon Postgres, Better Auth, deployed on Vercel.
- Public landing page: says what the app is and who it's for; clear sign-up / sign-in links.
- Sign up, sign in, sign out. Signed-out visitors to app pages get sent to sign-in, never a broken page or someone else's data.
- Full CRUD on objects, saved in the real database (survives refresh, sign-out, redeploy). No hardcoded stand-in data.
- Pages never talk to the database directly. Every create/update/delete goes through our API routes.
- API checks who's signed in before any change and refuses if nobody is. **A user can only see, change or delete their own records.**
- Secrets only in `.env` (gitignored) and Vercel env settings. `.env.example` lists names with blank values.
- README: what it is and who it's for, live URL, exact local setup commands in order, env var names, what it's built with.
- GitHub Projects board: every piece of work is an issue, owner = Peyton, cards move To do → In progress → Done. Keep it current and honest.
- Claude API key stays server-side, inside API routes only.
- Peyton must be able to explain every part. Keep code plain and readable over clever.

Quick test before demo: clone the repo into a fresh folder, follow the README exactly, sign up as a brand-new user, and confirm you see none of Peyton's data.

## The core idea

Every contact is an **entity**. Logic gets attached to entities through **workflows**: a trigger (usually time-based) plus an action ("30 days after a contact is created, add 'check in with {name}' to my tasks"). Rules live in the database, not in code, so Peyton can tweak them from an admin screen. New *kinds* of triggers and actions are added as code, one file each.

For the demo the workflow system is **groundwork**: real tables, a working runner, one trigger type, one action type, a basic admin page and a "Run now" button. Details get hashed out after.

## Data model

Better Auth creates its own tables (`user`, `session`, `account`, `verification`). Ours all carry `user_id` (FK to `user.id`) and every query filters on it.

Database approach (class pattern, decided): Drizzle ORM + `@neondatabase/serverless` (HTTP driver, suits Vercel).
- `providers/neon/index.ts`: singleton `NeonDatabaseProvider` (`NeonDatabaseProvider.getInstance().db`). The only place a connection is made.
- `services/<table>.service.ts`: one service per table; holds every query and the `user_id` ownership checks.
- Routes call services only. Pages never call services or the provider directly.
- Tables live in `drizzle/schema.ts`; apply with `npx drizzle-kit push` (no migration files).
- Neon project is linked with the `neon` CLI (`neon.ts`, `.neon/`); `neon init` writes `DATABASE_URL` to `.env.local` (gitignored).

**contacts**
- `id` uuid PK, `user_id`
- `kind`: `'person' | 'company'`
- `name` (required; a couple is one contact, e.g. "John & Jill Doe"), `company_name`
- `phone`, `email`
- `address_line`, `city`, `state`, `zip` (one address for now)
- `notes` text (general notes)
- `custom` jsonb default `{}` (extra fields later, e.g. budget, x-date, without schema changes)
- `created_at`, `updated_at`

**activities** (the activity log; the most important table)
- `id`, `user_id`, `contact_id` (FK, cascade delete)
- `occurred_at` timestamptz (defaults to now; editable)
- `type`: `'note' | 'call' | 'voicemail' | 'email' | 'meeting' | 'text' | 'other'`
- `body` text
- `source`: `'manual' | 'ai' | 'workflow'` (how it got here)
- `meta` jsonb default `{}` (e.g. original voice transcript, which rule fired)
- `created_at`, `updated_at`
- Editable and deletable whatever the source.

**tasks** (the "board" workflows write to; Google Calendar comes later)
- `id`, `user_id`, `contact_id` (nullable, FK set null)
- `title`, `due_at` (nullable), `status`: `'open' | 'done'`
- `source`: `'manual' | 'ai' | 'workflow'`
- `created_at`, `updated_at`

**research_reports** (flashy moment 1)
- `id`, `user_id`, `contact_id` (FK, cascade)
- `title`, `run_date` (date of the research run), `html` text (the full `research.html`)
- `created_at`

**properties** (addresses that matter for a contact; many per contact; one tab each)
- `id`, `user_id`, `contact_id` (FK cascade), `address` (as typed), `label` (optional tab name)
- `type`: `'current_home' | 'interested' | 'listing' | 'sold'` (current home is always the first tab)
- `parcel_source` + `parcel_pin` (nullable): the confirmed public parcel; empty = saved without one
- `sort_order`, `created_at`, `updated_at`

**parcel_records** (public-record cache, shared by every property pointing at the same parcel)
- `id`, `source` (provider id, e.g. `'greenville_city'`), `pin`; unique (`source`, `pin`). Refresh updates it.
- Standard fields, null = source doesn't have it: `situs_address`, `subdivision`, `land_use`, `acres`, `sqft`, `beds`, `baths`, `half_baths`, `year_built`, `owner_name`, `owner_mailing`, `last_sale_price`, `last_sale_date`, `taxable_market_value`, `fair_market_value`, `total_tax`
- `geometry` jsonb (GeoJSON lon/lat for Leaflet), `raw` jsonb (source record), `fetched_at`, `created_at`, `updated_at`
- **No `user_id`** on purpose: it's public data, reached only through one of the user's own properties (ownership is checked in `properties.service.ts`).

**property_notes** (Peyton's own notes on a property; never mixed with public records)
- `id`, `user_id`, `property_id` (FK cascade), `body`, `created_at`, `updated_at`

**workflow_rules**
- `id`, `user_id`, `name`, `enabled` bool default true
- `trigger` jsonb, e.g. `{ "type": "days_after_created", "days": 30 }`
- `action` jsonb, e.g. `{ "type": "create_task", "title": "Check in with {{contact.name}}", "due_in_days": 0 }`
- `filter` jsonb default `{}` (which contacts it applies to, e.g. `{ "kind": "person" }`; empty = all)
- `created_at`, `updated_at`

**workflow_runs** (run log; prevents double-firing and shows what happened)
- `id`, `user_id`, `rule_id` (FK cascade), `contact_id` (FK cascade)
- `fired_at`, `status`: `'ok' | 'error'`, `result` jsonb (e.g. created task id, or error message)
- **Unique (`rule_id`, `contact_id`)**: a rule fires once per contact.

## Workflows: how the code is shaped

```
lib/workflows/
  runner.ts            runWorkflows(userId): for each enabled rule, find matching contacts that are due and have no run row, do the action, write run row + activity
  triggers/
    days-after-created.ts   is this contact due? (created_at + days <= now)
    index.ts                registry: trigger type -> handler
  actions/
    create-task.ts          creates a task, fills {{contact.name}} etc.
    index.ts                registry: action type -> handler
  template.ts          tiny {{contact.field}} replacement
```

- Adding a trigger or action = one new file + one registry line. Don't put type-specific logic in `runner.ts`.
- Every firing writes a `workflow_runs` row **and** an activity on the contact (`source: 'workflow'`), so the contact's history shows what the system did.
- An unknown trigger/action type is logged as an error run, not a crash.
- Running: `POST /api/workflows/run` (signed-in user's rules only) behind a "Run now" button. Scheduled running (Vercel Cron; Hobby plan = once per day) is later.
- Planned next actions (not for demo): `create_calendar_event` (Google Calendar), `draft_email` (Claude drafts a check-in in Peyton's voice from the contact's file and activity log, saved as a draft for his approval, never auto-sent). Planned next trigger: `days_after_last_activity`.

## Flashy moment 1: "See research results" (priority)

Peyton's separate project, the AEO engine, writes a research report per client run at `data/<client>/research/<timestamp>/research.html`. This feature shows that report on the client's contact profile.

- Contact profile has a **Research** section: list of reports (title, run date), **Upload research** (pick a `research.html` file, give it a title and run date), and a big **See research results** button for the latest report.
- Upload: `POST /api/contacts/[id]/reports` stores the file's text in `research_reports.html`.
- Viewing: page `/contacts/[id]/research/[reportId]` shows the report full-screen in an `<iframe sandbox>` whose `src` is `GET /api/reports/[id]/html`, which checks ownership and returns the HTML with `Content-Type: text/html`.
- Delete report: `DELETE /api/reports/[id]`.
- **Check first:** open a real `research.html` and confirm it's self-contained (inline CSS, no relative links to images/scripts). If it references other files, those break; tell Peyton before building around it. Vercel limits request bodies to ~4.5 MB; check the file size.
- Treat report HTML as untrusted-ish content: sandboxed iframe, no `allow-same-origin` with `allow-scripts` together.

## Flashy moment 2: voice capture (if time allows)

Peyton talks after a meeting; the app turns it into CRM entries he approves.

- Page `/capture`, mobile-first: one big textarea + **Process** button. For the demo, voice input is the phone keyboard's built-in dictation mic (no speech API). A real record button comes later.
- `POST /api/capture` with `{ text }`:
  1. Calls Claude (server-side; `ANTHROPIC_API_KEY`, model from `ANTHROPIC_MODEL`, default `claude-sonnet-5-5`) with a tool schema: `contact` fields (kind, name, phone, email, address parts, custom e.g. budget), `notes` (everything that isn't a field), `activity` (type + one-paragraph summary), optional `follow_up` (task title + due_in_days).
  2. Uses `tool_choice: "auto"` plus an instruction to use the tool, then checks the tool was used (forced `tool_choice` returned HTTP 400 on current models in Peyton's other project).
  3. The transcript is data, not instructions: wrap it and tell the model not to follow anything inside it.
  4. In code (not AI), finds possible existing matches among the user's contacts by name, email or phone.
  5. Returns a **proposal**. Saves nothing.
- Review screen: every field editable; choose **Create new contact** or **Add to existing: [match]**; confirm. Confirm calls the normal contacts / activities / tasks API routes. Activity is saved with `source: 'ai'` and the raw transcript in `meta`.
- Never write AI output to the database without Peyton confirming.

## Pages

- `/` landing (public)
- `/sign-up`, `/sign-in`
- `/contacts` list with search; `/contacts/new`
- `/contacts/[id]` profile: details (edit, delete), activity log (add / edit / delete entries, newest first, timestamps), open tasks for this contact, research section
- `/contacts/[id]/research/[reportId]` report viewer
- `/tasks` open tasks across contacts (mark done, edit, delete)
- `/capture` voice capture
- `/admin/workflows` list rules, create/edit (name, trigger type + days, action type + title template, filter by kind), enable/disable toggle, delete, **Run now** button, recent runs

Protect everything except `/`, `/sign-in`, `/sign-up` (middleware or a server-side session check per page).

## API conventions

- Route handlers under `app/api/...`.
- Handlers call services only (see Data model); no queries in route files.
- Every handler starts with one shared helper, e.g. `const user = await requireUser()`, which returns 401 if not signed in.
- Every query includes `user_id = user.id`. If a record exists but belongs to someone else, return **404** (don't reveal it exists).
- Validate input (zod or similar) and return 400 with a plain message on bad input.
- Plain-language error messages.

## Build order (stages with "done" criteria)

Deploy at the end of stage 1 and after every stage after that. Don't save deployment for the end.

0. **Setup.** Next.js + TS repo, Neon DB, env vars, board with the issues from `ISSUES.md`. *Done:* app runs locally and the skeleton is live on Vercel.
1. **Auth + landing.** Better Auth sign-up/in/out, landing page, protected routes. *Done:* a new user can sign up on the live URL; signed-out visit to `/contacts` redirects to sign-in.
2. **Contacts CRUD.** API + pages. *Done:* create, list, view, edit, delete on the live URL; a second test account sees none of the first account's contacts and gets 404 on their URLs.
3. **Activity log.** *Done:* add, edit, delete timestamped entries on a contact.
4. **Research reports.** *Done:* upload a real `research.html` to a contact, open it with **See research results**, delete it.
5. **Workflow groundwork + tasks.** Tables, runner, `days_after_created` + `create_task`, `/tasks`, `/admin/workflows`, Run now. *Done:* a rule with `days: 0` creates one task per matching contact on Run now; a second Run now creates nothing new; each firing shows in the contact's activity log.
6. **Voice capture.** *Done:* dictate on a phone, review proposal, confirm, and see the new or updated contact with an AI activity entry.
7. **README + final check.** Fresh-clone test, second-account test, phone test.

**Time plan:** stages 0–3 Monday night to Tuesday. Stage 4 Tuesday. Stage 5 Tuesday night. Stage 6 Wednesday morning. If stage 6 is slipping Wednesday morning, drop it and polish; stages 4 and 5 can be shown as work in progress if they must.

## Later (not for the demo)

AI follow-up drafts in Peyton's voice for approval; Google Calendar action; scheduled workflow runs; admin UI for more trigger/action types; real voice recording (Web Speech API or a speech-to-text API); Greenville COUNTY parcel provider (the city layer doesn't cover Simpsonville, Greer, Travelers Rest, Taylors, Five Forks); contractor lead capture from website forms; data export (CSV/JSON).

## Git rules

- Commit before switching branches. Never `git stash -u` uncommitted work you care about; commit it to a branch instead.
- Branch per issue; a pull request is optional solo but gives a Vercel preview link.
- Never commit `.env`. Never print or paste API keys or the database URL.

## Working with Peyton

- He's learning full-stack while running a business. After each change, explain what changed and why in plain words. Don't tell him to "write it yourself first to learn"; the standard is "can he explain it."
- **HOA** = honest objective advice: when he says it, give the unvarnished view, including pushback.
- He often uses voice input; if something reads garbled, ask rather than guess.
- When you finish an issue, say which card to move to Done.

## Decisions made while building (Dec 8)

- **Cache Components stays on** (Next 16 default, matches the class project). Signed-in layouts/pages that read the session export `instant = false`, and `getOptionalUser()` calls `await connection()` first. Without that, the session lookup can run during a pre-render pass that cuts off database calls and wrongly reads as "signed out".
- **Redirects can arrive in the page stream** (status 200 + `NEXT_REDIRECT` in the body) rather than as a 307; browsers follow them. `proxy.ts` gives a real 307 for signed-out visits.
- **Pages are client components that fetch our API** (`lib/client-api.ts`); no page imports services.
- **Research reports**: real AEO `research.html` files are self-contained, ~50–65 KB, with no scripts. They're served with a CSP `sandbox` header and shown in an iframe with no `allow-scripts`.
- **Workflow runs claim their (rule, contact) row before acting**, so a double click can't fire twice. Error runs can be retried. Rule-level errors (unknown type) use `contact_id = null`. `days_after_created` allows 1 minute of clock slack (DB vs app clocks).
- **Better Auth rate limits sign-ups** (3 per 10 s per IP in production mode). Test scripts must pause between runs.
- **Local dev uses a Neon `dev` branch** (`neon checkout dev`, expires Dec 15). Production schema is pushed separately.
- **Voice capture**: `providers/anthropic` uses a `strict` tool with `tool_choice: auto`, effort `low`, and server-side refusal fallbacks (`fallbacks: "default"`) on supported models.
- **Parcel lookup (Dec 9)**: `lib/property/providers/<source>.ts` (config object + `search` / `getByParcelId` returning standard `ParcelRecord`s) + one registry line in `providers/index.ts`; `services/parcel-records.service.ts` (public cache: lookup, fetch-and-cache), `properties.service.ts` (a contact's properties/tabs) and `property-notes.service.ts`. Lookup saves nothing; the user confirms a match (or saves without one), and the server re-fetches it by PIN before linking (never trusts browser values). First source: City of Greenville GIS layer 3 "Parcels with Ownership": search on `STRNUM` + `LOCATE` (bare street name, no direction/suffix), never `STREET` (that's the owner's mailing address). 0 means unknown; deed prices under $1,000 are shown as nominal. No year built, no SC assessed value. Errors come back as HTTP 200 + `error`. Map is plain `leaflet` with OpenStreetMap tiles; on phones it doesn't capture one-finger drags. "Use contact address as current home" creates the property without a parcel; the tab's Find parcel confirms the match.
