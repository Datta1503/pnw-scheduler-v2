"use client";

import { useState, useEffect } from "react";
import MonthCalendar from "@/components/MonthCalendar";

export default function CalendarView() {
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(function () {
    async function load() {
      try {
        const response = await fetch("/api/calendar");
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || "Could not load the calendar");
        }
        setGames(result.games);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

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

  return <MonthCalendar games={games} linkBase="/admin/games/" />;
}
