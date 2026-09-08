import Link from "next/link";
import AvailabilityList from "./AvailabilityList";

export const metadata = {
  title: "My availability · PNW Athletics Scheduler",
};

export default function AvailabilityPage() {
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
          My availability
        </h1>
        <p className="mt-1 text-neutral-500">
          Everything you have told the office so far.
        </p>
      </div>

      <AvailabilityList />
    </div>
  );
}
