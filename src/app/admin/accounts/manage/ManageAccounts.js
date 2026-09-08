"use client";

import { useState, useEffect, useCallback } from "react";

const ROLE_FILTERS = [
  { value: "", label: "All" },
  { value: "student", label: "Students" },
  { value: "coach", label: "Coaches" },
  { value: "admin", label: "Admins" },
];

const ROLE_BADGE = {
  admin: "bg-purple-100 text-purple-800",
  coach: "bg-blue-100 text-blue-800",
  student: "bg-emerald-100 text-emerald-800",
};

export default function ManageAccounts() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState(null);
  const [mode, setMode] = useState(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page) });
      if (role) params.set("role", role);
      if (search.trim()) params.set("search", search.trim());

      const response = await fetch(`/api/admin/users?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load accounts");

      setUsers(data.users);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, role, search]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [role, search]);

  function flash(message) {
    setNotice(message);
    setTimeout(() => setNotice(""), 2500);
  }

  function closePanel() {
    setOpenId(null);
    setMode(null);
    setDraft("");
  }

  function openPanel(user, nextMode) {
    setError("");
    setOpenId(user.id);
    setMode(nextMode);
    setDraft(nextMode === "phone" ? user.phone || "" : "");
  }

  async function save(user) {
    setBusy(true);
    setError("");

    const body =
      mode === "password" ? { password: draft } : { phone: draft || null };

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save");

      closePanel();
      await load();
      flash(mode === "password" ? "Password changed" : "Phone updated");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(user) {
    const confirmed = window.confirm(
      `Delete ${user.name} (${user.username})? This cannot be undone.`
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete");

      closePanel();
      await load();
      flash("Account deleted");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center gap-2">
        {ROLE_FILTERS.map((filter) => (
          <button
            key={filter.value}
            type="button"
            onClick={() => setRole(filter.value)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              role === filter.value
                ? "bg-neutral-900 text-white"
                : "bg-white text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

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

      <div className="mt-4 rounded-xl border border-neutral-200 bg-white p-6">
        <h2 className="font-semibold text-neutral-900">Accounts ({total})</h2>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or username…"
          className={`mt-4 ${inputClass}`}
        />

        {loading ? (
          <p className="mt-6 text-sm text-neutral-500">Loading…</p>
        ) : users.length === 0 ? (
          <p className="mt-6 text-sm text-neutral-500">No accounts found.</p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {users.map((user) => (
              <li key={user.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-neutral-900">
                        {user.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-medium ${
                          ROLE_BADGE[user.role]
                        }`}
                      >
                        {user.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-neutral-500">
                      {user.username}
                      {user.sport ? ` · ${user.sport.name}` : ""}
                      {user.phone ? ` · ${user.phone}` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 text-sm">
                    <button
                      type="button"
                      onClick={() => openPanel(user, "password")}
                      className="text-neutral-600 underline underline-offset-2 transition hover:text-neutral-900"
                    >
                      Password
                    </button>
                    <button
                      type="button"
                      onClick={() => openPanel(user, "phone")}
                      className="text-neutral-600 underline underline-offset-2 transition hover:text-neutral-900"
                    >
                      Phone
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDelete(user)}
                      className="text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {openId === user.id ? (
                  <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
                    <label className="block text-sm font-medium text-neutral-700">
                      {mode === "password"
                        ? "New password"
                        : "Phone number"}
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      <input
                        type={mode === "password" ? "text" : "tel"}
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") save(user);
                          if (e.key === "Escape") closePanel();
                        }}
                        placeholder={
                          mode === "password" ? "" : "219-555-0100"
                        }
                        className={`flex-1 ${inputClass}`}
                      />
                      <button
                        type="button"
                        disabled={busy || (mode === "password" && !draft)}
                        onClick={() => save(user)}
                        className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={closePanel}
                        className="rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 transition hover:text-neutral-900"
                      >
                        Cancel
                      </button>
                    </div>
                    {mode === "password" ? (
                      <p className="mt-2 text-xs text-neutral-500">
                        At least 6 characters. Shown in plain text so they can
                        type it themselves.
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-neutral-500">
                        Leave blank to remove the phone number.
                      </p>
                    )}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {totalPages > 1 ? (
          <div className="mt-6 flex items-center justify-center gap-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
            >
              Prev
            </button>
            <span className="text-sm text-neutral-500">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
