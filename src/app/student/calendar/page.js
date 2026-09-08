import Link from "next/link";
import CalendarView from "./CalendarView";

export const metadata = {
  title: "Calendar · PNW Athletics Scheduler",
};

export default function StudentCalendarPage() {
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
          Calendar
        </h1>
        <p className="mt-1 text-neutral-500">
          Every game, colored by sport. Tap a day to see details.
        </p>
      </div>

      <CalendarView />
    </div>
  );
}
