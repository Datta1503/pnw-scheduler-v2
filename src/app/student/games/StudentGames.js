"use client";

import { useState, useEffect, useCallback } from "react";
import { pillClass } from "@/lib/sport-colors";
import CrewList from "@/components/CrewList";

const TAB_LABELS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "today", label: "Today" },
  { key: "history", label: "Past" },
];

export default function StudentGames() {
  const [games, setGames] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, today: 0, history: 0 });
  const [tab, setTab] = useState("upcoming");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async function () {
      setLoading(true);
      try {
        const params = new URLSearchParams({ tab: tab, page: String(page) });
        const response = await fetch("/api/student/games?" + params.toString());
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
    [tab, page]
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
    [tab]
  );

  function flash(message) {
    setNotice(message);
    setTimeout(function () {
      setNotice("");
    }, 2500);
  }

  function openPicker(game) {
    setError("");
    if (openId === game.id) {
      setOpenId(null);
      return;
    }
    setOpenId(game.id);
    setDraft(game.chosenPositionIds || []);
  }

  async function withdraw(game) {
    const sure = window.confirm(
      "Withdraw from this game? The office will give your position to someone else."
    );
    if (!sure) return;
    await save(game, false);
  }

  function togglePosition(id) {
    setDraft(function (current) {
      if (current.includes(id)) {
        return current.filter(function (value) {
          return value !== id;
        });
      }
      return current.concat([id]);
    });
  }

  async function save(game, available) {
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/student/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameId: game.id,
          available: available,
          positionIds: available ? draft : [],
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save");

      setOpenId(null);
      setDraft([]);
      await load();

      if (data.withdrewFrom) {
        flash("You are no longer working " + data.withdrewFrom);
      } else {
        flash(available ? "Saved" : "Marked as can't work");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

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

      {notice ? (
        <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {notice}
        </p>
      ) : null}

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
      ) : games.length === 0 ? (
        <p className="mt-6 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
          No games in this tab.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {games.map(function (game) {
            const open = openId === game.id;
            const assigned = Boolean(game.assignedPositionId);

            const assignedName = assigned
              ? (game.offeredPositions.find(function (p) {
                  return p.id === game.assignedPositionId;
                }) || {}).name
              : null;

            return (
              <div
                key={game.id}
                className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
              >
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
                  <span className="font-semibold text-neutral-900">
                    {game.opponent}
                  </span>
                </div>

                <p className="mt-1 text-sm text-neutral-500">
                  {game.date} · {game.time}
                  {game.venue ? " · " + game.venue : ""}
                </p>

                {game.past ? (
                  <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5">
                    <p className="text-sm text-neutral-600">
                      {assigned
                        ? "You worked this game as " + assignedName + "."
                        : game.responded && game.available
                          ? "You signed up but this game has passed."
                          : "This game has passed."}
                    </p>
                  </div>
                ) : assigned && !open ? (
                  <div className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5">
                    <p className="text-sm font-semibold text-green-900">
                      You are working this game
                    </p>
                    <p className="mt-0.5 text-sm text-green-800">
                      {assignedName}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={function () {
                          openPicker(game);
                        }}
                        className="rounded-lg border border-green-300 bg-white px-3 py-1.5 text-sm font-medium text-green-900 transition hover:bg-green-100"
                      >
                        Change positions
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={function () {
                          withdraw(game);
                        }}
                        className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                      >
                        Withdraw
                      </button>
                    </div>

                    <div className="mt-3 border-t border-green-200 pt-3">
                      <p className="mb-2 text-sm font-medium text-green-900">
                        Who else is working
                      </p>
                      <CrewList crew={game.crew} />
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    {game.responded ? (
                      <p
                        className={
                          "text-sm font-medium " +
                          (game.available
                            ? "text-green-700"
                            : "text-neutral-500")
                        }
                      >
                        {game.available
                          ? "You said you can work " +
                            game.chosenPositionIds.length +
                            " position" +
                            (game.chosenPositionIds.length === 1 ? "" : "s")
                          : "You said you cannot work this game"}
                      </p>
                    ) : (
                      <p className="text-sm text-amber-700">
                        You have not responded yet
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={function () {
                          openPicker(game);
                        }}
                        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700"
                      >
                        {open
                          ? "Close"
                          : game.responded && game.available
                            ? "Change positions"
                            : "I can work"}
                      </button>

                      {game.responded && !game.available ? null : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={function () {
                            save(game, false);
                          }}
                          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-40"
                        >
                          I can&apos;t work
                        </button>
                      )}
                    </div>

                    {open ? (
                      <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                        <p className="text-base font-semibold text-neutral-900">
                          Which positions can you work?
                        </p>
                        <p className="mt-1 text-sm font-semibold text-neutral-700">
                          Pick as many as you would like. Report times shown.
                        </p>

                        <div className="mt-3 space-y-2">
                          {game.offeredPositions.map(function (position) {
                            const picked = draft.includes(position.id);
                            return (
                              <button
                                key={position.id}
                                type="button"
                                onClick={function () {
                                  togglePosition(position.id);
                                }}
                                className={
                                  "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition " +
                                  (picked
                                    ? "border-neutral-900 bg-neutral-900 text-white"
                                    : "border-neutral-300 bg-white text-neutral-800 hover:border-neutral-500")
                                }
                              >
                                <span className="min-w-0">
                                  <span className="block font-medium">
                                    {position.name}
                                  </span>
                                  <span
                                    className={
                                      "block text-xs font-semibold " +
                                      (picked ? "text-red-300" : "text-red-600")
                                    }
                                  >
                                    Report time for the event is:{" "}
                                    {position.reportTime}
                                    {position.slots > 1
                                      ? " · " + position.slots + " needed"
                                      : ""}
                                  </span>
                                </span>
                                <span
                                  className={
                                    "shrink-0 text-lg " +
                                    (picked ? "opacity-100" : "opacity-0")
                                  }
                                  aria-hidden="true"
                                >
                                  &#10003;
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-3 flex gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5">
                          <svg
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 fill-amber-600"
                          >
                            <path d="M12 2 1 21h22L12 2m0 4.5L19.5 19h-15L12 6.5M11 10v4h2v-4h-2m0 6v2h2v-2h-2Z" />
                          </svg>
                          <p className="text-xs leading-relaxed text-amber-900">
                            Signing up does not guarantee you a position. The
                            office assigns based on how many people are needed.
                            If you are not assigned this time, look out for
                            future games.
                          </p>
                        </div>

                        <button
                          type="button"
                          disabled={busy || draft.length === 0}
                          onClick={function () {
                            save(game, true);
                          }}
                          className="mt-3 w-full rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
                        >
                          {draft.length === 0
                            ? "Pick at least one"
                            : "Save " + draft.length + " position" + (draft.length === 1 ? "" : "s")}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            );
          })}
        </div>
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
