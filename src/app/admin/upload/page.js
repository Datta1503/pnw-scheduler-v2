import Link from "next/link";
import UploadSchedule from "./UploadSchedule";

export const metadata = {
  title: "Upload Schedule · PNW Athletics Scheduler",
};

export default function UploadPage() {
  return (
    <div>
      <div className="mb-6">
        <Link
          href="/admin"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Dashboard
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Upload Schedule
        </h1>
        <p className="mt-1 text-neutral-500">
          Import a season of games from Excel. You will see a preview before
          anything is saved.
        </p>
      </div>

      <UploadSchedule />
    </div>
  );
}
