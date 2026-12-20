import { Suspense } from "react";
import { GameView } from "./game-view";

export default function GamePage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-6 p-4 sm:p-8">
      <Suspense fallback={<p className="mt-12 text-zinc-500">Loading game…</p>}>
        <GameView />
      </Suspense>
    </main>
  );
}
