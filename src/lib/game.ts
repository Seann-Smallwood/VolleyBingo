// Hosting and joining games, from the browser.
// There is no visible sign-in: each browser silently gets an anonymous
// Supabase user, so row level security still knows who is who.
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SQUARES, makeCardSquares } from "./squares";

const NAME_KEY = "volleybingo:name";

export function savedName(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(NAME_KEY) ?? "";
}

/** Makes sure this browser is signed in (anonymously) and has this name. */
export async function ensurePlayer(
  supabase: SupabaseClient,
  name: string,
): Promise<string> {
  const displayName = name.trim().slice(0, 40);
  if (!displayName) throw new Error("Please enter your name.");
  window.localStorage.setItem(NAME_KEY, displayName);

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    const { data, error } = await supabase.auth.signInAnonymously({
      options: { data: { display_name: displayName } },
    });
    if (error || !data.user) {
      if (error?.message.toLowerCase().includes("anonymous")) {
        throw new Error(
          "Anonymous sign-ins are turned off in Supabase. Turn them on in Authentication > Sign In / Providers.",
        );
      }
      throw new Error(error?.message ?? "Could not start a session.");
    }
    return data.user.id;
  }

  const userId = session.user.id;
  await supabase
    .from("profiles")
    .update({ display_name: displayName })
    .eq("id", userId);
  return userId;
}

/** Creates a new game with a random 4-digit code. Returns the code. */
export async function hostGame(
  supabase: SupabaseClient,
  name: string,
): Promise<string> {
  const userId = await ensurePlayer(supabase, name);

  for (let attempt = 0; attempt < 10; attempt++) {
    const code = String(Math.floor(Math.random() * 10000)).padStart(4, "0");
    const { data, error } = await supabase
      .from("games")
      .insert({
        host_id: userId,
        join_code: code,
        status: "active",
        square_pool: DEFAULT_SQUARES,
      })
      .select("id")
      .single();
    if (error?.code === "23505") continue; // code already taken, try another
    if (error || !data) throw new Error(error?.message ?? "Could not create game.");
    await joinGameById(supabase, data.id, userId, DEFAULT_SQUARES);
    return code;
  }
  throw new Error("Could not find a free game code. Please try again.");
}

/** Joins the game with this code (if not already in it). */
export async function joinGame(
  supabase: SupabaseClient,
  code: string,
  name: string,
): Promise<void> {
  const userId = await ensurePlayer(supabase, name);
  const { data: game, error } = await supabase
    .from("games")
    .select("id, square_pool")
    .eq("join_code", code.trim().toUpperCase())
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!game) throw new Error("No game found with that code.");
  await joinGameById(supabase, game.id, userId, game.square_pool);
}

async function joinGameById(
  supabase: SupabaseClient,
  gameId: string,
  userId: string,
  pool: string[],
) {
  // upsert with ignoreDuplicates: joining twice keeps your existing card.
  const { error: playerError } = await supabase
    .from("players")
    .upsert(
      { game_id: gameId, user_id: userId },
      { onConflict: "game_id,user_id", ignoreDuplicates: true },
    );
  if (playerError) throw new Error(playerError.message);

  const { error: cardError } = await supabase
    .from("cards")
    .upsert(
      { game_id: gameId, user_id: userId, squares: makeCardSquares(pool) },
      { onConflict: "game_id,user_id", ignoreDuplicates: true },
    );
  if (cardError) throw new Error(cardError.message);
}
