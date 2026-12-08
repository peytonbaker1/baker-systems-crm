# Baker Systems CRM: board issues

One issue per heading. Owner on every issue: Peyton. Create them with the GitHub CLI (`gh issue create --title "..." --body "..."`) or by hand, then add them all to the project board under **To do**. Order = build order.

---

## 1. Project setup
Create the Next.js + TypeScript app, connect Neon Postgres, add `.env.example`, deploy the skeleton to Vercel.
- [ ] App runs locally
- [ ] `.env` gitignored; `.env.example` lists every variable name with blank values
- [ ] Skeleton is live at a public Vercel URL

## 2. Sign-in with Better Auth
Sign up, sign in, sign out. Users stored in our Neon database.
- [ ] New account can be created on the live URL
- [ ] Sign in / sign out work
- [ ] Passwords handled by Better Auth (never stored as plain text)

## 3. Protected pages
Everything except `/`, `/sign-in`, `/sign-up` needs an account.
- [ ] Signed-out visit to `/contacts` redirects to sign-in
- [ ] Shared `requireUser()` helper returns 401 for API calls without a session

## 4. Landing page
Public home page.
- [ ] Says what Baker Systems CRM is and who it's for in a few seconds
- [ ] Clear Sign up and Sign in buttons
- [ ] Looks fine on a phone

## 5. Contacts table + API
`contacts` table and API routes: list, create, get one, update, delete.
- [ ] Every query filters by the signed-in user
- [ ] Another user's contact returns 404
- [ ] Bad input returns 400 with a plain message

## 6. Contacts pages
List with search, new contact form, contact profile with edit and delete.
- [ ] Full create, view, edit, delete through the UI on the live URL
- [ ] Data survives refresh, sign-out and redeploy
- [ ] Second test account sees none of the first account's contacts

## 7. Activity log
`activities` table, API, and the log on the contact profile.
- [ ] Add an entry with type, body and date/time (defaults to now)
- [ ] Edit and delete entries
- [ ] Newest first, timestamps shown

## 8. Research reports: upload and list
`research_reports` table, upload a `research.html` to a contact, list reports on the profile.
- [ ] First: confirm a real `research.html` is self-contained and under ~4.5 MB
- [ ] Upload with title and run date
- [ ] Reports listed on the contact profile; delete works

## 9. Research reports: "See research results"
Full-screen report viewer.
- [ ] Big **See research results** button opens the latest report
- [ ] Report renders in a sandboxed iframe from an ownership-checked API route
- [ ] Another user's report URL returns 404

## 10. Tasks
`tasks` table, API, `/tasks` page, open tasks on the contact profile.
- [ ] Create, edit, mark done, delete
- [ ] Tasks linked to a contact show on that contact's profile

## 11. Workflow tables + runner
`workflow_rules` and `workflow_runs` tables; `runWorkflows(userId)` with the `days_after_created` trigger and `create_task` action (one file each, registries).
- [ ] Rule with `days: 0` creates one task per matching contact
- [ ] Running again creates nothing new (run log blocks repeats)
- [ ] Each firing adds a `workflow` activity on the contact
- [ ] Unknown trigger/action type logs an error run instead of crashing

## 12. Workflows admin page
`/admin/workflows`.
- [ ] List, create, edit, delete rules (name, trigger days, task title template, filter by kind)
- [ ] Enable/disable toggle
- [ ] **Run now** button and a list of recent runs

## 13. Voice capture: AI proposal
`/capture` page and `POST /api/capture` (Claude, server-side key).
- [ ] Dictated text becomes a proposal: contact fields, notes, activity summary, optional follow-up task
- [ ] Possible existing-contact matches found in code
- [ ] Nothing saved at this step

## 14. Voice capture: review and save
Review screen for the proposal.
- [ ] Every field editable
- [ ] Choose create new or add to an existing contact
- [ ] Confirm saves contact, `ai` activity (transcript in meta) and optional task
- [ ] Works on a phone end to end

## 15. README + final checks
- [ ] README: what it is and who it's for, live URL, setup commands in order, env var names, built with
- [ ] Fresh-clone test: follow the README exactly in a new folder
- [ ] Second-account isolation test on the live URL
- [ ] Phone test of the demo path: sign in → contact → See research results → capture
