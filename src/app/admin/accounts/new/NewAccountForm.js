"use client";

import { useState } from "react";
import Link from "next/link";

const ROLES = [
  { value: "student", label: "Student Worker" },
  { value: "coach", label: "Coach" },
  { value: "admin", label: "Athletics Admin" },
];

const EMPTY = {
  name: "",
  username: "",
  password: "",
  phone: "",
  role: "student",
  sportId: "",
};

export default function NewAccountForm({ sports }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setCreated(null);
    setBusy(true);

    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          username: form.username,
          password: form.password,
          phone: form.phone || null,
          role: form.role,
          sportId: form.role === "coach" ? form.sportId : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not create the account");
        setBusy(false);
        return;
      }

      setCreated(data.user);
      setForm(EMPTY);
      setShowPassword(false);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-neutral-900 placeholder-neutral-400 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10";
  const labelClass = "block text-sm font-medium text-neutral-700";

  return (
    <div className="max-w-lg">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-neutral-200 bg-white p-6"
      >
        <div>
          <label htmlFor="name" className={labelClass}>
            Full name
          </label>
          <input
            id="name"
            type="text"
            required
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="Sam Rivera"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="username" className={labelClass}>
            Username
          </label>
          <input
            id="username"
            type="text"
            required
            autoCapitalize="none"
            autoCorrect="off"
            value={form.username}
            onChange={(e) => update("username", e.target.value)}
            placeholder="samr"
            className={inputClass}
          />
          <p className="mt-1.5 text-xs text-neutral-500">
            Letters, numbers, dot, dash, underscore. Not case sensitive.
          </p>
        </div>

        <div>
          <label htmlFor="password" className={labelClass}>
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-neutral-500 transition hover:text-neutral-900"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-neutral-500">
            At least 6 characters. Have them type it themselves.
          </p>
        </div>

        <div>
          <label htmlFor="phone" className={labelClass}>
            Phone <span className="font-normal text-neutral-400">(optional)</span>
          </label>
          <input
            id="phone"
            type="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="219-555-0100"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="role" className={labelClass}>
            Role
          </label>
          <select
            id="role"
            value={form.role}
            onChange={(e) => update("role", e.target.value)}
            className={inputClass}
          >
            {ROLES.map((role) => (
              <option key={role.value} value={role.value}>
                {role.label}
              </option>
            ))}
          </select>
        </div>

        {form.role === "coach" ? (
          <div>
            <label htmlFor="sportId" className={labelClass}>
              Sport
            </label>
            <select
              id="sportId"
              required
              value={form.sportId}
              onChange={(e) => update("sportId", e.target.value)}
              className={inputClass}
            >
              <option value="">Choose a sport…</option>
              {sports.map((sport) => (
                <option key={sport.id} value={sport.id}>
                  {sport.name}
                </option>
              ))}
            </select>
            {sports.length === 0 ? (
              <p className="mt-1.5 text-xs text-red-600">
                No active sports yet.{" "}
                <Link href="/admin/sports" className="underline">
                  Add one first
                </Link>
                .
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-neutral-500">
                A coach can add games for this sport only.
              </p>
            )}
          </div>
        ) : null}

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
          disabled={busy}
          className="w-full rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>

      {created ? (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-5">
          <p className="font-semibold text-green-900">
            {created.name} can sign in now
          </p>
          <p className="mt-1 text-sm text-green-800">
            Username <span className="font-mono font-semibold">{created.username}</span>
            {" · "}
            {created.role}
            {created.sport ? ` · ${created.sport.name}` : ""}
          </p>
          <div className="mt-4 flex gap-3 text-sm">
            <button
              type="button"
              onClick={() => setCreated(null)}
              className="font-medium text-green-900 underline underline-offset-2"
            >
              Add another
            </button>
            <Link
              href="/admin/accounts/manage"
              className="font-medium text-green-900 underline underline-offset-2"
            >
              Manage accounts
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
