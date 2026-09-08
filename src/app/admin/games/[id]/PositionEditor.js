"use client";

import { useState, useEffect, useCallback } from "react";

export default function PositionEditor(props) {
  const gameId = props.gameId;
  const onChanged = props.onChanged;

  const [catalog, setCatalog] = useState([]);
  const [summary, setSummary] = useState([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async function () {
      try {
        const response = await fetch(
          "/api/admin/games/" + gameId + "/positions"
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load");
        setCatalog(data.catalog);
        setSummary(data.summary);
      } catch (err) {
        setError(err.message);
      }
    },
    [gameId]
  );

  useEffect(
    function () {
      load();
    },
    [load]
  );

  async function send(url, options) {
    setError("");
    setBusy(true);
    try {
      const response = await fetch(url, options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong");
      await load();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function addOne(positionId) {
    return send("/api/admin/games/" + gameId + "/positions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ positionId: positionId, count: 1 }),
    });
  }

  function removeOne(positionId) {
    return send(
      "/api/admin/games/" + gameId + "/positions?positionId=" + positionId,
      { method: "DELETE" }
    );
  }

  function removeAll(positionId, name) {
    if (!window.confirm("Remove every " + name + " slot from this game?")) {
      return;
    }
    return send(
      "/api/admin/games/" +
        gameId +
        "/positions?positionId=" +
        positionId +
        "&all=true",
      { method: "DELETE" }
    );
  }

  const onGame = new Map(
    summary.map(function (entry) {
      return [entry.positionId, entry];
    })
  );

  const notOnGame = catalog.filter(function (position) {
    return !onGame.has(position.id);
  });

  return (
    <div className="mt-4 border-t border-neutral-200 pt-4">
      <button
        type="button"
        onClick={function () {
          setOpen(!open);
        }}
        className="text-sm font-medium text-neutral-600 underline underline-offset-2 transition hover:text-neutral-900"
      >
        {open ? "Done editing positions" : "Edit positions needed"}
      </button>

      {open ? (
        <div className="mt-3 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          {error ? (
            <p
              role="alert"
              className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </p>
          ) : null}

          {summary.length > 0 ? (
            <div>
              <p className="text-sm font-medium text-neutral-700">
                On this game
              </p>
              <ul className="mt-2 space-y-2">
                {summary.map(function (entry) {
                  return (
                    <li
                      key={entry.positionId}
                      className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="font-medium text-neutral-900">
                          {entry.name}
                        </span>
                        <span className="ml-2 text-sm text-neutral-500">
                          {entry.filled} of {entry.total} filled
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={"One fewer " + entry.name}
                          disabled={busy}
                          onClick={function () {
                            removeOne(entry.positionId);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-neutral-300 text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
                        >
                          &minus;
                        </button>
                        <span className="min-w-6 text-center tabular-nums text-neutral-900">
                          {entry.total}
                        </span>
                        <button
                          type="button"
                          aria-label={"One more " + entry.name}
                          disabled={busy}
                          onClick={function () {
                            addOne(entry.positionId);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-neutral-300 text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-40"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={function () {
                            removeAll(entry.positionId, entry.name);
                          }}
                          className="ml-2 text-sm text-red-600 underline underline-offset-2 transition hover:text-red-800 disabled:opacity-40"
                        >
                          Remove
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-amber-700">
              This game has no positions yet. Students cannot sign up until you
              add some.
            </p>
          )}

          {notOnGame.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm font-medium text-neutral-700">Add</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {notOnGame.map(function (position) {
                  return (
                    <button
                      key={position.id}
                      type="button"
                      disabled={busy}
                      onClick={function () {
                        addOne(position.id);
                      }}
                      className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:border-neutral-900 disabled:opacity-40"
                    >
                      + {position.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
