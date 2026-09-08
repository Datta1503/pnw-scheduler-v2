import Link from "next/link";
import LocationsManager from "./LocationsManager";

export const metadata = {
  title: "Locations · PNW Athletics Scheduler",
};

export default function LocationsPage() {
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
          Locations
        </h1>
        <p className="mt-1 text-neutral-500">
          Venues to pick from when adding a home game.
        </p>
      </div>

      <LocationsManager />
    </div>
  );
}
