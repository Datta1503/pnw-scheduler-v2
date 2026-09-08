"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { pillClass } from "@/lib/sport-colors";
import CrewList from "@/components/CrewList";

const TAB_LABELS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "today", label: "Today" },
  { key: "history", label: "Past" },
];

export default function AssignedList() {
  const [shifts, setShifts] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, today: 0, history: 0 });
  const [tab, setTab] = useState("upcoming");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(function () {
    async function load() {
      try {
        const response = await fetch("/api/student/assigned");
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load your shifts");
        }
        setShifts(result.shifts);
        setCounts(result.counts);
        if (result.counts.today > 0) setTab("today");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const term = search.trim().toLowerCase();

  let visible = shifts.filter(function (shift) {
    return shift.tab === tab;
  });

  if (tab === "history") {
    visible = visible.slice().reverse();
  }

  if (term) {
    visible = visible.filter(function (shift) {
      return (
        shift.opponent.toLowerCase().includes(term) ||
        shift.position.toLowerCase().includes(term) ||
        shift.sport.toLowerCase().includes(term) ||
        (shift.venue || "").toLowerCase().includes(term)
      );
    });
  }

  function card(shift) {
    const dim = shift.tab === "history";

    return (
      <div
        key={shift.id}
        className={
          "rounded-xl border bg-white p-4 sm:p-5 " +
          (dim ? "border-neutral-200 opacity-60" : "border-neutral-300")
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={
              "rounded px-2 py-0.5 text-xs font-medium " + pillClass(shift.color)
            }
          >
            {shift.sport}
          </span>
          <span
            className={
              "rounded px-1.5 py-0.5 text-xs font-semibold " +
              (shift.isHome
                ? "bg-neutral-900 text-white"
                : "bg-neutral-200 text-neutral-700")
            }
          >
            {shift.isHome ? "HOME" : "AWAY"}
          </span>
          <span className="font-semibold text-neutral-900">
            {shift.opponent}
          </span>
        </div>

        <p className="mt-3 text-2xl font-bold tracking-tight text-neutral-900">
          {shift.position}
        </p>

        <dl className="mt-3 space-y-1.5 text-sm">
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-neutral-500">Report by</dt>
            <dd className="font-semibold text-neutral-900">
              {shift.reportTime}
              {shift.reportDate !== shift.date
                ? " on " + shift.reportDate
                : ""}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-neutral-500">Game starts</dt>
            <dd className="text-neutral-800">
              {shift.date} · {shift.time}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-neutral-500">Where</dt>
            <dd className="text-neutral-800">{shift.venue || "TBD"}</dd>
          </div>
        </dl>

        <div className="mt-4 border-t border-neutral-200 pt-3">
          <p className="mb-2 text-sm font-medium text-neutral-700">
            Who else is working
          </p>
          <CrewList crew={shift.crew} />
        </div>
      </div>
    );
  }

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading…</p>;
  }

  if (error) {
    return (
      <p
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
      >
        {error}
      </p>
    );
  }

  const nothingAtAll = shifts.length === 0;

  return (
    <div>
      {nothingAtAll ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <p className="text-neutral-700">You have no shifts yet.</p>
          <p className="mt-1 text-sm text-neutral-500">
            Tell the office which games you can work and they will assign you.
          </p>
          <Link
            href="/student/games"
            className="mt-4 inline-block rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700"
          >
            See all games
          </Link>
        </div>
      ) : (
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
            placeholder="Search opponent, position, sport, or venue…"
            className="mt-4 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
          />

          {visible.length === 0 ? (
            <p className="mt-4 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
              {term ? "No matches." : "Nothing in this tab."}
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {visible.map(function (shift) {
                return card(shift);
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
