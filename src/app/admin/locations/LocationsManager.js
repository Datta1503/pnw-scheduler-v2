"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export default function LocationsManager() {
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [menuId, setMenuId] = useState(null);
  const menuRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/locations");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load locations");
      setLocations(data.locations);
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
      "/api/admin/locations",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName }),
      },
      "Location added"
    );
    if (ok) setNewName("");
  }

  function startRename(location) {
    setMenuId(null);
    setEditingId(location.id);
    setEditName(location.name);
  }

  async function saveRename(location) {
    if (!editName.trim() || editName.trim() === location.name) {
      setEditingId(null);
      return;
    }
    setBusyId(location.id);
    const ok = await send(
      `/api/admin/locations/${location.id}`,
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

  async function toggleActive(location) {
    setMenuId(null);
    setBusyId(location.id);
    await send(
      `/api/admin/locations/${location.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !location.active }),
      },
      location.active ? "Deactivated" : "Reactivated"
    );
    setBusyId(null);
  }

  async function handleDelete(location) {
    setMenuId(null);
    const confirmed = window.confirm(
      `Delete ${location.name}? This cannot be undone.`
    );
    if (!confirmed) return;
    setBusyId(location.id);
    await send(
      `/api/admin/locations/${location.id}`,
      { method: "DELETE" },
      "Deleted"
    );
    setBusyId(null);
  }

  const term = search.trim().toLowerCase();
  const visible = term
    ? locations.filter((l) => l.name.toLowerCase().includes(term))
    : locations;

  const inputClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";
  const linkClass =
    "text-neutral-500 underline underline-offset-2 transition hover:text-neutral-900 disabled:opacity-40";
  const menuItemClass =
    "block w-full px-3 py-2.5 text-left text-sm transition hover:bg-neutral-100";

  return (
    <div className="max-w-2xl">
      <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Fitness & Recreation Center"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={!newName.trim()}
          className="shrink-0 rounded-lg bg-neutral-900 px-5 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
        >
          Add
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
          Locations ({visible.length})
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
            {locations.length === 0 ? "No locations yet." : "No matches."}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {visible.map((location) => (
              <li key={location.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  {editingId === location.id ? (
                    <input
                      type="text"
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveRename(location);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      onBlur={() => saveRename(location)}
                      className="min-w-0 flex-1 rounded-md border border-neutral-900 px-2 py-1 text-neutral-900 outline-none"
                    />
                  ) : (
                    <span
                      className={`truncate ${
                        location.active
                          ? "text-neutral-900"
                          : "text-neutral-400 line-through"
                      }`}
                    >
                      {location.name}
                    </span>
                  )}

                  <div className="hidden shrink-0 items-center gap-3 text-sm sm:flex">
                    <button
                      type="button"
                      disabled={busyId === location.id}
                      onClick={() => startRename(location)}
                      className={linkClass}
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      disabled={busyId === location.id}
                      onClick={() => toggleActive(location)}
                      className={`underline underline-offset-2 transition disabled:opacity-40 ${
                        location.active
                          ? "text-amber-700 hover:text-amber-900"
                          : "text-blue-600 hover:text-blue-800"
                      }`}
                    >
                      {location.active ? "Deactivate" : "Reactivate"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === location.id}
                      onClick={() => handleDelete(location)}
                      className="text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>

                  <div
                    ref={menuId === location.id ? menuRef : null}
                    className="relative shrink-0 sm:hidden"
                  >
                    <button
                      type="button"
                      aria-label={`Actions for ${location.name}`}
                      onClick={() =>
                        setMenuId(menuId === location.id ? null : location.id)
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

                    {menuId === location.id ? (
                      <div className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => startRename(location)}
                          className={`${menuItemClass} text-neutral-700`}
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(location)}
                          className={`${menuItemClass} ${
                            location.active ? "text-amber-700" : "text-blue-600"
                          }`}
                        >
                          {location.active ? "Deactivate" : "Reactivate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(location)}
                          className={`${menuItemClass} text-red-600`}
                        >
                          Delete
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
