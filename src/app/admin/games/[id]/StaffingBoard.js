"use client";

import { useState, useEffect, useCallback } from "react";
import { pillClass } from "@/lib/sport-colors";
import PositionEditor from "./PositionEditor";
import StaffEditor from "./StaffEditor";
import Link from "next/link";

export default function StaffingBoard(props) {
  const gameId = props.gameId;

  const [data, setData] = useState(null);
  const [members, setMembers] = useState([]);
  const [staffCatalog, setStaffCatalog] = useState([]);
  const [staffSummary, setStaffSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [warnings, setWarnings] = useState([]);
  const [savedId, setSavedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [completeNote, setCompleteNote] = useState("");

  const load = useCallback(
    async function () {
      try {
        const [staffingRes, membersRes] = await Promise.all([
          fetch("/api/admin/games/" + gameId + "/staffing"),
          fetch("/api/admin/games/" + gameId + "/staff"),
        ]);

        const staffing = await staffingRes.json();
        if (!staffingRes.ok) {
          throw new Error(staffing.error || "Could not load this game");
        }

        const memberData = await membersRes.json();

        setData(staffing);
        setMembers(membersRes.ok ? memberData.members : []);
        setStaffCatalog(membersRes.ok ? memberData.catalog : []);
        setStaffSummary(membersRes.ok ? memberData.summary : []);
        setError("");
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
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

  function flashSaved(key) {
    setSavedId(key);
    setTimeout(function () {
      setSavedId(null);
    }, 1800);
  }

  async function assign(slot, studentId) {
    setBusyId("pos-" + slot.id);
    setError("");
    setWarnings([]);

    try {
      const response = await fetch(
        "/api/admin/games/" + gameId + "/staffing",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gamePositionId: slot.id,
            studentId: studentId || null,
          }),
        }
      );

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not assign");

      if (result.warnings && result.warnings.length > 0) {
        setWarnings(result.warnings);
      }

      await load();
      flashSaved("pos-" + slot.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function assignStaff(slot, memberId) {
    setBusyId("staff-" + slot.id);
    setError("");

    try {
      const response = await fetch("/api/admin/games/" + gameId + "/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameStaffId: slot.id,
          memberId: memberId || null,
        }),
      });

      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not assign");

      await load();
      flashSaved("staff-" + slot.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function markComplete() {
    const sure = window.confirm(
      "Mark staffing complete? Everyone who signed up but was not selected will be told."
    );
    if (!sure) return;

    setCompleting(true);
    setError("");

    try {
      const response = await fetch(
        "/api/admin/games/" + gameId + "/complete",
        { method: "POST" }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not complete");

      setCompleteNote(
        result.notified > 0
          ? result.notified +
              " student" +
              (result.notified === 1 ? "" : "s") +
              " told they were not selected"
          : "Staffing marked complete"
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCompleting(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading…</p>;
  }

  if (!data) {
    return (
      <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {error || "Could not load this game."}
      </p>
    );
  }

  const game = data.game;
  const filled = data.positions.filter(function (slot) {
    return slot.assignedStudentId;
  }).length;

  const selectClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 outline-none transition focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 disabled:opacity-50";

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={"rounded px-2 py-0.5 text-xs font-medium " + pillClass(game.color)}
        >
          {game.sport}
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
      </div>

      <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
        {game.opponent}
      </h1>
      <p className="mt-1 text-neutral-500">
        {game.date} · {game.time}
        {game.venue ? " · " + game.venue : ""}
      </p>

      <Link
        href={"/admin/games/" + gameId + "/edit"}
        className="mt-3 inline-block rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
      >
        Edit game details
      </Link>

      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <span
          className={
            "rounded-full px-3 py-1 font-medium " +
            (filled === data.positions.length
              ? "bg-green-100 text-green-800"
              : "bg-amber-100 text-amber-800")
          }
        >
          {filled} of {data.positions.length} positions filled
        </span>
        <span className="rounded-full bg-neutral-200 px-3 py-1 font-medium text-neutral-700">
          {data.respondedCount} student
          {data.respondedCount === 1 ? "" : "s"} available
        </span>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {warnings.length > 0 ? (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
          {warnings.map(function (warning, index) {
            return (
              <p key={index} className="text-sm text-amber-900">
                {warning}
              </p>
            );
          })}
        </div>
      ) : null}

      <section className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
        <h2 className="font-semibold text-neutral-900">Student positions</h2>

        {data.positions.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">
            No positions on this game.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {data.positions.map(function (slot) {
              const key = "pos-" + slot.id;
              const label =
                slot.positionName +
                (slot.slotIndex > 0 ? " " + (slot.slotIndex + 1) : "");

              return (
                <li
                  key={slot.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="min-w-0 sm:w-48">
                    <p className="font-medium text-neutral-900">{label}</p>
                    <p className="text-sm text-neutral-500">
                      report {slot.reportTime}
                    </p>
                  </div>

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <select
                      value={slot.assignedStudentId || ""}
                      disabled={busyId === key}
                      onChange={function (e) {
                        assign(slot, e.target.value);
                      }}
                      className={selectClass}
                    >
                      <option value="">Nobody assigned</option>
                      {slot.pool.map(function (student) {
                        const suffix = student.assignedElsewhereHere
                          ? " — already on this game"
                          : student.conflict
                            ? " — overlapping game"
                            : "";
                        return (
                          <option
                            key={student.id}
                            value={student.id}
                            disabled={student.assignedElsewhereHere}
                          >
                            {student.name + suffix}
                          </option>
                        );
                      })}
                    </select>

                    <span
                      className={
                        "shrink-0 text-sm font-medium text-green-700 transition " +
                        (savedId === key ? "opacity-100" : "opacity-0")
                      }
                    >
                      Saved
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {data.respondedCount === 0 ? (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            No students have responded to this game yet.
          </p>
        ) : null}

        <PositionEditor gameId={gameId} onChanged={load} />

        {game.staffingCompleteAt ? (
          <p className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-800">
            Staffing was marked complete. Students who signed up but were not
            selected have been told.
          </p>
        ) : (
          <div className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
            <p className="text-sm text-neutral-700">
              Finished assigning this game?
            </p>
            <p className="mt-0.5 text-xs text-neutral-500">
              Everyone who signed up but was not selected will be told to look
              out for future games.
            </p>
            <button
              type="button"
              disabled={completing}
              onClick={markComplete}
              className="mt-3 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-40"
            >
              {completing ? "Sending…" : "Mark staffing complete"}
            </button>
          </div>
        )}

        {completeNote ? (
          <p className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            {completeNote}
          </p>
        ) : null}
      </section>

      <section className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
          <h2 className="font-semibold text-neutral-900">Game-day staff</h2>

          <ul className="mt-4 divide-y divide-neutral-200">
            {data.staff.map(function (slot) {
              const key = "staff-" + slot.id;
              const label =
                slot.staffRoleName +
                (slot.slotIndex > 0 ? " " + (slot.slotIndex + 1) : "");

              const eligible = members.filter(function (member) {
                return member.staffRoleId === slot.staffRoleId;
              });

              return (
                <li
                  key={slot.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4"
                >
                  <p className="min-w-0 font-medium text-neutral-900 sm:w-48">
                    {label}
                  </p>

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <select
                      value={slot.assignedMemberId || ""}
                      disabled={busyId === key}
                      onChange={function (e) {
                        assignStaff(slot, e.target.value);
                      }}
                      className={selectClass}
                    >
                      <option value="">Nobody assigned</option>
                      {eligible.map(function (member) {
                        return (
                          <option key={member.id} value={member.id}>
                            {member.name}
                          </option>
                        );
                      })}
                    </select>

                    <span
                      className={
                        "shrink-0 text-sm font-medium text-green-700 transition " +
                        (savedId === key ? "opacity-100" : "opacity-0")
                      }
                    >
                      Saved
                    </span>
                  </div>

                  {eligible.length === 0 ? (
                    <span className="shrink-0 text-sm text-amber-700">
                      nobody in this role
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <StaffEditor
            gameId={gameId}
            catalog={staffCatalog}
            summary={staffSummary}
            onChanged={load}
          />
        </section>
    </div>
  );
}
