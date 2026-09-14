import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { pillClass } from "@/lib/sport-colors";

const TILES = [
  {
    href: "/coach/games/new",
    title: "Add A Game",
    blurb: "Create one game for your sport and choose the positions it needs.",
    icon: "M19 19V5H5v14h14m0-16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-8 4h2v3h3v2h-3v3h-2v-3H8v-2h3V7Z",
  },
  {
    href: "/coach/upload",
    title: "Upload Schedule",
    blurb: "Import your season from an Excel file.",
    icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6m4 18H6V4h7v5h5v11m-6-9-4 4h3v4h2v-4h3l-4-4Z",
  },
  {
    href: "/coach/games",
    title: "My Games",
    blurb: "Your games and who is working them.",
    icon: "M3 5h18v2H3V5m0 6h18v2H3v-2m0 6h18v2H3v-2Z",
  },
  {
    href: "/coach/calendar",
    title: "Calendar",
    blurb: "Every sport's games in a month view.",
    icon: "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14v10M5 8V6h14v2H5Z",
  },
  {
    href: "/coach/contacts",
    title: "Contacts",
    blurb: "Phone directory for staff, coaches, and the athletics office.",
    icon: "M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24 11.36 11.36 0 0 0 3.57.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.36 11.36 0 0 0 .57 3.57 1 1 0 0 1-.25 1.02l-2.2 2.2Z",
  },
];

export default async function CoachHome() {
  const user = await currentUser();

  const sport = user.sportId
    ? await prisma.sport.findUnique({ where: { id: user.sportId } })
    : null;

  const now = new Date();

  const upcoming = user.sportId
    ? await prisma.game.count({
        where: { sportId: user.sportId, startsAt: { gte: now } },
      })
    : 0;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900">
          {user.name.split(" ")[0]}
        </h1>
        {sport ? (
          <span
            className={
              "rounded px-2.5 py-1 text-sm font-medium " + pillClass(sport.color)
            }
          >
            {sport.name}
          </span>
        ) : null}
      </div>

      <p className="mt-1 text-neutral-500">
        {upcoming > 0
          ? upcoming + " upcoming game" + (upcoming === 1 ? "" : "s") + " for your sport."
          : "No upcoming games for your sport yet."}
      </p>

      {!sport ? (
        <p className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          No sport is assigned to your account. Ask the athletics office to set
          one before you add games.
        </p>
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
