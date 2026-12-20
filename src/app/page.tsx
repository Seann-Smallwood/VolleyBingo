import { HomeForms } from "./home-forms";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6 text-center">
      <div className="flex flex-col items-center gap-2">
        <div className="text-5xl" aria-hidden>
          🏐
        </div>
        <h1 className="text-4xl font-bold tracking-tight">Volley Bingo</h1>
        <p className="max-w-md text-zinc-600 dark:text-zinc-400">
          Host a game and share the code, or join one. Everyone gets their own
          card. Mark squares as the match happens.
        </p>
      </div>
      <HomeForms />
    </main>
  );
}
