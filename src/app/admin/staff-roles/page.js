import Link from "next/link";
import StaffManager from "./StaffManager";

export const metadata = {
  title: "Staff · PNW Athletics Scheduler",
};

export default function StaffRolesPage() {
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
          Staff
        </h1>
        <p className="mt-1 text-neutral-500">
          Game-day staff grouped by role. These people do not sign in &mdash;
          this is a reference roster for assigning them to games.
        </p>
      </div>

      <StaffManager />
    </div>
  );
}
