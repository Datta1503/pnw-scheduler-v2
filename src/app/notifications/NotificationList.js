"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

function timeAgo(value) {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return "";

  const seconds = Math.floor((Date.now() - then) / 1000);

  if (seconds < 60) return "just now";
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
  }
  if (seconds < 86400) {
    const hours = Math.floor(seconds / 3600);
    return hours + (hours === 1 ? " hour ago" : " hours ago");
  }
  if (seconds < 604800) {
    const days = Math.floor(seconds / 86400);
    return days + (days === 1 ? " day ago" : " days ago");
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/Chicago",
  }).format(new Date(then));
}

export default function NotificationList() {
  const router = useRouter();

  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async function () {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page) });
        if (unreadOnly) params.set("unreadOnly", "true");

        const response = await fetch("/api/notifications?" + params.toString());
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load");

        setNotifications(data.notifications);
        setUnread(data.unread);
        setTotalPages(data.totalPages);
        setError("");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [page, unreadOnly]
  );

  useEffect(
    function () {
      load();
    },
    [load]
  );

  useEffect(
    function () {
      setPage(1);
    },
    [unreadOnly]
  );

  async function open(notification) {
    if (!notification.read) {
      try {
        await fetch("/api/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: notification.id }),
        });
      } catch {
        setError("Could not mark it read");
      }
    }

    if (notification.url) {
      router.push(notification.url);
      return;
    }

    await load();
  }

  async function readAll() {
    setBusy(true);
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "readAll" }),
      });
      await load();
    } catch {
      setError("Could not mark them read");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={function () {
              setUnreadOnly(false);
            }}
            className={
              "rounded-lg px-3 py-1.5 text-sm font-medium transition " +
              (!unreadOnly
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-600 hover:bg-neutral-200")
            }
          >
            All
          </button>
          <button
            type="button"
            onClick={function () {
              setUnreadOnly(true);
            }}
            className={
              "rounded-lg px-3 py-1.5 text-sm font-medium transition " +
              (unreadOnly
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-600 hover:bg-neutral-200")
            }
          >
            Unread
            {unread > 0 ? (
              <span className="ml-1.5 opacity-60">{unread}</span>
            ) : null}
          </button>
        </div>

        {unread > 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={readAll}
            className="text-sm font-medium text-neutral-600 underline underline-offset-2 transition hover:text-neutral-900 disabled:opacity-40"
          >
            Mark all read
          </button>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <p className="mt-6 text-sm text-neutral-500">Loading…</p>
      ) : notifications.length === 0 ? (
        <p className="mt-4 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
          {unreadOnly ? "Nothing unread." : "No notifications yet."}
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {notifications.map(function (notification) {
            return (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={function () {
                    open(notification);
                  }}
                  className={
                    "w-full rounded-xl border p-4 text-left transition hover:border-neutral-900 " +
                    (notification.read
                      ? "border-neutral-200 bg-white"
                      : "border-amber-300 bg-amber-50")
                  }
                >
                  <div className="flex items-start justify-between gap-3">
                    <p
                      className={
                        "min-w-0 " +
                        (notification.read
                          ? "font-medium text-neutral-700"
                          : "font-semibold text-neutral-900")
                      }
                    >
                      {notification.title}
                    </p>
                    <span className="shrink-0 text-xs text-neutral-400">
                      {timeAgo(notification.createdAt)}
                    </span>
                  </div>

                  {notification.body ? (
                    <p className="mt-1 text-sm leading-relaxed text-neutral-600">
                      {notification.body}
                    </p>
                  ) : null}

                  {!notification.read ? (
                    <span className="mt-2 inline-block rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">
                      New
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={function () {
              setPage(page - 1);
            }}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-sm text-neutral-500">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={function () {
              setPage(page + 1);
            }}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
