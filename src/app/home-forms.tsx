"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { hostGame, joinGame, savedName } from "@/lib/game";

const input =
  "w-full rounded-lg border border-zinc-300 bg-white px-4 py-3 text-lg text-zinc-900 outline-none focus:border-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
const button =
  "w-full rounded-lg px-4 py-3 text-lg font-semibold text-white disabled:opacity-50";

export function HomeForms() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"host" | "join" | null>(null);
  const [error, setError] = useState("");

  // Fill in the name used last time on this device.
  useEffect(() => {
    const saved = savedName();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage once after mount
    if (saved) setName(saved);
  }, []);

  async function run(kind: "host" | "join") {
    setError("");
    setBusy(kind);
    try {
      const supabase = createClient();
      if (kind === "host") {
        const newCode = await hostGame(supabase, name);
        router.push(`/game/${newCode}`);
      } else {
        if (!code.trim()) throw new Error("Please enter the game code.");
        await joinGame(supabase, code, name);
        router.push(`/game/${code.trim().toUpperCase()}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <label className="flex flex-col gap-2 text-left">
        <span className="font-medium">Your name</span>
        <input
          className={input}
          value={name}
          maxLength={40}
          placeholder="e.g. Sam"
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      <button
        className={`${button} bg-orange-500 hover:bg-orange-600`}
        disabled={busy !== null}
        onClick={() => run("host")}
      >
        {busy === "host" ? "Creating game…" : "Host a new game"}
      </button>

      <div className="flex items-center gap-3 text-sm text-zinc-500">
        <div className="h-px flex-1 bg-zinc-300 dark:bg-zinc-700" />
        or join one
        <div className="h-px flex-1 bg-zinc-300 dark:bg-zinc-700" />
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          run("join");
        }}
      >
        <input
          className={`${input} text-center font-mono text-2xl tracking-[0.4em]`}
          value={code}
          inputMode="numeric"
          maxLength={8}
          placeholder="1234"
          aria-label="Game code"
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button
          type="submit"
          className={`${button} bg-sky-600 hover:bg-sky-700`}
          disabled={busy !== null}
        >
          {busy === "join" ? "Joining…" : "Join game"}
        </button>
      </form>

      {error && (
        <p role="alert" className="text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
