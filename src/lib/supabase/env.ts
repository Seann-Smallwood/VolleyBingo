// Reads the Supabase settings from environment variables.
// Returns null when they are not set yet, so the app still builds and runs
// before a Supabase project exists. See .env.example.
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return { url, key };
}
