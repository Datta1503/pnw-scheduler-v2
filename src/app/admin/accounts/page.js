import Link from "next/link";

const OPTIONS = [
  {
    href: "/admin/accounts/new",
    title: "Assign a Role",
    blurb:
      "Create a new account for a student worker, coach, or admin and set their password.",
    icon: "M15 14c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4m0-2a4 4 0 1 0-4-4 4 4 0 0 0 4 4M5 9.59 2.71 7.3 1.29 8.71 5 12.41l5.71-5.7-1.42-1.42L5 9.59Z",
  },
  {
    href: "/admin/accounts/manage",
    title: "Manage Existing Roles",
    blurb:
      "Change a password or phone number, or remove an account that is no longer needed.",
    icon: "M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.38-2.65A.49.49 0 0 0 14 2h-4a.49.49 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.59-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.5.5 0 0 0 .12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66a.5.5 0 0 0-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.08.73 1.69.98l.38 2.65c.03.24.24.42.49.42h4c.25 0 .46-.18.49-.42l.38-2.65c.61-.25 1.17-.59 1.69-.98l2.49 1.01c.22.08.49 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64l-2.11-1.66Z",
  },
];

export const metadata = {
  title: "Accounts · PNW Athletics Scheduler",
};

export default function AccountsHub() {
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
          Accounts
        </h1>
        <p className="mt-1 text-neutral-500">
          All accounts are issued by the athletics office.
        </p>
      </div>

      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        {OPTIONS.map((option) => (
          <Link
            key={option.href}
            href={option.href}
            className="group rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-900 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 transition group-hover:bg-amber-400">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-5 w-5 fill-neutral-700 transition group-hover:fill-black"
              >
                <path d={option.icon} />
              </svg>
            </span>
            <h2 className="mt-4 text-lg font-semibold text-neutral-900">
              {option.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-500">
              {option.blurb}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
