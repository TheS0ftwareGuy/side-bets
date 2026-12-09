# Side Bets

Private prediction markets for you and your friends. Agree on the odds, bet pretend coins, settle up in ice cream.

**Live site:** https://thes0ftwareguy.github.io/side-bets/

## What's in here

| Path | What it is |
| --- | --- |
| `src/` | The app: `core.js` (game rules and math), `views.js` (screens), `cloud.js` (accounts, data, realtime, photos), `gate.js` (sign-in and invite pages), `group.js` (group admin page), styles and the HTML shell |
| `supabase/schema.sql` | The whole database: tables, row-level security rules, server functions, storage buckets. Safe to re-run. |
| `supabase/rocket.sql` | Update 2: Rocket League jackpots (cards, tournaments, hidden picks, results, server-side settling) and per-account settings. Run after `schema.sql`. Safe to re-run. |
| `supabase/pool.sql` | Update 2.1: global bets are pools (stakes table, joining rules, 1v1 → global conversion, protections on pool markets). Run after `rocket.sql`. Safe to re-run. |
| `supabase/footy.sql` | Update 3 (Matchday): Premier League and Champions League games, bets against the bank, the sync function's bookkeeping. Run after `pool.sql`. Safe to re-run. |
| `supabase/functions/footy-sync/index.ts` | Update 3: the score sync. Deploy as the `footy-sync` Edge Function with JWT verification off. Main feed: Bzzoiro Sports Data (secret `BSD_KEY`). Backup for final scores: football-data.org (secret `FOOTBALL_DATA_KEY`, optional). Odds backup: The Odds API (`ODDS_API_KEY`, optional). |
| `supabase/survivor.sql` | Update 3: the Survivor jackpot (runs, secret picks through `sv_pick`). Run after `footy.sql`. Safe to re-run. |
| `supabase/ranked.sql` | Update 3.1: Rocket League Ranked (bets against Vinnie and crowd bounties on tournaments). Run after `rocket.sql`. Safe to re-run. |
| `supabase/footy-cron.sql` | Update 3: runs `footy-sync` every minute with pg_cron. Run after deploying the function. |
| `scripts/build.mjs` | Builds the static site into `dist/` |
| `.github/workflows/` | Deploys to GitHub Pages on every push to `main`, and pings the database every 3 days so the free project never pauses |

## How it works

- **Hosting:** GitHub Pages (free), built by GitHub Actions.
- **Backend:** Supabase free tier: Postgres, email and password sign-in, realtime updates, photo storage.
- **Security:** every table has row-level security. People only see their own groups; a 1v1 is visible only to its two players; secret forecasts only to their owner. The publishable key in `src/config.js` is meant to be public; the database rules decide what each signed-in person can do.
- **Groups:** up to 50 people each. Admins make invite links (one person or anyone, 7 days), seat links for people who already have history, and comeback links for lost logins.

## Run it locally

```sh
npm install
npm run build
npm run serve   # http://localhost:5173/side-bets/
```

The front page also has a demo mode with sample bets that needs no account.

## Changing the database

Edit `supabase/schema.sql` (or `supabase/rocket.sql`, `supabase/pool.sql`), then paste it into the Supabase SQL editor and run it. It only adds or replaces what changed.
