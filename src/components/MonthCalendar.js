"use client";

import { useState } from "react";
import { dotClass, pillClass } from "@/lib/sport-colors";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function keyFor(year, month, day) {
  return (
    year +
    "-" +
    String(month + 1).padStart(2, "0") +
    "-" +
    String(day).padStart(2, "0")
  );
}

import Link from "next/link";

export default function MonthCalendar(props) {
  const games = props.games || [];
  const linkBase = props.linkBase || null;

  const today = new Date();
  const [cursor, setCursor] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });
  const [selected, setSelected] = useState(null);

  const byDay = new Map();
  for (const game of games) {
    if (!byDay.has(game.dayKey)) byDay.set(game.dayKey, []);
    byDay.get(game.dayKey).push(game);
  }

  const legend = [];
  const seenSports = new Set();
  for (const game of games) {
    if (game.sport && !seenSports.has(game.sport)) {
      seenSports.add(game.sport);
      legend.push({ sport: game.sport, color: game.color });
    }
  }
  legend.sort(function (a, b) {
    return a.sport.localeCompare(b.sport);
  });

  const firstDay = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const todayKey = keyFor(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const cells = [];
  for (let i = 0; i < firstDay; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(day);
  }

  function move(step) {
    let month = cursor.month + step;
    let year = cursor.year;
    if (month < 0) {
      month = 11;
      year -= 1;
    }
    if (month > 11) {
      month = 0;
      year += 1;
    }
    setCursor({ year: year, month: month });
    setSelected(null);
  }

  function goToday() {
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelected(todayKey);
  }

  const selectedGames = selected ? byDay.get(selected) || [] : [];

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-neutral-900">
          {MONTHS[cursor.month]} {cursor.year}
        </h2>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            onClick={function () {
              move(-1);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-600 transition hover:bg-neutral-100"
          >
            &#8249;
          </button>
          <button
            type="button"
            onClick={goToday}
            className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={function () {
              move(1);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-300 text-neutral-600 transition hover:bg-neutral-100"
          >
            &#8250;
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50">
          {WEEKDAYS.map(function (day) {
            return (
              <div
                key={day}
                className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-neutral-500"
              >
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{day.charAt(0)}</span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-7">
          {cells.map(function (day, index) {
            if (day === null) {
              return (
                <div
                  key={"blank-" + index}
                  className="min-h-16 border-b border-r border-neutral-100 bg-neutral-50/50 sm:min-h-24"
                />
              );
            }

            const key = keyFor(cursor.year, cursor.month, day);
            const dayGames = byDay.get(key) || [];
            const isToday = key === todayKey;
            const isSelected = key === selected;

            return (
              <button
                key={key}
                type="button"
                onClick={function () {
                  setSelected(isSelected ? null : key);
                }}
                className={
                  "min-h-16 border-b border-r border-neutral-100 p-1.5 text-left align-top transition sm:min-h-24 sm:p-2 " +
                  (isSelected
                    ? "bg-neutral-100"
                    : dayGames.length > 0
                      ? "hover:bg-neutral-50"
                      : "")
                }
              >
                <span
                  className={
                    "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium " +
                    (isToday
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-600")
                  }
                >
                  {day}
                </span>

                <div className="mt-1 space-y-0.5">
                  {dayGames.slice(0, 2).map(function (game) {
                    return (
                      <div
                        key={game.id}
                        className={
                          "truncate rounded px-1 py-0.5 text-[10px] font-medium leading-tight sm:text-xs " +
                          pillClass(game.color)
                        }
                      >
                        <span className="hidden sm:inline">
                          {game.time} {game.opponent}
                        </span>
                        <span className="sm:hidden">{game.sport}</span>
                      </div>
                    );
                  })}
                  {dayGames.length > 2 ? (
                    <p className="px-1 text-[10px] text-neutral-500">
                      +{dayGames.length - 2} more
                    </p>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedGames.length > 0 ? (
        <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-4">
          <h3 className="font-semibold text-neutral-900">
            {selectedGames.length} game
            {selectedGames.length === 1 ? "" : "s"}
          </h3>
          <ul className="mt-3 space-y-2">
            {selectedGames.map(function (game) {
              return (
                <li key={game.id} className="flex flex-wrap items-center gap-2">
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
                  <span className="text-sm text-neutral-900">
                    {game.time} vs {game.opponent}
                  </span>
                  {game.venue ? (
                    <span className="text-sm text-neutral-500">
                      · {game.venue}
                    </span>
                  ) : null}
                  {linkBase ? (
                    <Link
                      href={linkBase + game.id}
                      className="text-sm font-medium text-neutral-600 underline underline-offset-2 transition hover:text-neutral-900"
                    >
                      Staffing
                    </Link>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {legend.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          {legend.map(function (entry) {
            return (
              <span
                key={entry.sport}
                className="flex items-center gap-1.5 text-sm text-neutral-600"
              >
                <span
                  className={"h-2.5 w-2.5 rounded-full " + dotClass(entry.color)}
                />
                {entry.sport}
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
