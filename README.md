# Baker Systems CRM

A simple CRM for small service businesses (starting with local contractors) to track clients, every conversation, and follow-ups.

Capstone project for the MTC AI-Enabled Full-Stack Developer program. Full README (live URL, setup steps, env vars) comes in the final stage.

## Quick local setup (work in progress)

```bash
npm install
cp .env.example .env.local   # then fill in the values
npx drizzle-kit push         # create the tables in your Neon database
npm run dev
```

Built with Next.js (App Router) + TypeScript, Neon Postgres, Drizzle ORM, Better Auth, deployed on Vercel.
