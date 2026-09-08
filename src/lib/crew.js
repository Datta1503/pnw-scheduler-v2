import { prisma } from "@/lib/db";
import { computeReportTime, formatTime } from "@/lib/report-time";

export async function canSeeCrew(gameId, userId) {
  const gid = Number(gameId);
  const uid = Number(userId);
  if (!Number.isInteger(gid) || !Number.isInteger(uid)) return false;

  const response = await prisma.availability.findUnique({
    where: { gameId_userId: { gameId: gid, userId: uid } },
  });

  return Boolean(response && response.available);
}

export async function getCrewForGame(gameId, viewerId) {
  const gid = Number(gameId);
  if (!Number.isInteger(gid) || gid <= 0) return [];

  const slots = await prisma.gamePosition.findMany({
    where: { gameId: gid, assignedStudentId: { not: null } },
    include: {
      position: true,
      assignedStudent: { select: { id: true, name: true } },
      game: { select: { startsAt: true } },
    },
    orderBy: [{ positionId: "asc" }, { slotIndex: "asc" }],
  });

  return slots.map(function (slot) {
    return {
      slotId: slot.id,
      studentId: slot.assignedStudent.id,
      name: slot.assignedStudent.name,
      position: slot.position.name,
      reportTime: formatTime(
        computeReportTime(slot.game.startsAt, slot.position.reportOffsetMinutes)
      ),
      isYou: Number(viewerId) === slot.assignedStudent.id,
    };
  });
}

export async function getCrewMap(gameIds, viewerId) {
  const ids = (Array.isArray(gameIds) ? gameIds : [])
    .map(Number)
    .filter(function (id) {
      return Number.isInteger(id) && id > 0;
    });

  if (ids.length === 0) return new Map();

  const uid = Number(viewerId);

  const responses = await prisma.availability.findMany({
    where: { userId: uid, gameId: { in: ids }, available: true },
    select: { gameId: true },
  });

  const allowed = new Set(
    responses.map(function (row) {
      return row.gameId;
    })
  );

  if (allowed.size === 0) return new Map();

  const slots = await prisma.gamePosition.findMany({
    where: {
      gameId: { in: Array.from(allowed) },
      assignedStudentId: { not: null },
    },
    include: {
      position: true,
      assignedStudent: { select: { id: true, name: true } },
      game: { select: { id: true, startsAt: true } },
    },
    orderBy: [{ positionId: "asc" }, { slotIndex: "asc" }],
  });

  const map = new Map();

  for (const slot of slots) {
    const entry = {
      slotId: slot.id,
      studentId: slot.assignedStudent.id,
      name: slot.assignedStudent.name,
      position: slot.position.name,
      reportTime: formatTime(
        computeReportTime(slot.game.startsAt, slot.position.reportOffsetMinutes)
      ),
      isYou: uid === slot.assignedStudent.id,
    };

    if (!map.has(slot.game.id)) map.set(slot.game.id, []);
    map.get(slot.game.id).push(entry);
  }

  return map;
}
