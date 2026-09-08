"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

const HEADINGS = {
  admin: "Athletics Admin",
  coach: "Coach",
  student: "Student Worker",
};

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const role = params.get("role");
  const heading = HEADINGS[role] ?? "Sign in";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Sign in failed");
        setBusy(false);
        return;
      }

      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-neutral-950 via-neutral-900 to-black px-6 py-16">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 text-sm text-neutral-500 transition hover:text-neutral-300"
        >
          <span aria-hidden="true">&larr;</span> Back
        </Link>

        <div className="mb-6 flex items-center gap-3">
          <span className="rounded-md bg-amber-400 px-2.5 py-1 text-sm font-black tracking-tight text-black">
            PNW
          </span>
          <span className="text-sm font-medium uppercase tracking-widest text-amber-400/80">
            Athletics
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-white">
          {heading}
        </h1>
        <p className="mt-2 text-sm text-neutral-400">
          Sign in with the account issued by the athletics office.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-sm font-medium text-neutral-300"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-white placeholder-neutral-600 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-neutral-300"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2.5 text-white placeholder-neutral-600 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-300"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-amber-400 px-4 py-2.5 font-semibold text-black transition hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:ring-offset-2 focus-visible:ring-offset-neutral-950 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-8 text-xs text-neutral-600">
          Trouble signing in? Contact the athletics office.
        </p>
      </div>
    </main>
  );
}
