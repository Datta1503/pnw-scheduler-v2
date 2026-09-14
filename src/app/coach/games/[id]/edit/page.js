import Link from "next/link";
import EditGameForm from "@/components/EditGameForm";

export const metadata = {
  title: "Edit game · PNW Athletics Scheduler",
};

export default async function CoachEditGamePage({ params }) {
  const { id } = await params;

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/coach/games"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; My games
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Edit game
        </h1>
      </div>

      <EditGameForm gameId={id} backHref="/coach/games" />
    </div>
  );
}
