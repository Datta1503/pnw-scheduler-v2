import Link from "next/link";
import UploadSchedule from "@/app/admin/upload/UploadSchedule";

export const metadata = {
  title: "Upload Schedule · PNW Athletics Scheduler",
};

export default function CoachUploadPage() {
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
          Upload Schedule
        </h1>
        <p className="mt-1 text-neutral-500">
          Import your season from Excel. Every row must be for your sport.
        </p>
      </div>

      <UploadSchedule />
    </div>
  );
}
