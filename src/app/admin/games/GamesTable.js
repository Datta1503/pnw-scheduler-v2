"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { pillClass } from "@/lib/sport-colors";

const TAB_LABELS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "today", label: "Today" },
  { key: "history", label: "History" },
];

export default function GamesTable() {
  const router = useRouter();
  const [games, setGames] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, today: 0, history: 0 });
  const [tab, setTab] = useState("upcoming");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(
    async function () {
      setLoading(true);
      try {
        const params = new URLSearchParams({ tab: tab, page: String(page) });
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch("/api/admin/games?" + params.toString());
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load games");

        setGames(data.games);
        setCounts(data.counts);
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setError("");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [tab, page, search]
  );

  useEffect(
    function () {
      const timer = setTimeout(load, 250);
      return function () {
        clearTimeout(timer);
      };
    },
    [load]
  );

  useEffect(
    function () {
      setPage(1);
    },
    [tab, search]
  );

  async function handleDelete(event, game) {
    event.stopPropagation();
    const ok = window.confirm(
      "Delete the game against " + game.opponent + "? This cannot be undone."
    );
    if (!ok) return;

    setBusyId(game.id);
    try {
      const response = await fetch("/api/admin/games/" + game.id, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  function openGame(game) {
    router.push("/admin/games/" + game.id);
  }

  const inputClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {TAB_LABELS.map(function (item) {
          return (
            <button
              key={item.key}
              type="button"
              onClick={function () {
                setTab(item.key);
              }}
              className={
                "rounded-lg px-3 py-1.5 text-sm font-medium transition " +
                (tab === item.key
                  ? "bg-neutral-900 text-white"
                  : "bg-white text-neutral-600 hover:bg-neutral-200")
              }
            >
              {item.label}
              <span className="ml-1.5 opacity-60">{counts[item.key]}</span>
            </button>
          );
        })}
      </div>

      <input
        type="search"
        value={search}
        onChange={function (e) {
          setSearch(e.target.value);
        }}
        placeholder="Search opponent, sport, or venue…"
        className={"mt-4 " + inputClass}
      />

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        {loading ? (
          <p className="p-6 text-sm text-neutral-500">Loading…</p>
        ) : games.length === 0 ? (
          <p className="p-6 text-sm text-neutral-500">
            {search.trim() ? "No matches." : "No games in this tab."}
          </p>
        ) : (
          <ul className="divide-y divide-neutral-200">
            {games.map(function (game) {
              const short = game.filled + " of " + game.slots;
              const complete = game.slots > 0 && game.filled === game.slots;

              return (
                <li key={game.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={function () {
                      openGame(game);
                    }}
                    onKeyDown={function (e) {
                      if (e.key === "Enter") openGame(game);
                    }}
                    className="flex cursor-pointer items-center gap-3 px-4 py-3 transition hover:bg-neutral-50 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={
                            "rounded px-2 py-0.5 text-xs font-medium " +
                            pillClass(game.color)
                          }
                        >
                          {game.sport}
                        </span>
                        <span
                          className={
                            "rounded px-1.5 py-0.5 text-xs font-semibold " +
                            (game.isHome
                              ? "bg-neutral-900 text-white"
                              : "bg-neutral-200 text-neutral-700")
                          }
                        >
                          {game.isHome ? "HOME" : "AWAY"}
                        </span>
                        <span className="truncate font-medium text-neutral-900">
                          {game.opponent}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm text-neutral-500">
                        {game.date} · {game.time}
                        {game.venue ? " · " + game.venue : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <span
                        className={
                          "hidden rounded-full px-2.5 py-1 text-xs font-medium sm:inline " +
                          (complete
                            ? "bg-green-100 text-green-800"
                            : "bg-amber-100 text-amber-800")
                        }
                      >
                        {short} filled
                      </span>

                      <button
                        type="button"
                        disabled={busyId === game.id}
                        onClick={function (e) {
                          handleDelete(e, game);
                        }}
                        className="rounded-lg px-2 py-1 text-sm text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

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
            Page {page} of {totalPages} · {total} games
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
