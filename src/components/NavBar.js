"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = {
  admin: [
    { href: "/admin", label: "Home" },
    { href: "/admin/accounts", label: "Accounts" },
    { href: "/admin/games", label: "Games" },
    { href: "/admin/calendar", label: "Calendar" },
    { href: "/admin/contacts", label: "Contacts" },
  ],
  coach: [
    { href: "/coach", label: "Home" },
    { href: "/coach/games", label: "My Games" },
    { href: "/coach/calendar", label: "Calendar" },
    { href: "/coach/contacts", label: "Contacts" },
  ],
  student: [
    { href: "/student", label: "Home" },
    { href: "/student/games", label: "All Games" },
    { href: "/student/assigned", label: "Assigned" },
    { href: "/student/availability", label: "My Availability" },
    { href: "/student/calendar", label: "Calendar" },
  ],
};

const SETUP_LINKS = [
  { href: "/admin/positions", label: "Positions" },
  { href: "/admin/sports", label: "Sports" },
  { href: "/admin/locations", label: "Locations" },
  { href: "/admin/staff-roles", label: "Staff" },
];

export default function NavBar({ user }) {
  const pathname = usePathname();
  const router = useRouter();
  const [setupOpen, setSetupOpen] = useState(false);
  const setupRef = useRef(null);

  useEffect(() => {
    function onClickOutside(event) {
      if (setupRef.current && !setupRef.current.contains(event.target)) {
        setSetupOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    setSetupOpen(false);
  }, [pathname]);

  const links = LINKS[user.role] ?? [];
  const setupActive = SETUP_LINKS.some((l) => pathname.startsWith(l.href));

  function isActive(href) {
    if (href === `/${user.role}`) return pathname === href;
    return pathname.startsWith(href);
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-800 bg-neutral-950">
      <nav className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4">
        <Link href={`/${user.role}`} className="flex shrink-0 items-center gap-2">
          <span className="rounded bg-amber-400 px-2 py-0.5 text-xs font-black tracking-tight text-black">
            PNW
          </span>
          <span className="hidden text-sm font-semibold text-white sm:inline">
            Athletics
          </span>
        </Link>

        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                isActive(link.href)
                  ? "bg-white text-black"
                  : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {user.role === "admin" ? (
            <div ref={setupRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setSetupOpen((v) => !v)}
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                  setupActive
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:bg-neutral-900 hover:text-white"
                }`}
              >
                Setup
                <svg viewBox="0 0 20 20" aria-hidden="true" className="h-3.5 w-3.5 fill-current">
                  <path d="M5.5 7.5 10 12l4.5-4.5H5.5Z" />
                </svg>
              </button>

              {setupOpen ? (
                <div className="absolute left-0 top-full mt-1 w-44 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900 py-1 shadow-xl">
                  {SETUP_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={`block px-3 py-2 text-sm transition ${
                        pathname.startsWith(link.href)
                          ? "bg-neutral-800 text-white"
                          : "text-neutral-300 hover:bg-neutral-800 hover:text-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden text-sm text-neutral-400 md:inline">
            {user.name} · {user.role}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-md px-2.5 py-1.5 text-sm font-medium text-neutral-400 transition hover:bg-neutral-900 hover:text-white"
          >
            Sign out
          </button>
        </div>
      </nav>
    </header>
  );
}
