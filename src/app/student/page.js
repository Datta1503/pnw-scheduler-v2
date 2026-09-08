import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const TILES = [
  {
    href: "/student/games",
    title: "All games",
    blurb: "See upcoming games and tell the office which positions you can work.",
    icon: "M3 5h18v2H3V5m0 6h18v2H3v-2m0 6h18v2H3v-2Z",
  },
  {
    href: "/student/assigned",
    title: "Assigned to me",
    blurb: "The shifts you have been scheduled for, with report times.",
    icon: "M9 20.4 2.6 14l2.1-2.1L9 16.2l10.3-10.3 2.1 2.1L9 20.4Z",
  },
  {
    href: "/student/availability",
    title: "My availability",
    blurb: "Review or change what you told the office you can work.",
    icon: "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14v10M5 8V6h14v2H5Z",
  },
  {
    href: "/student/calendar",
    title: "Calendar",
    blurb: "Month view of every game, colored by sport.",
    icon: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2m0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8m.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67V7Z",
  },
];

export default async function StudentHome() {
  const user = await currentUser();

  const now = new Date();

  const [assignedCount, respondedCount, upcomingCount] = await Promise.all([
    prisma.gamePosition.count({
      where: {
        assignedStudentId: user.id,
        game: { startsAt: { gte: now } },
      },
    }),
    prisma.availability.count({
      where: { userId: user.id, game: { startsAt: { gte: now } } },
    }),
    prisma.game.count({ where: { startsAt: { gte: now } } }),
  ]);

  const needsResponse = Math.max(0, upcomingCount - respondedCount);

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-neutral-900">
        Hi, {user.name.split(" ")[0]}
      </h1>
      <p className="mt-1 text-neutral-500">
        {assignedCount > 0
          ? "You are scheduled for " +
            assignedCount +
            " upcoming " +
            (assignedCount === 1 ? "shift" : "shifts") +
            "."
          : "You have no upcoming shifts yet."}
      </p>

      {needsResponse > 0 ? (
        <Link
          href="/student/games"
          className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5 transition hover:border-amber-400"
        >
          <div>
            <p className="font-semibold text-amber-900">
              {needsResponse} game{needsResponse === 1 ? "" : "s"} need your
              response
            </p>
            <p className="mt-1 text-sm text-amber-800">
              Let the office know which positions you can work.
            </p>
          </div>
          <span className="shrink-0 text-2xl text-amber-700" aria-hidden="true">
            &rarr;
          </span>
        </Link>
      ) : null}

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TILES.map(function (tile) {
          return (
            <Link
              key={tile.href}
              href={tile.href}
              className="group rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-900 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 transition group-hover:bg-amber-400">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="h-5 w-5 fill-neutral-700 transition group-hover:fill-black"
                >
                  <path d={tile.icon} />
                </svg>
              </span>
              <h2 className="mt-4 text-lg font-semibold text-neutral-900">
                {tile.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-500">
                {tile.blurb}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
