import Link from "next/link";
import SportsManager from "./SportsManager";

export const metadata = {
  title: "Sports · PNW Athletics Scheduler",
};

export default function SportsPage() {
  return (
    <div>
      <div className="mb-8">
        <Link
          href="/admin"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Dashboard
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Sports
        </h1>
        <p className="mt-1 text-neutral-500">
          The sports that coaches and games belong to.
        </p>
      </div>

      <SportsManager />
    </div>
  );
}
