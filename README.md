# Volley Bingo

Volleyball-themed multiplayer bingo. Join a game with a code, get your own
card, and mark squares as the match happens.

Built with Next.js, Supabase and Vercel. See [CLAUDE.md](./CLAUDE.md) for the
stack, how to run it, the data model and how we work.

## Quick start

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and key
npm run dev                  # http://localhost:3000
```

To set up the database, run the SQL in `supabase/migrations/` in your
Supabase project's SQL Editor, in file-name order.
