"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { pillClass } from "@/lib/sport-colors";

const TAB_LABELS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "today", label: "Today" },
  { key: "history", label: "Past" },
];

export default function AvailabilityList() {
  const [responses, setResponses] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, today: 0, history: 0 });
  const [tab, setTab] = useState("upcoming");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async function () {
    try {
      const response = await fetch("/api/student/availability");
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not load your responses");
      }
      setResponses(result.responses);
      setCounts(result.counts);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(
    function () {
      load();
    },
    [load]
  );

  function flash(message) {
    setNotice(message);
    setTimeout(function () {
      setNotice("");
    }, 2500);
  }

  async function markUnavailable(item) {
    const message = item.assignedPosition
      ? "Withdraw from this game? The office will give your " +
        item.assignedPosition +
        " position to someone else."
      : "Change this to cannot work?";

    if (!window.confirm(message)) return;

    setBusyId(item.id);
    setError("");

    try {
      const response = await fetch("/api/student/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameId: item.gameId,
          available: false,
          positionIds: [],
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save");

      await load();
      flash(
        result.withdrewFrom
          ? "You are no longer working " + result.withdrewFrom
          : "Updated"
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const term = search.trim().toLowerCase();

  let visible = responses.filter(function (item) {
    return item.tab === tab;
  });

  if (tab === "history") visible = visible.slice().reverse();

  if (term) {
    visible = visible.filter(function (item) {
      return (
        item.opponent.toLowerCase().includes(term) ||
        item.sport.toLowerCase().includes(term) ||
        (item.venue || "").toLowerCase().includes(term) ||
        item.chosen.join(" ").toLowerCase().includes(term)
      );
    });
  }

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading…</p>;
  }

  if (responses.length === 0) {
    return (
      <div className="rounded-xl border border-neutral-200 bg-white p-6">
        <p className="text-neutral-700">
          You have not responded to any games yet.
        </p>
        <Link
          href="/student/games"
          className="mt-4 inline-block rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700"
        >
          See all games
        </Link>
      </div>
    );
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

      <input
        type="search"
        value={search}
        onChange={function (e) {
          setSearch(e.target.value);
        }}
        placeholder="Search opponent, sport, venue, or position…"
        className="mt-4 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
      />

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

      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
          {term ? "No matches." : "Nothing in this tab."}
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {visible.map(function (item) {
            const past = item.tab === "history";

            return (
              <div
                key={item.id}
                className={
                  "rounded-xl border border-neutral-200 bg-white p-4 sm:p-5 " +
                  (past ? "opacity-60" : "")
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={
                      "rounded px-2 py-0.5 text-xs font-medium " +
                      pillClass(item.color)
                    }
                  >
                    {item.sport}
                  </span>
                  <span
                    className={
                      "rounded px-1.5 py-0.5 text-xs font-semibold " +
                      (item.isHome
                        ? "bg-neutral-900 text-white"
                        : "bg-neutral-200 text-neutral-700")
                    }
                  >
                    {item.isHome ? "HOME" : "AWAY"}
                  </span>
                  <span className="font-semibold text-neutral-900">
                    {item.opponent}
                  </span>
                </div>

                <p className="mt-1 text-sm text-neutral-500">
                  {item.date} · {item.time}
                  {item.venue ? " · " + item.venue : ""}
                </p>

                {item.assignedPosition ? (
                  <p className="mt-3 text-sm font-semibold text-green-800">
                    Assigned: {item.assignedPosition}
                  </p>
                ) : item.available ? (
                  <div className="mt-3">
                    <p className="text-sm text-neutral-600">You can work:</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.chosen.map(function (name) {
                        return (
                          <span
                            key={name}
                            className="rounded-full border border-neutral-300 px-2.5 py-0.5 text-xs font-medium text-neutral-700"
                          >
                            {name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-neutral-500">
                    You said you cannot work this game
                  </p>
                )}

                {!past ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href="/student/games"
                      className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
                    >
                      Change
                    </Link>

                    {item.available ? (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={function () {
                          markUnavailable(item);
                        }}
                        className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-40"
                      >
                        {item.assignedPosition ? "Withdraw" : "Can't work"}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
