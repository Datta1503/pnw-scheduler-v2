"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { pillClass } from "@/lib/sport-colors";

export default function EditGameForm(props) {
  const gameId = props.gameId;
  const backHref = props.backHref;
  const router = useRouter();

  const [game, setGame] = useState(null);
  const [sports, setSports] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const [opponent, setOpponent] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [isHome, setIsHome] = useState(true);
  const [sportId, setSportId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [venueText, setVenueText] = useState("");

  useEffect(
    function () {
      async function load() {
        try {
          const response = await fetch("/api/games/" + gameId + "/edit");
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || "Could not load");

          setGame(data.game);
          setSports(data.sports);
          setLocations(data.locations);

          setOpponent(data.game.opponent);
          setDate(data.game.date);
          setTime(data.game.time);
          setIsHome(data.game.isHome);
          setSportId(String(data.game.sportId));
          setLocationId(
            data.game.locationId ? String(data.game.locationId) : "other"
          );
          setVenueText(data.game.venueText || "");
        } catch (err) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      }
      load();
    },
    [gameId]
  );

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/games/" + gameId + "/edit", {
        method: "PATCH",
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
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save");

      setSaved(true);
      setTimeout(function () {
        router.push(backHref);
        router.refresh();
      }, 900);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";
  const labelClass = "block text-sm font-medium text-neutral-700";

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading…</p>;
  }

  if (!game) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error || "Could not load this game."}
      </p>
    );
  }

  const timeMoved = date !== game.date || time !== game.time;
  const venueReady = isHome
    ? Boolean((locationId && locationId !== "other") || venueText.trim())
    : Boolean(venueText.trim());
  const canSubmit = opponent.trim() && date && time && sportId && venueReady;

  return (
    <div className="max-w-xl">
      {saved ? (
        <p className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm font-medium text-green-800">
          Saved. Going back…
        </p>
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

        {timeMoved && game.respondedCount > 0 ? (
          <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 fill-amber-600"
            >
              <path d="M12 2 1 21h22L12 2m0 4.5L19.5 19h-15L12 6.5M11 10v4h2v-4h-2m0 6v2h2v-2h-2Z" />
            </svg>
            <div>
              <p className="text-sm font-medium text-amber-900">
                {game.respondedCount} student
                {game.respondedCount === 1 ? " has" : "s have"} already
                responded to this game
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                Their responses will be kept, but they may no longer be free at
                the new time.
                {game.assignedCount > 0
                  ? " " +
                    game.assignedCount +
                    (game.assignedCount === 1
                      ? " is already assigned."
                      : " are already assigned.")
                  : ""}{" "}
                Let them know the game moved.
              </p>
            </div>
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
                setLocationId("");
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
          {game.canChangeSport ? (
            <select
              id="sportId"
              value={sportId}
              onChange={function (e) {
                setSportId(e.target.value);
              }}
              className={inputClass}
            >
              {sports.map(function (sport) {
                return (
                  <option key={sport.id} value={sport.id}>
                    {sport.name}
                  </option>
                );
              })}
            </select>
          ) : (
            <div className="mt-1.5">
              <span
                className={
                  "rounded px-2.5 py-1 text-sm font-medium " +
                  pillClass(game.sportColor)
                }
              >
                {game.sportName}
              </span>
            </div>
          )}
          {game.canChangeSport && game.assignedCount > 0 ? (
            <p className="mt-1.5 text-xs text-neutral-500">
              Unassign everyone before changing the sport.
            </p>
          ) : null}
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
              {locations.map(function (location) {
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
                placeholder="Type a venue name"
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
              className={inputClass}
            />
          </div>
        )}

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy || !canSubmit}
            className="rounded-lg bg-neutral-900 px-5 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={function () {
              router.push(backHref);
            }}
            className="rounded-lg border border-neutral-300 px-4 py-2.5 font-medium text-neutral-700 transition hover:bg-neutral-100"
          >
            Cancel
          </button>
        </div>
      </form>

      <p className="mt-4 text-sm text-neutral-500">
        Positions are edited on the staffing page.
      </p>
    </div>
  );
}
