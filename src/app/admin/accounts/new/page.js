import Link from "next/link";
import { listActiveSports } from "@/lib/sports";
import NewAccountForm from "./NewAccountForm";

export const metadata = {
  title: "Assign a Role · PNW Athletics Scheduler",
};

export default async function NewAccountPage() {
  const sports = await listActiveSports();

  return (
    <div>
      <div className="mb-8">
        <Link
          href="/admin/accounts"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Accounts
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Assign a Role
        </h1>
        <p className="mt-1 text-neutral-500">
          Create an account and set the password with the person present.
        </p>
      </div>

      <NewAccountForm sports={sports} />
    </div>
  );
}
