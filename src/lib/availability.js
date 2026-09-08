import { prisma } from "@/lib/db";

export async function setAvailability(gameId, userId, available, positionIds) {
  const gid = Number(gameId);
  const uid = Number(userId);

  if (!Number.isInteger(gid) || gid <= 0) throw new Error("Invalid game");
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Invalid user");

  const game = await prisma.game.findUnique({
    where: { id: gid },
    include: { positions: { select: { positionId: true } } },
  });
  if (!game) throw new Error("Game not found");

  if (available === null || available === undefined) {
    await prisma.availability.deleteMany({ where: { gameId: gid, userId: uid } });
    return null;
  }

  const canWork = Boolean(available);
  const requested = Array.isArray(positionIds) ? positionIds : [];

  let chosen = [];

  if (canWork) {
    const offered = new Set(
      game.positions.map(function (slot) {
        return slot.positionId;
      })
    );

    const unique = new Set();
    for (const raw of requested) {
      const id = Number(raw);
      if (!Number.isInteger(id) || id <= 0) continue;
      if (!offered.has(id)) {
        throw new Error("That position is not needed for this game");
      }
      unique.add(id);
    }

    chosen = Array.from(unique);

    if (chosen.length === 0) {
      throw new Error("Choose at least one position you can work");
    }
  }

  const record = await prisma.availability.upsert({
    where: { gameId_userId: { gameId: gid, userId: uid } },
    create: { gameId: gid, userId: uid, available: canWork },
    update: { available: canWork },
  });

  await prisma.availabilityPosition.deleteMany({
    where: { availabilityId: record.id },
  });

  if (chosen.length > 0) {
    await prisma.availabilityPosition.createMany({
      data: chosen.map(function (positionId) {
        return { availabilityId: record.id, positionId: positionId };
      }),
    });
  }

  return prisma.availability.findUnique({
    where: { id: record.id },
    include: { positions: { include: { position: true } } },
  });
}

export async function getAvailability(gameId, userId) {
  const gid = Number(gameId);
  const uid = Number(userId);
  if (!Number.isInteger(gid) || !Number.isInteger(uid)) return null;

  return prisma.availability.findUnique({
    where: { gameId_userId: { gameId: gid, userId: uid } },
    include: { positions: { include: { position: true } } },
  });
}

export async function listAvailabilityForUser(userId) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) return [];

  return prisma.availability.findMany({
    where: { userId: uid },
    include: { positions: { include: { position: true } } },
  });
}

export async function listAvailableStudentsForPosition(gameId, positionId) {
  const gid = Number(gameId);
  const pid = Number(positionId);
  if (!Number.isInteger(gid) || !Number.isInteger(pid)) return [];

  const rows = await prisma.availability.findMany({
    where: {
      gameId: gid,
      available: true,
      user: { role: "student", active: true },
      positions: { some: { positionId: pid } },
    },
    include: { user: true },
    orderBy: { user: { name: "asc" } },
  });

  return rows.map(function (row) {
    return row.user;
  });
}

export async function listRespondentsForGame(gameId) {
  const gid = Number(gameId);
  if (!Number.isInteger(gid) || gid <= 0) return [];

  return prisma.availability.findMany({
    where: { gameId: gid },
    include: {
      user: true,
      positions: { include: { position: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
}

export function summarizePreferences(availability) {
  if (!availability || !availability.positions) return [];
  return availability.positions
    .map(function (entry) {
      return entry.position ? entry.position.name : null;
    })
    .filter(Boolean);
}
