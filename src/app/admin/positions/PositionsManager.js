"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { describeOffset } from "@/lib/report-time";

const EXAMPLE_START = new Date("2026-11-14T20:00:00.000Z");

function previewReport(offsetMinutes) {
  const value = Number(offsetMinutes);
  if (!Number.isFinite(value) || value < 0) return null;
  const report = new Date(EXAMPLE_START.getTime() - value * 60 * 1000);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/Chicago",
  }).format(report);
}

export default function PositionsManager() {
  const [positions, setPositions] = useState([]);
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [newOffset, setNewOffset] = useState("60");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editOffset, setEditOffset] = useState("");
  const [menuId, setMenuId] = useState(null);
  const menuRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/positions");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load positions");
      setPositions(data.positions);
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
      "/api/admin/positions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          reportOffsetMinutes: Number(newOffset),
        }),
      },
      "Position added"
    );
    if (ok) {
      setNewName("");
      setNewOffset("60");
    }
  }

  function startEdit(position) {
    setMenuId(null);
    setEditingId(position.id);
    setEditName(position.name);
    setEditOffset(String(position.reportOffsetMinutes));
  }

  async function saveEdit(position) {
    setBusyId(position.id);
    const ok = await send(
      `/api/admin/positions/${position.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          reportOffsetMinutes: Number(editOffset),
        }),
      },
      "Saved"
    );
    setBusyId(null);
    if (ok) setEditingId(null);
  }

  async function toggleActive(position) {
    setMenuId(null);
    setBusyId(position.id);
    await send(
      `/api/admin/positions/${position.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !position.active }),
      },
      position.active ? "Deactivated" : "Reactivated"
    );
    setBusyId(null);
  }

  async function handleDelete(position) {
    setMenuId(null);
    const confirmed = window.confirm(
      `Delete ${position.name}? This cannot be undone.`
    );
    if (!confirmed) return;
    setBusyId(position.id);
    await send(
      `/api/admin/positions/${position.id}`,
      { method: "DELETE" },
      "Deleted"
    );
    setBusyId(null);
  }

  const term = search.trim().toLowerCase();
  const visible = term
    ? positions.filter((p) => p.name.toLowerCase().includes(term))
    : positions;

  const inputClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";
  const linkClass =
    "text-neutral-500 underline underline-offset-2 transition hover:text-neutral-900 disabled:opacity-40";
  const menuItemClass =
    "block w-full px-3 py-2.5 text-left text-sm transition hover:bg-neutral-100";

  return (
    <div className="max-w-2xl">
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5"
      >
        <label className="block text-sm font-medium text-neutral-700">
          Position name
        </label>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Ticket Taker"
          className={`mt-1.5 ${inputClass}`}
        />

        <label className="mt-4 block text-sm font-medium text-neutral-700">
          Report offset (minutes before game)
        </label>
        <input
          type="number"
          min="0"
          max="480"
          step="5"
          value={newOffset}
          onChange={(e) => setNewOffset(e.target.value)}
          className={`mt-1.5 ${inputClass}`}
        />
        {previewReport(newOffset) ? (
          <p className="mt-1.5 text-xs text-neutral-500">
            A 2:00 PM game would have them report at{" "}
            <span className="font-medium text-neutral-700">
              {previewReport(newOffset)}
            </span>
            .
          </p>
        ) : null}

        <button
          type="submit"
          disabled={!newName.trim()}
          className="mt-4 w-full rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
        >
          Add position
        </button>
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
          Positions ({visible.length})
        </h2>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name…"
          className={`mt-4 ${inputClass}`}
        />

        {loading ? (
          <p className="mt-6 text-sm text-neutral-500">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="mt-6 text-sm text-neutral-500">
            {positions.length === 0 ? "No positions yet." : "No matches."}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {visible.map((position) => (
              <li key={position.id} className="py-3">
                {editingId === position.id ? (
                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                    <input
                      type="text"
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className={inputClass}
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="480"
                        step="5"
                        value={editOffset}
                        onChange={(e) => setEditOffset(e.target.value)}
                        className={inputClass}
                      />
                      <span className="shrink-0 text-sm text-neutral-500">
                        min
                      </span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={busyId === position.id}
                        onClick={() => saveEdit(position)}
                        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition hover:text-neutral-900"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`truncate font-medium ${
                          position.active
                            ? "text-neutral-900"
                            : "text-neutral-400 line-through"
                        }`}
                      >
                        {position.name}
                      </p>
                      <p className="mt-0.5 text-sm text-neutral-500">
                        {describeOffset(position.reportOffsetMinutes)}
                      </p>
                    </div>

                    <div className="hidden shrink-0 items-center gap-3 text-sm sm:flex">
                      <button
                        type="button"
                        disabled={busyId === position.id}
                        onClick={() => startEdit(position)}
                        className={linkClass}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyId === position.id}
                        onClick={() => toggleActive(position)}
                        className={`underline underline-offset-2 transition disabled:opacity-40 ${
                          position.active
                            ? "text-amber-700 hover:text-amber-900"
                            : "text-blue-600 hover:text-blue-800"
                        }`}
                      >
                        {position.active ? "Deactivate" : "Reactivate"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === position.id}
                        onClick={() => handleDelete(position)}
                        className="text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>

                    <div
                      ref={menuId === position.id ? menuRef : null}
                      className="relative shrink-0 sm:hidden"
                    >
                      <button
                        type="button"
                        aria-label={`Actions for ${position.name}`}
                        onClick={() =>
                          setMenuId(menuId === position.id ? null : position.id)
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                          className="h-5 w-5 fill-current"
                        >
                          <path d="M12 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4m0-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4m0-6a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z" />
                        </svg>
                      </button>

                      {menuId === position.id ? (
                        <div className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                          <button
                            type="button"
                            onClick={() => startEdit(position)}
                            className={`${menuItemClass} text-neutral-700`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActive(position)}
                            className={`${menuItemClass} ${
                              position.active
                                ? "text-amber-700"
                                : "text-blue-600"
                            }`}
                          >
                            {position.active ? "Deactivate" : "Reactivate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(position)}
                            className={`${menuItemClass} text-red-600`}
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
