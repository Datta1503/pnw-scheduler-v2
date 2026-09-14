"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NotificationBell() {
  const [unread, setUnread] = useState(0);
  const pathname = usePathname();

  useEffect(
    function () {
      let cancelled = false;

      async function poll() {
        try {
          const response = await fetch("/api/notifications?countOnly=true");
          if (!response.ok) return;
          const data = await response.json();
          if (!cancelled) setUnread(data.unread);
        } catch {
          return;
        }
      }

      poll();
      const timer = setInterval(poll, 30000);

      return function () {
        cancelled = true;
        clearInterval(timer);
      };
    },
    [pathname]
  );

  const label =
    unread > 0
      ? unread + " unread notification" + (unread === 1 ? "" : "s")
      : "Notifications";

  return (
    <Link
      href="/notifications"
      aria-label={label}
      className="relative flex h-9 w-9 items-center justify-center rounded-md text-neutral-400 transition hover:bg-neutral-900 hover:text-white"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-current">
        <path d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2m6-6v-5a6 6 0 0 0-4.5-5.8V4.5a1.5 1.5 0 0 0-3 0v.7A6 6 0 0 0 6 11v5l-2 2v1h16v-1l-2-2Z" />
      </svg>

      {unread > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-black">
          {unread > 9 ? "9+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
