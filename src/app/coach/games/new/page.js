import Link from "next/link";
import CoachAddGameForm from "./CoachAddGameForm";

export const metadata = {
  title: "Add A Game · PNW Athletics Scheduler",
};

export default function CoachAddGamePage() {
  return (
    <div>
      <div className="mb-6">
        <Link
          href="/coach"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Home
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Add A Game
        </h1>
        <p className="mt-1 text-neutral-500">
          Games you add are for your sport only.
        </p>
      </div>

      <CoachAddGameForm />
    </div>
  );
}
