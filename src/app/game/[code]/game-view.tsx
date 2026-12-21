"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { joinGame, savedName } from "@/lib/game";
import { bestLine, hasBingo, winningLines } from "@/lib/bingo";
import { FREE_SQUARE } from "@/lib/squares";

type Card = {
  id: string;
  user_id: string;
  squares: string[];
  marks: boolean[];
  bingo_at: string | null;
};

type Game = { id: string; join_code: string; host_id: string };

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "join" }
  | { kind: "ready"; game: Game; userId: string };

export function GameView() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code).toUpperCase();
  const supabase = useMemo(() => createClient(), []);

  const [state, setState] = useState<State>({ kind: "loading" });
  const [cards, setCards] = useState<Card[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  // Loads the game, every card in it and every player's name.
  const load = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) return setState({ kind: "join" });
    const userId = session.user.id;

    const { data: game, error } = await supabase
      .from("games")
      .select("id, join_code, host_id")
      .eq("join_code", code)
      .maybeSingle();
    if (error) return setState({ kind: "error", message: error.message });
    if (!game)
      return setState({ kind: "error", message: `No game found with code ${code}.` });

    const [cardsRes, playersRes] = await Promise.all([
      supabase
        .from("cards")
        .select("id, user_id, squares, marks, bingo_at")
        .eq("game_id", game.id),
      supabase
        .from("players")
        .select("user_id, profiles(display_name)")
        .eq("game_id", game.id),
    ]);
    const allCards = (cardsRes.data ?? []) as Card[];
    if (!allCards.some((c) => c.user_id === userId)) {
      return setState({ kind: "join" });
    }

    const nameMap: Record<string, string> = {};
    for (const p of playersRes.data ?? []) {
      const prof = p.profiles as unknown as
        | { display_name: string }
        | { display_name: string }[]
        | null;
      const one = Array.isArray(prof) ? prof[0] : prof;
      nameMap[p.user_id] = one?.display_name ?? "Player";
    }

    setCards(allCards);
    setNames(nameMap);
    setState((prev) =>
      prev.kind === "ready" && prev.game.id === game.id
        ? prev
        : { kind: "ready", game, userId },
    );
  }, [supabase, code]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data from Supabase on mount
    load();
  }, [load]);

  // Live updates: whenever any card in this game changes (a mark, a bingo,
  // a new player joining), reload so everyone sees it.
  const gameId = state.kind === "ready" ? state.game.id : null;
  useEffect(() => {
    if (!gameId) return;
    const channel = supabase
      .channel(`game-${gameId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cards", filter: `game_id=eq.${gameId}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, gameId, load]);

  if (state.kind === "loading") {
    return <p className="mt-12 text-zinc-500">Loading game…</p>;
  }
  if (state.kind === "error") {
    return (
      <div className="mt-12 flex flex-col items-center gap-4 text-center">
        <p className="text-lg">{state.message}</p>
        <Link href="/" className="text-sky-600 underline">
          Back to start
        </Link>
      </div>
    );
  }
  if (state.kind === "join") {
    return <JoinForm code={code} onJoined={load} />;
  }

  const { game, userId } = state;
  const myCard = cards.find((c) => c.user_id === userId)!;
  const bingos = cards
    .filter((c) => c.bingo_at)
    .sort((a, b) => a.bingo_at!.localeCompare(b.bingo_at!));

  async function toggle(index: number) {
    if (index === 12) return; // free space is always marked
    const marks = [...myCard.marks];
    marks[index] = !marks[index];
    const bingo = hasBingo(marks);
    const bingo_at = bingo ? (myCard.bingo_at ?? new Date().toISOString()) : null;

    const previous = cards;
    setCards(cards.map((c) => (c.id === myCard.id ? { ...c, marks, bingo_at } : c)));
    const { error } = await supabase
      .from("cards")
      .update({ marks, bingo_at })
      .eq("id", myCard.id);
    if (error) setCards(previous);
  }

  return (
    <div className="flex w-full max-w-xl flex-col items-center gap-5">
      <header className="flex w-full items-center justify-between gap-4">
        <Link href="/" className="text-2xl" aria-label="Home">
          🏐
        </Link>
        <div className="text-center">
          <div className="text-xs uppercase tracking-wide text-zinc-500">
            Game code
          </div>
          <div className="font-mono text-3xl font-bold tracking-[0.3em]">
            {game.join_code}
          </div>
        </div>
        <div className="w-8" />
      </header>

      {bingos.length > 0 && (
        <div className="w-full rounded-xl bg-orange-500 p-4 text-center text-white shadow-lg">
          <div className="text-3xl font-extrabold">BINGO! 🎉</div>
          <div className="mt-1">
            {bingos
              .map((c) => (c.user_id === userId ? "You" : names[c.user_id] ?? "Player"))
              .join(", ")}
          </div>
        </div>
      )}

      <BingoCard card={myCard} onToggle={toggle} />

      <section className="w-full">
        <h2 className="mb-2 font-semibold">Players ({cards.length})</h2>
        <ul className="flex flex-col gap-1">
          {cards.map((c) => (
            <li
              key={c.id}
              className="flex items-center justify-between rounded-lg bg-zinc-100 px-3 py-2 dark:bg-zinc-900"
            >
              <span>
                {names[c.user_id] ?? "Player"}
                {c.user_id === userId && " (you)"}
                {c.user_id === game.host_id && (
                  <span className="ml-2 text-xs text-zinc-500">host</span>
                )}
              </span>
              <span className="flex items-center gap-3">
                <span className="text-right text-sm text-zinc-500">
                  {c.bingo_at
                    ? "🎉 Bingo"
                    : `${c.marks.filter(Boolean).length - 1} marked · best line ${bestLine(c.marks)}/5`}
                </span>
                {c.user_id !== userId && <MiniCard marks={c.marks} />}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-center text-sm text-zinc-500">
          Friends can join at this site with code {game.join_code}.
        </p>
      </section>
    </div>
  );
}

/** A tiny 5x5 picture of a card: which squares are marked, no words. */
function MiniCard({ marks }: { marks: boolean[] }) {
  const winning = new Set(winningLines(marks).flat());
  return (
    <div
      className="grid shrink-0 grid-cols-5 gap-px"
      role="img"
      aria-label={`${marks.filter(Boolean).length} of 25 squares marked`}
    >
      {marks.map((marked, i) => (
        <div
          key={i}
          className={[
            "h-2 w-2 rounded-[1px]",
            marked
              ? winning.has(i)
                ? "bg-orange-500"
                : "bg-sky-600"
              : "bg-zinc-300 dark:bg-zinc-700",
          ].join(" ")}
        />
      ))}
    </div>
  );
}

function BingoCard({ card, onToggle }: { card: Card; onToggle: (i: number) => void }) {
  const winning = new Set(winningLines(card.marks).flat());
  return (
    <div className="grid w-full grid-cols-5 gap-1.5">
      {card.squares.map((square, i) => {
        const marked = card.marks[i];
        const free = i === 12; // the middle square is always the free space
        return (
          <button
            key={i}
            onClick={() => onToggle(i)}
            aria-pressed={marked}
            className={[
              "flex aspect-square items-center justify-center rounded-lg border p-1 text-center text-xs leading-tight font-bold break-words hyphens-auto sm:text-base",
              marked
                ? winning.has(i)
                  ? "border-orange-600 bg-orange-500 text-white"
                  : "border-sky-700 bg-sky-600 text-white"
                : "border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100",
            ].join(" ")}
          >
            {free ? FREE_SQUARE : square}
          </button>
        );
      })}
    </div>
  );
}

function JoinForm({ code, onJoined }: { code: string; onJoined: () => void }) {
  const [name, setName] = useState(() => savedName());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <form
      className="mt-12 flex w-full max-w-sm flex-col gap-4 text-center"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await joinGame(createClient(), code, name);
          onJoined();
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
          setBusy(false);
        }
      }}
    >
      <h1 className="text-2xl font-bold">
        Join game <span className="font-mono tracking-widest">{code}</span>
      </h1>
      <input
        className="w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-lg text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        value={name}
        maxLength={40}
        placeholder="Your name"
        aria-label="Your name"
        onChange={(e) => setName(e.target.value)}
      />
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-sky-600 px-4 py-3 text-lg font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
      >
        {busy ? "Joining…" : "Get my card"}
      </button>
      {error && <p className="text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}
