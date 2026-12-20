# Volley Bingo

@AGENTS.md

## What this app is

A volleyball-themed multiplayer bingo web app. People sign in, join a game
with a short code, and each get their own unique 5x5 card. Squares are things
that happen in a match (an ace, a service error, a long rally, a libero dig).
Marking squares and checking for bingo (rows, columns, diagonals) happens
live, and everyone in the game sees a "Bingo!" as soon as it happens.

## Stack

- **Next.js 16** (App Router, TypeScript, Tailwind CSS 4), code under `src/`.
  This Next.js version differs from older ones: `middleware.ts` is now
  `src/proxy.ts`, and `cacheComponents` is on. Check
  `node_modules/next/dist/docs/` before using an API you're unsure of.
- **Supabase** for sign-in (Auth), the Postgres database, and Realtime.
- **Vercel** for hosting. It deploys `main` automatically, and every pull
  request gets its own preview link.

Goal: as little infrastructure as possible. Stay on free tiers unless the
team decides otherwise.

## Running it locally

1. `npm install`
2. `cp .env.example .env.local` and fill in the two Supabase values
   (Supabase dashboard -> Project Settings -> API Keys).
   The app builds and the home page loads without them; anything that talks
   to Supabase needs them.
3. `npm run dev`, then open http://localhost:3000

Checks (CI runs these on every PR): `npm run lint` and `npm run build`.

## Where things live

- `src/app/` pages and layouts (App Router).
- `src/lib/supabase/client.ts` Supabase client for Client Components.
- `src/lib/supabase/server.ts` Supabase client for Server Components,
  Server Actions and Route Handlers. Create one per request.
- `src/lib/supabase/proxy.ts` + `src/proxy.ts` refresh the login session on
  each request. Don't put code between `createServerClient` and `getClaims()`.
- `supabase/migrations/` database schema as SQL files, applied in name order.

## Data model

See `supabase/migrations/20261220000000_initial_schema.sql`.

- `profiles` one per user (display name), created automatically on sign-up.
- `games` host, `join_code` (4-8 uppercase letters/digits), `status`
  (`lobby` / `active` / `finished`), `square_pool` (at least 24 squares).
- `players` who joined which game.
- `cards` one per player per game: `squares` (25, row order, index 12 is the
  `FREE` space) and `marks` (25 booleans, same order, free space starts true),
  plus `bingo_at`. Squares can never change after a card is created (a
  database trigger enforces it).

**Marks are stored per card, not per game.** That keeps both marking modes
possible without a schema change (see below).

Row level security is on for every table. Game members can see every card in
their game; only the owner can mark their own card. Realtime is enabled on
`games` and `cards`.

## Open decision: how squares get marked

1. **Players mark their own squares** (honor system). Simplest, fastest to ship.
2. **A host/caller marks events** and every card updates automatically.

**Current lean: build option 1 first, add caller mode later. Not confirmed
yet.** Caller mode would be a host screen that writes marks onto every card
in the game (and would need a host update policy on `cards`).

## Conventions

- TypeScript everywhere. Prefer Server Components; add `"use client"` only
  where a component needs state, effects or browser APIs.
- Never commit secrets. Real keys go in `.env.local` (git-ignored) and in
  Vercel's environment variables. Only `.env.example` is committed.
- Database changes go in a **new** migration file in `supabase/migrations/`
  named `YYYYMMDDHHMMSS_short_description.sql`. Never edit a migration that
  has already been applied.
  Merging to `main` applies new migrations to the live database automatically
  (`.github/workflows/migrate.yml`), so never run schema SQL by hand in the
  Supabase dashboard. Write migrations so they are safe if they fail halfway
  (each file runs in one transaction). If a run fails, fix it with a new
  migration in a new PR; retry from the Actions tab with "Run workflow".
- Keep RLS on for every new table, with policies written in the same migration.
- Keep PRs small and focused on one feature.

## How we work (two collaborators)

Two people work on this repo, each with their own Claude. One of them is not
technical, so Claude handles the git mechanics for them.

- Never push to `main`. Work on a branch and open a pull request.
- **Before opening or updating a PR, sync with `main`:** fetch the latest
  `main` and merge it into your branch (or rebase if the branch is yours alone),
  resolve any conflicts yourself, and make sure `npm run lint` and
  `npm run build` pass. Don't hand merge conflicts to the person.
- Write PR descriptions in plain language: what changed, and how to try it
  on the Vercel preview link.
- Split work so both people aren't editing the same files at once. Suggested
  split: one takes sign-in and joining games; the other takes card generation
  and bingo checking.
- Ask the person before merging, unless they've turned on auto-merge for it.
