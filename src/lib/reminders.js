import { prisma } from "@/lib/db";
import { venueLabel } from "@/lib/games";
import { computeReportTime, formatTime, formatDate } from "@/lib/report-time";

export const DAY_AHEAD_MINUTES = 24 * 60;
export const HOUR_AHEAD_MINUTES = 120;
export const WINDOW_MINUTES = 20;

export function windowFor(now, minutesAhead, windowMinutes) {
  const width = windowMinutes === undefined ? WINDOW_MINUTES : windowMinutes;
  const target = new Date(now.getTime() + minutesAhead * 60 * 1000);

  return {
    from: target,
    to: new Date(target.getTime() + width * 60 * 1000),
  };
}

export function buildDayMessage(slot) {
  const game = slot.game;
  const report = computeReportTime(
    game.startsAt,
    slot.position.reportOffsetMinutes
  );
  const venue = venueLabel(game);

  return {
    title: "You are working tomorrow",
    body:
      slot.position.name +
      " at the " +
      (game.sport ? game.sport.name : "") +
      " game vs " +
      game.opponent +
      ", " +
      formatDate(game.startsAt) +
      ". Report at " +
      formatTime(report) +
      (venue ? " to " + venue : "") +
      ".",
    url: "/student/assigned",
  };
}

export function buildHourMessage(slot) {
  const game = slot.game;
  const report = computeReportTime(
    game.startsAt,
    slot.position.reportOffsetMinutes
  );
  const venue = venueLabel(game);

  return {
    title: "Report at " + formatTime(report),
    body:
      slot.position.name +
      " vs " +
      game.opponent +
      (venue ? " at " + venue : "") +
      ". Game starts " +
      formatTime(game.startsAt) +
      ".",
    url: "/student/assigned",
  };
}

export async function findDueSlots(now, kind) {
  const minutesAhead =
    kind === "day" ? DAY_AHEAD_MINUTES : HOUR_AHEAD_MINUTES;

  const range = windowFor(now, minutesAhead);

  const slots = await prisma.gamePosition.findMany({
    where: {
      assignedStudentId: { not: null },
      game: { startsAt: { gte: range.from, lt: range.to } },
    },
    include: {
      position: true,
      game: { include: { sport: true, location: true } },
      assignedStudent: { select: { id: true, active: true } },
    },
  });

  const eligible = slots.filter(function (slot) {
    return slot.assignedStudent && slot.assignedStudent.active;
  });

  if (eligible.length === 0) return [];

  const sent = await prisma.reminderLog.findMany({
    where: {
      kind: kind,
      gameId: {
        in: eligible.map(function (slot) {
          return slot.gameId;
        }),
      },
    },
    select: { gameId: true, userId: true },
  });

  const already = new Set(
    sent.map(function (row) {
      return row.gameId + ":" + row.userId;
    })
  );

  return eligible.filter(function (slot) {
    return !already.has(slot.gameId + ":" + slot.assignedStudentId);
  });
}

export async function recordSent(gameId, userId, kind) {
  try {
    await prisma.reminderLog.create({
      data: { gameId: Number(gameId), userId: Number(userId), kind: kind },
    });
    return true;
  } catch {
    return false;
  }
}
