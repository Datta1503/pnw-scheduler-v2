import Link from "next/link";
import ManageAccounts from "./ManageAccounts";

export const metadata = {
  title: "Manage Accounts · PNW Athletics Scheduler",
};

export default function ManageAccountsPage() {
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
          Manage Existing Roles
        </h1>
        <p className="mt-1 text-neutral-500">
          Change a password or phone number, or remove an account.
        </p>
      </div>

      <ManageAccounts />
    </div>
  );
}
