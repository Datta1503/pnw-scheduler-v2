"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { SPORT_COLORS, pillClass, dotClass } from "@/lib/sport-colors";

export default function SportsManager() {
  const [sports, setSports] = useState([]);
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [paletteId, setPaletteId] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const menuRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/sports");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load sports");
      setSports(data.sports);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    function onClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuId(null);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  function flash(message) {
    setNotice(message);
    setTimeout(() => setNotice(""), 2500);
  }

  async function send(url, options, successMessage) {
    setError("");
    try {
      const response = await fetch(url, options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong");
      await load();
      if (successMessage) flash(successMessage);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function handleAdd(event) {
    event.preventDefault();
    if (!newName.trim()) return;
    const ok = await send(
      "/api/admin/sports",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, color: newColor || undefined }),
      },
      "Sport added"
    );
    if (ok) {
      setNewName("");
      setNewColor("");
    }
  }

  async function changeColor(sport, color) {
    setPaletteId(null);
    if (color === sport.color) return;
    setBusyId(sport.id);
    await send(
      `/api/admin/sports/${sport.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ color }),
      },
      "Color updated"
    );
    setBusyId(null);
  }

  async function toggleActive(sport) {
    setMenuId(null);
    setBusyId(sport.id);
    await send(
      `/api/admin/sports/${sport.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !sport.active }),
      },
      sport.active ? "Deactivated" : "Reactivated"
    );
    setBusyId(null);
  }

  async function saveRename(sport) {
    if (!editName.trim() || editName.trim() === sport.name) {
      setEditingId(null);
      return;
    }
    setBusyId(sport.id);
    const ok = await send(
      `/api/admin/sports/${sport.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName }),
      },
      "Renamed"
    );
    setBusyId(null);
    if (ok) setEditingId(null);
  }

  async function handleDelete(sport) {
    setMenuId(null);
    const confirmed = window.confirm(
      `Delete ${sport.name}? This cannot be undone.`
    );
    if (!confirmed) return;
    setBusyId(sport.id);
    await send(`/api/admin/sports/${sport.id}`, { method: "DELETE" }, "Deleted");
    setBusyId(null);
  }

  function startRename(sport) {
    setMenuId(null);
    setEditingId(sport.id);
    setEditName(sport.name);
  }

  function togglePalette(sport) {
    setMenuId(null);
    setPaletteId(paletteId === sport.id ? null : sport.id);
  }

  const term = search.trim().toLowerCase();
  const visible = term
    ? sports.filter((s) => s.name.toLowerCase().includes(term))
    : sports;

  const linkClass =
    "text-neutral-500 underline underline-offset-2 transition hover:text-neutral-900 disabled:opacity-40";
  const menuItemClass =
    "block w-full px-3 py-2.5 text-left text-sm transition hover:bg-neutral-100 disabled:opacity-40";

  return (
    <div className="max-w-2xl">
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Men's Basketball"
            className="flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
          />
          <button
            type="submit"
            className="rounded-lg bg-neutral-900 px-5 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
            disabled={!newName.trim()}
          >
            Add
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-neutral-500">Color</span>
          {SPORT_COLORS.map((color) => (
            <button
              key={color.token}
              type="button"
              title={color.label}
              onClick={() =>
                setNewColor(newColor === color.token ? "" : color.token)
              }
              className={`h-7 w-7 rounded-full ${color.swatch} transition ${
                newColor === color.token
                  ? "ring-2 ring-neutral-900 ring-offset-2"
                  : "hover:scale-110"
              }`}
            >
              <span className="sr-only">{color.label}</span>
            </button>
          ))}
          {!newColor ? (
            <span className="text-xs text-neutral-400">auto</span>
          ) : null}
        </div>
      </form>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {notice ? (
        <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {notice}
        </p>
      ) : null}

      <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
        <h2 className="font-semibold text-neutral-900">
          Sports ({visible.length})
        </h2>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name…"
          className="mt-4 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10"
        />

        {loading ? (
          <p className="mt-6 text-sm text-neutral-500">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="mt-6 text-sm text-neutral-500">
            {sports.length === 0 ? "No sports yet." : "No matches."}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {visible.map((sport) => (
              <li key={sport.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  {editingId === sport.id ? (
                    <input
                      type="text"
                      value={editName}
                      autoFocus
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename(sport);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      onBlur={() => saveRename(sport)}
                      className="min-w-0 flex-1 rounded-md border border-neutral-900 px-2 py-1 text-neutral-900 outline-none"
                    />
                  ) : (
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`h-3 w-3 shrink-0 rounded-full ${dotClass(
                          sport.color
                        )}`}
                      />
                      <span
                        className={`truncate rounded px-2 py-0.5 text-sm font-medium ${pillClass(
                          sport.color
                        )} ${sport.active ? "" : "opacity-50 line-through"}`}
                      >
                        {sport.name}
                      </span>
                    </div>
                  )}

                  <div className="hidden shrink-0 items-center gap-3 text-sm sm:flex">
                    <button
                      type="button"
                      disabled={busyId === sport.id}
                      onClick={() => togglePalette(sport)}
                      className={linkClass}
                    >
                      Color
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sport.id}
                      onClick={() => startRename(sport)}
                      className={linkClass}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sport.id}
                      onClick={() => toggleActive(sport)}
                      className={`underline underline-offset-2 transition disabled:opacity-40 ${
                        sport.active
                          ? "text-amber-700 hover:text-amber-900"
                          : "text-blue-600 hover:text-blue-800"
                      }`}
                    >
                      {sport.active ? "Deactivate" : "Reactivate"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === sport.id}
                      onClick={() => handleDelete(sport)}
                      className="text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>

                  <div
                    ref={menuId === sport.id ? menuRef : null}
                    className="relative shrink-0 sm:hidden"
                  >
                    <button
                      type="button"
                      aria-label={`Actions for ${sport.name}`}
                      disabled={busyId === sport.id}
                      onClick={() =>
                        setMenuId(menuId === sport.id ? null : sport.id)
                      }
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-40"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        className="h-5 w-5 fill-current"
                      >
                        <path d="M12 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4m0-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4m0-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
                      </svg>
                    </button>

                    {menuId === sport.id ? (
                      <div className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => togglePalette(sport)}
                          className={`${menuItemClass} text-neutral-700`}
                        >
                          Color
                        </button>
                        <button
                          type="button"
                          onClick={() => startRename(sport)}
                          className={`${menuItemClass} text-neutral-700`}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(sport)}
                          className={`${menuItemClass} ${
                            sport.active ? "text-amber-700" : "text-blue-600"
                          }`}
                        >
                          {sport.active ? "Deactivate" : "Reactivate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sport)}
                          className={`${menuItemClass} text-red-600`}
                        >
                          Delete
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>

                {paletteId === sport.id ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                    {SPORT_COLORS.map((color) => (
                      <button
                        key={color.token}
                        type="button"
                        title={color.label}
                        disabled={busyId === sport.id}
                        onClick={() => changeColor(sport, color.token)}
                        className={`h-8 w-8 rounded-full ${color.swatch} transition disabled:opacity-40 ${
                          sport.color === color.token
                            ? "ring-2 ring-neutral-900 ring-offset-2"
                            : "hover:scale-110"
                        }`}
                      >
                        <span className="sr-only">{color.label}</span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
