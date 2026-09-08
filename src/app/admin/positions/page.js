import Link from "next/link";
import PositionsManager from "./PositionsManager";

export const metadata = {
  title: "Positions · PNW Athletics Scheduler",
};

export default function PositionsPage() {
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
          Positions
        </h1>
        <p className="mt-1 text-neutral-500">
          Student jobs on game day. Report time = game time &minus; offset.
        </p>
      </div>

      <PositionsManager />
    </div>
  );
}
