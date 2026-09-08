"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import SlotChips from "./SlotChips";
import { pillClass } from "@/lib/sport-colors";

export default function AddGameForm() {
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);

  const [opponent, setOpponent] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [isHome, setIsHome] = useState(true);
  const [sportId, setSportId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [venueText, setVenueText] = useState("");
  const [positionCounts, setPositionCounts] = useState({});
  const [staffCounts, setStaffCounts] = useState({});
  const [sameDay, setSameDay] = useState([]);

  useEffect(function () {
    async function load() {
      try {
        const response = await fetch("/api/admin/game-options");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load options");
        setOptions(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const checkSameDay = useCallback(async function (value) {
    if (!value) {
      setSameDay([]);
      return;
    }
    try {
      const response = await fetch("/api/games-on-date?date=" + value);
      const data = await response.json();
      setSameDay(response.ok ? data.games : []);
    } catch {
      setSameDay([]);
    }
  }, []);

  useEffect(
    function () {
      const timer = setTimeout(function () {
        checkSameDay(date);
      }, 300);
      return function () {
        clearTimeout(timer);
      };
    },
    [date, checkSameDay]
  );

  function reset() {
    setOpponent("");
    setDate("");
    setTime("");
    setIsHome(true);
    setSportId("");
    setLocationId("");
    setVenueText("");
    setPositionCounts({});
    setStaffCounts({});
    setSameDay([]);
  }

  function toSlots(counts) {
    return Object.keys(counts).map(function (id) {
      return { id: Number(id), count: counts[id] };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setCreated(null);
    setBusy(true);

    try {
      const response = await fetch("/api/admin/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opponent: opponent,
          date: date,
          time: time,
          isHome: isHome,
          sportId: Number(sportId),
          locationId:
            isHome && locationId && locationId !== "other"
              ? Number(locationId)
              : null,
          venueText: venueText || null,
          positions: toSlots(positionCounts),
          staffRoles: toSlots(staffCounts),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not create the game");
        return;
      }

      setCreated(data.game);
      reset();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";
  const labelClass = "block text-sm font-medium text-neutral-700";

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading…</p>;
  }

  if (!options) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error || "Could not load the form."}
      </p>
    );
  }

  const positionsChosen = Object.keys(positionCounts).length > 0;
  const venueReady = isHome
    ? Boolean((locationId && locationId !== "other") || venueText.trim())
    : Boolean(venueText.trim());
  const canSubmit =
    opponent.trim() && date && time && sportId && positionsChosen && venueReady;

  return (
    <div className="max-w-xl">
      {created ? (
        <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-5">
          <p className="font-semibold text-green-900">
            Game added: {created.opponent}
          </p>
          <p className="mt-1 text-sm text-green-800">
            {created.positions ? created.positions.length : 0} position slot(s)
            {created.staff && created.staff.length
              ? " and " + created.staff.length + " staff slot(s)"
              : ""}{" "}
            created.
          </p>
          <div className="mt-4 flex gap-3 text-sm">
            <button
              type="button"
              onClick={function () {
                setCreated(null);
              }}
              className="font-medium text-green-900 underline underline-offset-2"
            >
              Add another
            </button>
            <Link
              href="/admin/games"
              className="font-medium text-green-900 underline underline-offset-2"
            >
              View games
            </Link>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6"
      >
        <div>
          <label htmlFor="opponent" className={labelClass}>
            Opponent
          </label>
          <input
            id="opponent"
            type="text"
            value={opponent}
            onChange={function (e) {
              setOpponent(e.target.value);
            }}
            placeholder="Wisconsin-Parkside"
            className={inputClass}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="date" className={labelClass}>
              Date
            </label>
            <input
              id="date"
              type="date"
              value={date}
              onChange={function (e) {
                setDate(e.target.value);
              }}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="time" className={labelClass}>
              Time
            </label>
            <input
              id="time"
              type="time"
              value={time}
              onChange={function (e) {
                setTime(e.target.value);
              }}
              className={inputClass}
            />
          </div>
        </div>

        {sameDay.length > 0 ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5">
            <div className="flex gap-2">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 fill-amber-600"
              >
                <path d="M12 2 1 21h22L12 2m0 4.5L19.5 19h-15L12 6.5M11 10v4h2v-4h-2m0 6v2h2v-2h-2Z" />
              </svg>
              <div className="min-w-0">
                <p className="text-sm font-medium text-amber-900">
                  {sameDay.length} other game
                  {sameDay.length === 1 ? "" : "s"} already on this date
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                  Plan carefully. The same student workers may be spread across
                  both games, so you could end up short staffed.
                </p>
              </div>
            </div>
            <ul className="mt-2 space-y-1 pl-6">
              {sameDay.map(function (game) {
                return (
                  <li key={game.id} className="text-sm text-amber-800">
                    <span
                      className={
                        "mr-1.5 rounded px-1.5 py-0.5 text-xs font-medium " +
                        pillClass(game.color)
                      }
                    >
                      {game.sport}
                    </span>
                    {game.time} vs {game.opponent}
                    {game.venue ? " · " + game.venue : ""}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div>
          <span className={labelClass}>Home or away</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={function () {
                setIsHome(true);
                setVenueText("");
              }}
              className={
                "rounded-lg px-4 py-2.5 font-semibold transition " +
                (isHome
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-300 text-neutral-700 hover:bg-neutral-50")
              }
            >
              Home
            </button>
            <button
              type="button"
              onClick={function () {
                setIsHome(false);
                setLocationId("");
              }}
              className={
                "rounded-lg px-4 py-2.5 font-semibold transition " +
                (!isHome
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-300 text-neutral-700 hover:bg-neutral-50")
              }
            >
              Away
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="sportId" className={labelClass}>
            Sport
          </label>
          <select
            id="sportId"
            value={sportId}
            onChange={function (e) {
              setSportId(e.target.value);
            }}
            className={inputClass}
          >
            <option value="">Choose a sport…</option>
            {options.sports.map(function (sport) {
              return (
                <option key={sport.id} value={sport.id}>
                  {sport.name}
                </option>
              );
            })}
          </select>
        </div>

        {isHome ? (
          <div>
            <label htmlFor="locationId" className={labelClass}>
              Location
            </label>
            <select
              id="locationId"
              value={locationId}
              onChange={function (e) {
                setLocationId(e.target.value);
                if (e.target.value && e.target.value !== "other") {
                  setVenueText("");
                }
              }}
              className={inputClass}
            >
              <option value="">Choose a location…</option>
              {options.locations.map(function (location) {
                return (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                );
              })}
              <option value="other">Other…</option>
            </select>

            {locationId === "other" ? (
              <input
                type="text"
                value={venueText}
                onChange={function (e) {
                  setVenueText(e.target.value);
                }}
                placeholder="Or type a venue name"
                className={inputClass}
              />
            ) : null}
          </div>
        ) : (
          <div>
            <label htmlFor="venueText" className={labelClass}>
              Venue
            </label>
            <input
              id="venueText"
              type="text"
              value={venueText}
              onChange={function (e) {
                setVenueText(e.target.value);
              }}
              placeholder="Parkside Sports Center"
              className={inputClass}
            />
          </div>
        )}

        <div>
          <span className={labelClass}>Positions needed</span>
          <p className="mb-2 mt-0.5 text-xs text-neutral-500">
            Tap to add, then set how many people you need.
          </p>
          <SlotChips
            items={options.positions}
            counts={positionCounts}
            onChange={setPositionCounts}
            emptyText="No active positions. Add some under Positions first."
          />
        </div>

        <div>
          <span className={labelClass}>Staff needed</span>
          <p className="mb-2 mt-0.5 text-xs text-neutral-500">
            Optional. Trainers, security, and so on.
          </p>
          <SlotChips
            items={options.staffRoles}
            counts={staffCounts}
            onChange={setStaffCounts}
            emptyText="No active staff roles yet."
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy || !canSubmit}
          className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create game"}
        </button>
      </form>
    </div>
  );
}
