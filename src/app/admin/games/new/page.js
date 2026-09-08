import Link from "next/link";
import AddGameForm from "./AddGameForm";

export const metadata = {
  title: "Add A Game · PNW Athletics Scheduler",
};

export default function AddGamePage() {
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
          Add A Game
        </h1>
        <p className="mt-1 text-neutral-500">
          Create one game and choose the positions and staff it needs.
        </p>
      </div>

      <AddGameForm />
    </div>
  );
}
