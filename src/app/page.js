import Link from "next/link";

const roles = [
  {
    key: "student",
    title: "Student Worker",
    blurb: "Set your availability and see the shifts you're assigned to.",
    path: "M12 3 1 9l11 6 9-4.91V17h2V9M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82Z",
  },
  {
    key: "coach",
    title: "Coach",
    blurb: "Add games for your sport and view the schedule.",
    path: "M9 11H7v2h2v-2m4 0h-2v2h2v-2m4 0h-2v2h2v-2m2-7h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V9h14v11Z",
  },
  {
    key: "admin",
    title: "Athletics Admin",
    blurb: "Manage accounts, games, positions and staffing.",
    path: "M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4m0 6a3 3 0 0 1 3 3 3 3 0 0 1-3 3 3 3 0 0 1-3-3 3 3 0 0 1 3-3m0 12a9 9 0 0 1-5-4.06c.05-1.99 4-3.08 5-3.08s4.95 1.09 5 3.08A9 9 0 0 1 12 19Z",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-neutral-950 via-neutral-900 to-black text-neutral-100">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
        <div className="mb-3 flex items-center gap-3">
          <span className="rounded-md bg-amber-400 px-2.5 py-1 text-sm font-black tracking-tight text-black">
            PNW
          </span>
          <span className="text-sm font-medium uppercase tracking-widest text-amber-400/80">
            Athletics
          </span>
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Game Day Scheduler
        </h1>

        <p className="mt-4 max-w-xl text-base leading-relaxed text-neutral-400">
          Scheduling for student workers and game-day staff across Purdue
          University Northwest home and away events. Sign in with the account
          issued to you by the athletics office.
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {roles.map((role) => (
            <Link
              key={role.key}
              href={`/login?role=${role.key}`}
              className="group flex flex-col rounded-xl border border-neutral-800 bg-neutral-900/60 p-6 transition hover:border-amber-400/60 hover:bg-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-7 w-7 fill-amber-400/70 transition group-hover:fill-amber-400"
              >
                <path d={role.path} />
              </svg>
              <h2 className="mt-4 text-lg font-semibold text-white">
                {role.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                {role.blurb}
              </p>
              <span className="mt-5 text-sm font-medium text-amber-400 opacity-0 transition group-hover:opacity-100">
                Sign in
              </span>
            </Link>
          ))}
        </div>

        <p className="mt-12 text-xs text-neutral-600">
          Accounts are issued by PNW Athletics. This system is not connected to
          your Purdue account.
        </p>
      </div>
    </main>
  );
}
