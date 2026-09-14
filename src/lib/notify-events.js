import { prisma } from "@/lib/db";
import { notifyUsers, createNotification } from "@/lib/notifications";
import { sendToUsers, sendToUser } from "@/lib/push";
import { venueLabel } from "@/lib/games";
import { computeReportTime, formatTime, formatDate } from "@/lib/report-time";

function describeGame(game) {
  const sport = game.sport ? game.sport.name : "";
  const where = game.isHome ? "HOME" : "AWAY";
  const venue = venueLabel(game);

  return (
    sport +
    " " +
    where +
    " vs " +
    game.opponent +
    " · " +
    formatDate(game.startsAt) +
    " at " +
    formatTime(game.startsAt) +
    (venue ? " · " + venue : "")
  );
}

async function activeStudentIds() {
  const students = await prisma.user.findMany({
    where: { role: "student", active: true },
    select: { id: true },
  });

  return students.map(function (student) {
    return student.id;
  });
}

export async function notifyGameAdded(gameId) {
  const game = await prisma.game.findUnique({
    where: { id: Number(gameId) },
    include: { sport: true, location: true, positions: true },
  });

  if (!game) return { created: 0, userIds: [] };
  if (game.positions.length === 0) return { created: 0, userIds: [] };

  const ids = await activeStudentIds();

  const title = "New game posted";
  const body = describeGame(game) + ". Sign up for the positions you can work.";

  const result = await notifyUsers(ids, title, body, "/student/games");
  await sendToUsers(ids, { title: title, body: body, url: "/student/games" });

  return result;
}

export async function notifyScheduleUploaded(gameIds) {
  const ids = (Array.isArray(gameIds) ? gameIds : []).map(Number);
  if (ids.length === 0) return { created: 0, userIds: [] };

  const games = await prisma.game.findMany({
    where: { id: { in: ids } },
    include: { sport: true },
    orderBy: { startsAt: "asc" },
  });

  if (games.length === 0) return { created: 0, userIds: [] };

  const sports = Array.from(
    new Set(
      games.map(function (game) {
        return game.sport ? game.sport.name : "";
      })
    )
  ).filter(Boolean);

  const students = await activeStudentIds();

  const title = games.length + " new games posted";
  const body =
    (sports.length === 1 ? sports[0] + ". " : "") +
    "Check the schedule and sign up for the positions you can work.";

  const result = await notifyUsers(students, title, body, "/student/games");
  await sendToUsers(students, { title: title, body: body, url: "/student/games" });

  return result;
}

export async function notifyAssigned(gamePositionId) {
  const slot = await prisma.gamePosition.findUnique({
    where: { id: Number(gamePositionId) },
    include: {
      position: true,
      game: { include: { sport: true, location: true } },
    },
  });

  if (!slot || !slot.assignedStudentId) return null;

  const game = slot.game;
  const report = computeReportTime(
    game.startsAt,
    slot.position.reportOffsetMinutes
  );

  const body =
    "You are working " +
    slot.position.name +
    " at the " +
    (game.sport ? game.sport.name : "") +
    " game vs " +
    game.opponent +
    " on " +
    formatDate(game.startsAt) +
    ". Report at " +
    formatTime(report) +
    (venueLabel(game) ? " to " + venueLabel(game) : "") +
    ". Game starts " +
    formatTime(game.startsAt) +
    ".";

  const note = await createNotification(
    slot.assignedStudentId,
    "You have been assigned",
    body,
    "/student/assigned"
  );

  await sendToUser(slot.assignedStudentId, {
    title: "You have been assigned",
    body: body,
    url: "/student/assigned",
  });

  return note;
}

export async function notifyUnassigned(gamePositionId, studentId) {
  const slot = await prisma.gamePosition.findUnique({
    where: { id: Number(gamePositionId) },
    include: { position: true, game: { include: { sport: true } } },
  });

  if (!slot || !studentId) return null;

  return createNotification(
    Number(studentId),
    "Your assignment changed",
    "You are no longer working " +
      slot.position.name +
      " at the game vs " +
      slot.game.opponent +
      " on " +
      formatDate(slot.game.startsAt) +
      ". Contact the athletics office with questions.",
    "/student/assigned"
  );
}

export async function notifyStaffingComplete(gameId) {
  const gid = Number(gameId);

  const game = await prisma.game.findUnique({
    where: { id: gid },
    include: {
      sport: true,
      location: true,
      positions: { select: { assignedStudentId: true } },
    },
  });

  if (!game) return { created: 0, userIds: [] };

  const assigned = new Set(
    game.positions
      .filter(function (slot) {
        return slot.assignedStudentId;
      })
      .map(function (slot) {
        return slot.assignedStudentId;
      })
  );

  const responses = await prisma.availability.findMany({
    where: {
      gameId: gid,
      available: true,
      user: { role: "student", active: true },
    },
    select: { userId: true },
  });

  const missedOut = responses
    .map(function (row) {
      return row.userId;
    })
    .filter(function (id) {
      return !assigned.has(id);
    });

  if (missedOut.length === 0) return { created: 0, userIds: [] };

  const title = "Not selected this time";
  const body =
    "You signed up for the game vs " +
    game.opponent +
    " on " +
    formatDate(game.startsAt) +
    " but were not selected. Please look out for future games.";

  const result = await notifyUsers(missedOut, title, body, "/student/games");
  await sendToUsers(missedOut, { title: title, body: body, url: "/student/games" });

  return result;
}

export async function notifyWithdrawal(gameId, studentId, positionName) {
  const game = await prisma.game.findUnique({
    where: { id: Number(gameId) },
    include: { sport: true },
  });

  if (!game) return { created: 0, userIds: [] };

  const student = await prisma.user.findUnique({
    where: { id: Number(studentId) },
    select: { name: true },
  });

  const admins = await prisma.user.findMany({
    where: { role: "admin", active: true },
    select: { id: true },
  });

  return notifyUsers(
    admins.map(function (admin) {
      return admin.id;
    }),
    "A student withdrew",
    (student ? student.name : "A student") +
      " withdrew from " +
      positionName +
      " at the game vs " +
      game.opponent +
      " on " +
      formatDate(game.startsAt) +
      ". That slot is now open.",
    "/admin/games/" + game.id
  );
}
