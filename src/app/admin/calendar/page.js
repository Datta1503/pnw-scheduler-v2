import Link from "next/link";
import CalendarView from "./CalendarView";

export const metadata = {
  title: "Calendar · PNW Athletics Scheduler",
};

export default function AdminCalendarPage() {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/admin"
            className="text-sm text-neutral-500 transition hover:text-neutral-900"
          >
            &larr; Dashboard
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
            Calendar
          </h1>
          <p className="mt-1 text-neutral-500">
            Every game, colored by sport. Click a day to see details.
          </p>
        </div>

        <Link
          href="/admin/games/new"
          className="rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700"
        >
          Add a game
        </Link>
      </div>

      <CalendarView />
    </div>
  );
}
