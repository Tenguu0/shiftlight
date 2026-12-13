# Shiftlight

**The handover log for people who keep the lights on.**

Built for **Netlify Unwrapped Track 2** (theme: *work tools*, featured primitive: **Netlify Database**).

Every shift ends with knowledge in someone's head. Shiftlight catches it — handovers,
wins, watch-outs and hard lessons — stores it in Netlify Database, and hands the next
shift a morning briefing instead of a blank page.

## What it does

- **Shared board** — anyone can log a handover / win / watch-out / lesson with a tag,
  a name or desk, and an end-of-shift energy score (1–5). No account needed.
- **Morning briefing** — composed automatically from the newest rows of each type;
  one tap copies it into a team chat.
- **Patterns** — counts by type, most-logged tags, average energy, active days and
  voices, computed live with SQL aggregates.
- **Your year in shifts** — the same rows become a December year-in-review line.
- **Ownership without accounts** — the browser holds a random token; only its
  SHA-256 hash is stored, so you can delete your own entries and nobody else's.
- Sample entries are labelled “sample” so judges see a living board on first load.
  If the database is ever unreachable, the page falls back to a clearly labelled
  demo mode in the browser instead of breaking.

## How Netlify Database is the core (not a decoration)

- One Postgres table (`entries`), created by the migration in
  `netlify/database/migrations/`, applied automatically by the deploy.
- The `@netlify/database` dependency is what makes Netlify provision the database.
- A single Netlify Function (`netlify/functions/entries.mjs`) serves the whole API:
  board queries with type/search filters, `GROUP BY` pattern stats, inserts with a
  gentle anti-flood brake, and owner-token deletes — all parameterized SQL via
  `getDatabase()` / `db.sql`.
- Without the database there is no board, no briefing and no patterns: persistence
  across people, devices and days *is* the product.

## Run locally

```bash
npm install
npm run dev     # local mock server with the same API contract, http://localhost:4173
npm test        # end-to-end smoke test against that server
```

On Netlify, `netlify.toml` publishes `public/`, deploys the Function, and the
migration provisions + seeds the database. See `DEPLOY.md`.
