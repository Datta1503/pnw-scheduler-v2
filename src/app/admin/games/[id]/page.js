import Link from "next/link";
import StaffingBoard from "./StaffingBoard";

export const metadata = {
  title: "Staffing · PNW Athletics Scheduler",
};

export default async function GameStaffingPage({ params }) {
  const { id } = await params;

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/admin/games"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Games
        </Link>
      </div>

      <StaffingBoard gameId={id} />
    </div>
  );
}
