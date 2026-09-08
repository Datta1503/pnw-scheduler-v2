"use client";

import { useState } from "react";
import Link from "next/link";
import { pillClass } from "@/lib/sport-colors";

export default function UploadSchedule() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [skipExisting, setSkipExisting] = useState(true);

  async function handleUpload(event) {
    event.preventDefault();
    if (!file) return;

    setError("");
    setPreview(null);
    setResult(null);
    setBusy(true);

    try {
      const body = new FormData();
      body.append("file", file);

      const response = await fetch("/api/admin/upload", {
        method: "POST",
        body: body,
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not read the file");

      setPreview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/admin/upload", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          games: preview.valid,
          skipExisting: skipExisting,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not import");

      setResult(data);
      setPreview(null);
      setFile(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError("");
  }

  return (
    <div className="max-w-3xl">
      {result ? (
        <div className="rounded-xl border border-green-200 bg-green-50 p-5">
          <p className="text-lg font-semibold text-green-900">
            Imported {result.created} game
            {result.created === 1 ? "" : "s"}
          </p>
          {result.skipped > 0 ? (
            <p className="mt-1 text-sm text-green-800">
              Skipped {result.skipped} that were already in the system.
            </p>
          ) : null}
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            These games have no positions yet. Students cannot sign up until you
            add positions to each one.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm">
            <Link
              href="/admin/games"
              className="rounded-lg bg-neutral-900 px-4 py-2 font-semibold text-white transition hover:bg-neutral-700"
            >
              Add positions to these games
            </Link>
            <button
              type="button"
              onClick={startOver}
              className="rounded-lg border border-neutral-300 px-4 py-2 font-medium text-neutral-700 transition hover:bg-neutral-100"
            >
              Upload another file
            </button>
          </div>
        </div>
      ) : null}

      {!preview && !result ? (
        <div>
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="text-sm font-medium text-neutral-700">
              Your file needs these columns
            </p>
            <p className="mt-1.5 font-mono text-xs text-neutral-600">
              Date · Time · Opponent · Location · Home/Away · Sport
            </p>
            <p className="mt-3 text-sm text-neutral-500">
              Home games must use a location from your catalog. Away games can
              use any venue name. Sport names must match your catalog exactly.
            </p>
            <a
              href="/api/admin/upload/template"
              className="mt-4 inline-block rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
            >
              Download template
            </a>
          </div>

          <form
            onSubmit={handleUpload}
            className="mt-4 rounded-xl border border-neutral-200 bg-white p-5"
          >
            <label
              htmlFor="file"
              className="block text-sm font-medium text-neutral-700"
            >
              Spreadsheet
            </label>
            <input
              id="file"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={function (e) {
                setFile(e.target.files[0] || null);
                setError("");
              }}
              className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-sm text-neutral-700 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-900 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white"
            />

            <button
              type="submit"
              disabled={!file || busy}
              className="mt-4 w-full rounded-lg bg-neutral-900 px-4 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
            >
              {busy ? "Reading…" : "Preview"}
            </button>
          </form>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {preview ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-neutral-200 bg-white p-5">
            <p className="font-semibold text-neutral-900">{preview.fileName}</p>
            <p className="mt-1 text-sm text-neutral-500">
              {preview.totalRows} row{preview.totalRows === 1 ? "" : "s"} read ·{" "}
              {preview.valid.length} ready · {preview.errors.length} with
              problems
            </p>
          </div>

          {preview.errors.length > 0 ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5">
              <p className="font-semibold text-red-900">
                {preview.errors.length} row
                {preview.errors.length === 1 ? "" : "s"} will be skipped
              </p>
              <ul className="mt-3 space-y-2">
                {preview.errors.map(function (item) {
                  return (
                    <li key={item.row} className="text-sm text-red-800">
                      <span className="font-medium">Row {item.row}</span>
                      {" · "}
                      {item.opponent}
                      <ul className="mt-0.5 list-disc pl-5">
                        {item.problems.map(function (problem, index) {
                          return <li key={index}>{problem}</li>;
                        })}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {preview.duplicates.length > 0 ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-5">
              <p className="font-semibold text-amber-900">
                {preview.duplicates.length} duplicate row
                {preview.duplicates.length === 1 ? "" : "s"} in the file
              </p>
              <ul className="mt-2 space-y-1">
                {preview.duplicates.map(function (item) {
                  return (
                    <li key={item.row} className="text-sm text-amber-800">
                      Row {item.row} ({item.opponent}) repeats row{" "}
                      {item.firstRow}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2 text-xs text-amber-800">
                Both will be imported. Remove one from the file first if that is
                not what you want.
              </p>
            </div>
          ) : null}

          {preview.valid.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
              <div className="border-b border-neutral-200 p-5">
                <p className="font-semibold text-neutral-900">
                  {preview.valid.length} game
                  {preview.valid.length === 1 ? "" : "s"} ready to import
                </p>
              </div>

              <ul className="max-h-96 divide-y divide-neutral-200 overflow-y-auto">
                {preview.valid.map(function (game) {
                  return (
                    <li
                      key={game.row}
                      className="flex flex-wrap items-center gap-2 px-5 py-2.5 text-sm"
                    >
                      <span
                        className={
                          "rounded px-2 py-0.5 text-xs font-medium " +
                          pillClass(game.sportColor)
                        }
                      >
                        {game.sportName}
                      </span>
                      <span
                        className={
                          "rounded px-1.5 py-0.5 text-xs font-semibold " +
                          (game.isHome
                            ? "bg-neutral-900 text-white"
                            : "bg-neutral-200 text-neutral-700")
                        }
                      >
                        {game.isHome ? "HOME" : "AWAY"}
                      </span>
                      <span className="font-medium text-neutral-900">
                        {game.opponent}
                      </span>
                      <span className="text-neutral-500">
                        {game.date} · {game.time}
                        {game.venueLabel ? " · " + game.venueLabel : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="border-t border-neutral-200 p-5">
                <label className="flex items-start gap-2 text-sm text-neutral-700">
                  <input
                    type="checkbox"
                    checked={skipExisting}
                    onChange={function (e) {
                      setSkipExisting(e.target.checked);
                    }}
                    className="mt-0.5"
                  />
                  Skip games already in the system
                </label>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleConfirm}
                    className="rounded-lg bg-neutral-900 px-5 py-2.5 font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
                  >
                    {busy
                      ? "Importing…"
                      : "Import " + preview.valid.length + " games"}
                  </button>
                  <button
                    type="button"
                    onClick={startOver}
                    className="rounded-lg border border-neutral-300 px-4 py-2.5 font-medium text-neutral-700 transition hover:bg-neutral-100"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-white p-5">
              <p className="text-neutral-700">
                No rows are ready to import. Fix the problems above and try
                again.
              </p>
              <button
                type="button"
                onClick={startOver}
                className="mt-4 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
              >
                Start over
              </button>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
