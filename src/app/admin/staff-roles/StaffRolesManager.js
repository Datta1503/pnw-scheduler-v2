"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";

export default function StaffRolesManager() {
  const [roles, setRoles] = useState([]);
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
      const response = await fetch("/api/admin/staff-roles");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load roles");
      setRoles(data.staffRoles);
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
      "/api/admin/staff-roles",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName }),
      },
      "Staff role added"
    );
    if (ok) setNewName("");
  }

  function startRename(role) {
    setMenuId(null);
    setEditingId(role.id);
    setEditName(role.name);
  }

  async function saveRename(role) {
    if (!editName.trim() || editName.trim() === role.name) {
      setEditingId(null);
      return;
    }
    setBusyId(role.id);
    const ok = await send(
      `/api/admin/staff-roles/${role.id}`,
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

  async function toggleActive(role) {
    setMenuId(null);
    setBusyId(role.id);
    await send(
      `/api/admin/staff-roles/${role.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !role.active }),
      },
      role.active ? "Deactivated" : "Reactivated"
    );
    setBusyId(null);
  }

  async function handleDelete(role) {
    setMenuId(null);
    const confirmed = window.confirm(
      `Delete ${role.name}? This cannot be undone.`
    );
    if (!confirmed) return;
    setBusyId(role.id);
    await send(
      `/api/admin/staff-roles/${role.id}`,
      { method: "DELETE" },
      "Deleted"
    );
    setBusyId(null);
  }

  const term = search.trim().toLowerCase();
  const visible = term
    ? roles.filter((r) => r.name.toLowerCase().includes(term))
    : roles;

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
          placeholder="Athletic Trainer"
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
          Staff roles ({visible.length})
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
            {roles.length === 0 ? "No staff roles yet." : "No matches."}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {visible.map((role) => {
              const count = role._count?.members ?? 0;
              return (
                <li key={role.id} className="py-3">
                  <div className="flex items-center justify-between gap-3">
                    {editingId === role.id ? (
                      <input
                        type="text"
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveRename(role);
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        onBlur={() => saveRename(role)}
                        className="min-w-0 flex-1 rounded-md border border-neutral-900 px-2 py-1 text-neutral-900 outline-none"
                      />
                    ) : (
                      <div className="min-w-0">
                        <p
                          className={`truncate font-medium ${
                            role.active
                              ? "text-neutral-900"
                              : "text-neutral-400 line-through"
                          }`}
                        >
                          {role.name}
                        </p>
                        <p className="mt-0.5 text-sm text-neutral-500">
                          {count === 0
                            ? "nobody added yet"
                            : `${count} ${count === 1 ? "person" : "people"}`}
                        </p>
                      </div>
                    )}

                    <div className="hidden shrink-0 items-center gap-3 text-sm sm:flex">
                      <button
                        type="button"
                        disabled={busyId === role.id}
                        onClick={() => startRename(role)}
                        className={linkClass}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        disabled={busyId === role.id}
                        onClick={() => toggleActive(role)}
                        className={`underline underline-offset-2 transition disabled:opacity-40 ${
                          role.active
                            ? "text-amber-700 hover:text-amber-900"
                            : "text-blue-600 hover:text-blue-800"
                        }`}
                      >
                        {role.active ? "Deactivate" : "Reactivate"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === role.id}
                        onClick={() => handleDelete(role)}
                        className="text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>

                    <div
                      ref={menuId === role.id ? menuRef : null}
                      className="relative shrink-0 sm:hidden"
                    >
                      <button
                        type="button"
                        aria-label={`Actions for ${role.name}`}
                        onClick={() =>
                          setMenuId(menuId === role.id ? null : role.id)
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

                      {menuId === role.id ? (
                        <div className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
                          <button
                            type="button"
                            onClick={() => startRename(role)}
                            className={`${menuItemClass} text-neutral-700`}
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleActive(role)}
                            className={`${menuItemClass} ${
                              role.active ? "text-amber-700" : "text-blue-600"
                            }`}
                          >
                            {role.active ? "Deactivate" : "Reactivate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(role)}
                            className={`${menuItemClass} text-red-600`}
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="mt-4 text-sm text-neutral-500">
        Add the actual people under{" "}
        <Link
          href="/admin/staff"
          className="underline underline-offset-2 hover:text-neutral-900"
        >
          Staff
        </Link>
        .
      </p>
    </div>
  );
}
