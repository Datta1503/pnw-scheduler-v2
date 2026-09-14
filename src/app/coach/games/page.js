import Link from "next/link";
import CoachGames from "./CoachGames";

export const metadata = {
  title: "My Games · PNW Athletics Scheduler",
};

export default function CoachGamesPage() {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/coach"
            className="text-sm text-neutral-500 transition hover:text-neutral-900"
          >
            &larr; Home
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
            Games
          </h1>
          <p className="mt-1 text-neutral-500">
            Click a game to see who is working it.
          </p>
        </div>

        <Link
          href="/coach/games/new"
          className="rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700"
        >
          Add a game
        </Link>
      </div>

      <CoachGames />
    </div>
  );
}
