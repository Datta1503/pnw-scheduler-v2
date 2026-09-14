import Link from "next/link";
import CalendarView from "@/app/student/calendar/CalendarView";

export const metadata = {
  title: "Calendar · PNW Athletics Scheduler",
};

export default function CoachCalendarPage() {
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
          Calendar
        </h1>
        <p className="mt-1 text-neutral-500">
          Every sport, colored by sport. Click a day to see details.
        </p>
      </div>

      <CalendarView />
    </div>
  );
}
