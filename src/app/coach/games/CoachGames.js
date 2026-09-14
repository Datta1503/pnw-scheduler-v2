"use client";

import { useState, useEffect, useCallback } from "react";
import { pillClass } from "@/lib/sport-colors";
import Link from "next/link";

const TAB_LABELS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "today", label: "Today" },
  { key: "history", label: "Past" },
];

export default function CoachGames() {
  const [games, setGames] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, today: 0, history: 0 });
  const [tab, setTab] = useState("upcoming");
  const [scope, setScope] = useState("mine");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(
    async function () {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          tab: tab,
          page: String(page),
          scope: scope === "all" ? "all" : "mine",
        });
        if (search.trim()) params.set("search", search.trim());

        const response = await fetch("/api/coach/games?" + params.toString());
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load games");

        setGames(data.games);
        setCounts(data.counts);
        setTotalPages(data.totalPages);
        setError("");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [tab, page, search, scope]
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
      setOpenId(null);
    },
    [tab, search, scope]
  );

  async function toggle(game) {
    if (openId === game.id) {
      setOpenId(null);
      setDetail(null);
      return;
    }

    setOpenId(game.id);
    setDetail(null);
    setDetailLoading(true);

    try {
      const response = await fetch("/api/coach/games/" + game.id);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load");
      setDetail(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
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

        <span className="mx-1 h-5 w-px bg-neutral-300" />

        <button
          type="button"
          onClick={function () {
            setScope(scope === "mine" ? "all" : "mine");
          }}
          className={
            "rounded-lg px-3 py-1.5 text-sm font-medium transition " +
            (scope === "all"
              ? "bg-neutral-900 text-white"
              : "bg-white text-neutral-600 hover:bg-neutral-200")
          }
        >
          {scope === "all" ? "All sports" : "My sport only"}
        </button>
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
              const open = openId === game.id;
              const complete = game.slots > 0 && game.filled === game.slots;

              return (
                <li key={game.id}>
                  <button
                    type="button"
                    onClick={function () {
                      toggle(game);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-neutral-50 sm:px-5"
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
                        {!game.isMine ? (
                          <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-500">
                            other sport
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 truncate text-sm text-neutral-500">
                        {game.date} · {game.time}
                        {game.venue ? " · " + game.venue : ""}
                      </p>
                    </div>

                    <span
                      className={
                        "hidden shrink-0 rounded-full px-2.5 py-1 text-xs font-medium sm:inline " +
                        (complete
                          ? "bg-green-100 text-green-800"
                          : "bg-amber-100 text-amber-800")
                      }
                    >
                      {game.filled} of {game.slots}
                    </span>

                    <span
                      className={
                        "shrink-0 text-neutral-400 transition " +
                        (open ? "rotate-180" : "")
                      }
                      aria-hidden="true"
                    >
                      &#9662;
                    </span>
                  </button>

                  {open ? (
                    <div className="border-t border-neutral-200 bg-neutral-50 px-4 py-4 sm:px-5">
                      {detailLoading ? (
                        <p className="text-sm text-neutral-500">Loading…</p>
                      ) : !detail ? (
                        <p className="text-sm text-neutral-500">
                          Could not load details.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {detail.game.isMine ? (
                            <Link
                              href={"/coach/games/" + game.id + "/edit"}
                              className="inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                            >
                              Edit game details
                            </Link>
                          ) : null}

                          <div>
                            <p className="text-sm font-semibold text-neutral-900">
                              Student positions
                            </p>
                            {detail.positions.length === 0 ? (
                              <p className="mt-1 text-sm text-amber-700">
                                No positions on this game yet.
                              </p>
                            ) : (
                              <ul className="mt-2 space-y-1">
                                {detail.positions.map(function (slot) {
                                  return (
                                    <li
                                      key={slot.id}
                                      className="flex flex-wrap items-baseline gap-x-2 text-sm"
                                    >
                                      <span className="font-medium text-neutral-800">
                                        {slot.name}
                                        {slot.slotIndex > 0
                                          ? " " + (slot.slotIndex + 1)
                                          : ""}
                                      </span>
                                      <span
                                        className={
                                          slot.student
                                            ? "text-neutral-900"
                                            : "text-amber-700"
                                        }
                                      >
                                        {slot.student || "unfilled"}
                                      </span>
                                      <span className="text-neutral-400">
                                        reports {slot.reportTime}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>

                          {detail.staff.length > 0 ? (
                            <div>
                              <p className="text-sm font-semibold text-neutral-900">
                                Game-day staff
                              </p>
                              <ul className="mt-2 space-y-1">
                                {detail.staff.map(function (slot) {
                                  return (
                                    <li
                                      key={slot.id}
                                      className="flex flex-wrap items-baseline gap-x-2 text-sm"
                                    >
                                      <span className="font-medium text-neutral-800">
                                        {slot.role}
                                        {slot.slotIndex > 0
                                          ? " " + (slot.slotIndex + 1)
                                          : ""}
                                      </span>
                                      <span
                                        className={
                                          slot.member
                                            ? "text-neutral-900"
                                            : "text-amber-700"
                                        }
                                      >
                                        {slot.member || "unfilled"}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          ) : null}
                        </div>
                      )}
                    </div>
                  ) : null}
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
