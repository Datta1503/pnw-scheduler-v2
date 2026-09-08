import Link from "next/link";
import StudentGames from "./StudentGames";

export const metadata = {
  title: "All games · PNW Athletics Scheduler",
};

export default function StudentGamesPage() {
  return (
    <div>
      <div className="mb-6">
        <Link
          href="/student"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Home
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          All games
        </h1>
        <p className="mt-1 text-neutral-500">
          Pick the positions you can work. The office assigns from these.
        </p>
      </div>

      <StudentGames />
    </div>
  );
}
