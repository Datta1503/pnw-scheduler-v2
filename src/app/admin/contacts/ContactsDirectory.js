"use client";

import { useState, useEffect, useCallback } from "react";

export default function ContactsDirectory() {
  const [groups, setGroups] = useState([]);
  const [canEdit, setCanEdit] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", label: "", note: "" });

  const load = useCallback(async function () {
    try {
      const response = await fetch("/api/contacts");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load contacts");
      setGroups(data.groups);
      setCanEdit(data.canEdit);
      setError("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(
    function () {
      load();
    },
    [load]
  );

  function flash(message) {
    setNotice(message);
    setTimeout(function () {
      setNotice("");
    }, 2500);
  }

  function update(field, value) {
    setForm(function (current) {
      const next = { ...current };
      next[field] = value;
      return next;
    });
  }

  async function handleAdd(event) {
    event.preventDefault();
    if (!form.name.trim()) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add");

      setForm({ name: "", phone: "", label: "", note: "" });
      setAdding(false);
      await load();
      flash(data.contact.name + " added");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(person) {
    if (!window.confirm("Remove " + person.name + " from the directory?")) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/api/contacts/" + person.id, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove");

      await load();
      flash("Removed");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const term = search.trim().toLowerCase();

  const visible = term
    ? groups
        .map(function (group) {
          return {
            ...group,
            people: group.people.filter(function (person) {
              return (
                person.name.toLowerCase().includes(term) ||
                (person.phone || "").toLowerCase().includes(term) ||
                (person.detail || "").toLowerCase().includes(term) ||
                group.title.toLowerCase().includes(term)
              );
            }),
          };
        })
        .filter(function (group) {
          return group.people.length > 0;
        })
    : groups;

  const total = groups.reduce(function (sum, group) {
    return sum + group.people.length;
  }, 0);

  const inputClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading…</p>;
  }

  return (
    <div className="max-w-2xl">
      <input
        type="search"
        value={search}
        onChange={function (e) {
          setSearch(e.target.value);
        }}
        placeholder="Search by name, number, or group…"
        className={inputClass}
      />

      {canEdit ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={function () {
              setAdding(!adding);
              setError("");
            }}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
          >
            {adding ? "Cancel" : "Add a contact"}
          </button>
        </div>
      ) : null}

      {adding ? (
        <form
          onSubmit={handleAdd}
          className="mt-3 rounded-xl border border-neutral-200 bg-white p-4"
        >
          <p className="text-sm text-neutral-500">
            For people with no account and no staff role, like facilities or an
            opponent&apos;s office.
          </p>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              autoFocus
              value={form.name}
              onChange={function (e) {
                update("name", e.target.value);
              }}
              placeholder="Full name"
              className={inputClass}
            />
            <input
              type="tel"
              value={form.phone}
              onChange={function (e) {
                update("phone", e.target.value);
              }}
              placeholder="219-555-0100"
              className={inputClass}
            />
            <input
              type="text"
              value={form.label}
              onChange={function (e) {
                update("label", e.target.value);
              }}
              placeholder="Role, e.g. Facilities"
              className={inputClass}
            />
            <input
              type="text"
              value={form.note}
              onChange={function (e) {
                update("note", e.target.value);
              }}
              placeholder="Note, e.g. gym keys"
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={!form.name.trim() || busy}
            className="mt-3 rounded-lg bg-neutral-900 px-5 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
          >
            Add contact
          </button>
        </form>
      ) : null}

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

      {total === 0 ? (
        <p className="mt-4 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
          Nobody has a phone number on file yet.
        </p>
      ) : visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-neutral-200 bg-white p-6 text-sm text-neutral-500">
          No matches.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {visible.map(function (group) {
            return (
              <section
                key={group.title}
                className="overflow-hidden rounded-xl border border-neutral-200 bg-white"
              >
                <h2 className="border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-neutral-600">
                  {group.title}
                </h2>

                <ul className="divide-y divide-neutral-200">
                  {group.people.map(function (person) {
                    return (
                      <li
                        key={person.key}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-neutral-900">
                            {person.name}
                          </p>
                          {person.detail ? (
                            <p className="text-sm text-neutral-500">
                              {person.detail}
                            </p>
                          ) : null}
                          {person.note ? (
                            <p className="text-sm text-neutral-400">
                              {person.note}
                            </p>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          {person.phone ? (
                            <a href={"tel:" + person.phone} className="text-sm font-medium text-blue-700 underline underline-offset-2">
                              {person.phone}
                            </a>
                          ) : (
                            <span className="text-sm text-neutral-400">
                              no phone
                            </span>
                          )}

                          {canEdit && person.source === "contact" ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={function () {
                                handleDelete(person);
                              }}
                              className="text-sm text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                            >
                              Remove
                            </button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
