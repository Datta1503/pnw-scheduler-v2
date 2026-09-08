import Link from "next/link";
import AssignedList from "./AssignedList";

export const metadata = {
  title: "Assigned to me · PNW Athletics Scheduler",
};

export default function AssignedPage() {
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
          Assigned to me
        </h1>
        <p className="mt-1 text-neutral-500">
          Be at the venue by your report time.
        </p>
      </div>

      <AssignedList />
    </div>
  );
}
