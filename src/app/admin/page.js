import Link from "next/link";
import { currentUser } from "@/lib/auth";

const TILES = [
  {
    href: "/admin/accounts",
    title: "Accounts",
    blurb: "Create students, coaches, and admins. Reset passwords or remove accounts.",
    icon: "M16 17v2H2v-2s0-4 7-4 7 4 7 4m-3.5-9.5A3.5 3.5 0 1 0 9 11a3.5 3.5 0 0 0 3.5-3.5m3.44 5.5A5.32 5.32 0 0 1 18 17v2h4v-2s0-3.63-6.06-4M15 4a3.39 3.39 0 0 0-1.93.59 5 5 0 0 1 0 5.82A3.39 3.39 0 0 0 15 11a3.5 3.5 0 0 0 0-7Z",
  },
  {
    href: "/admin/positions",
    title: "Positions",
    blurb: "Manage the catalog of positions and their report times.",
    icon: "M10 2h4a2 2 0 0 1 2 2v2h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4V4a2 2 0 0 1 2-2m4 4V4h-4v2h4Z",
  },
  {
    href: "/admin/sports",
    title: "Sports",
    blurb: "Add or retire the sports that games belong to.",
    icon: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2m6.9 6.63-2.2.73-3.2-2.33V4.78l2.2-1.6a8 8 0 0 1 3.2 5.45M9.3 3.18l2.2 1.6v2.25l-3.2 2.33-2.2-.73a8 8 0 0 1 3.2-5.45M4.5 14.9a8 8 0 0 1-.5-2.8v-.5l1.72-1.25 2.2.73 1.2 3.7-1.3 1.79Zm4.36 5.28-.85-2.3 1.3-1.79h3.58l1.3 1.79-.85 2.3a8 8 0 0 1-4.48 0m8.42-3.61-1.3-1.79 1.2-3.7 2.2-.73L20 11.6v.5a8 8 0 0 1-.5 2.8Z",
  },
  {
    href: "/admin/locations",
    title: "Locations",
    blurb: "Manage the venue catalog used for home games.",
    icon: "M12 2a7 7 0 0 1 7 7c0 5.25-7 13-7 13S5 14.25 5 9a7 7 0 0 1 7-7m0 4.5A2.5 2.5 0 1 0 14.5 9 2.5 2.5 0 0 0 12 6.5Z",
  },
  {
    href: "/admin/staff-roles",
    title: "Staff",
    blurb: "Game-day staff by role, with phone numbers.",
    icon: "M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4m-1 6h2v3h3v2h-3v3h-2v-3H8v-2h3V7Z",
  },
  {
    href: "/admin/games/new",
    title: "Add A Game",
    blurb: "Create a single game and choose the positions it needs.",
    icon: "M19 19V5H5v14h14m0-16a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-8 4h2v3h3v2h-3v3h-2v-3H8v-2h3V7Z",
  },
  {
    href: "/admin/upload",
    title: "Upload Schedule",
    blurb: "Import a season of games from an Excel file.",
    icon: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6m4 18H6V4h7v5h5v11m-6-9-4 4h3v4h2v-4h3l-4-4Z",
  },
  {
    href: "/admin/games",
    title: "View Games",
    blurb: "Browse games and assign students and staff.",
    icon: "M3 5h18v2H3V5m0 6h18v2H3v-2m0 6h18v2H3v-2Z",
  },
  {
    href: "/admin/calendar",
    title: "Calendar",
    blurb: "Month view of every game, colored by sport.",
    icon: "M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 16H5V10h14v10M5 8V6h14v2H5m2 4h5v5H7v-5Z",
  },
  {
    href: "/admin/contacts",
    title: "Contacts",
    blurb: "Phone directory for staff, coaches, and student workers.",
    icon: "M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24 11.36 11.36 0 0 0 3.57.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.36 11.36 0 0 0 .57 3.57 1 1 0 0 1-.25 1.02l-2.2 2.2Z",
  },
];

export default async function AdminHome() {
  const user = await currentUser();

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight text-neutral-900">
        Admin dashboard
      </h1>
      <p className="mt-1 text-neutral-500">
        Welcome back, {user.name}. What would you like to do?
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TILES.map((tile) => (
          <Link
            key={tile.href}
            href={tile.href}
            className="group rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-neutral-900 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 transition group-hover:bg-amber-400">
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="h-5 w-5 fill-neutral-700 transition group-hover:fill-black"
                >
                  <path d={tile.icon} />
                </svg>
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-neutral-900">
                  {tile.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-neutral-500">
                  {tile.blurb}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
