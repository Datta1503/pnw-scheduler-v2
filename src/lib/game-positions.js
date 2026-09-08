import { prisma } from "@/lib/db";

export const MAX_SLOTS_PER_POSITION = 20;

export async function addPositionSlots(gameId, positionId, count) {
  const gid = Number(gameId);
  const pid = Number(positionId);
  const howMany = count === undefined || count === null ? 1 : Number(count);

  if (!Number.isInteger(gid) || gid <= 0) throw new Error("Invalid game");
  if (!Number.isInteger(pid) || pid <= 0) throw new Error("Choose a position");
  if (!Number.isInteger(howMany) || howMany < 1) {
    throw new Error("Choose how many you need");
  }

  const game = await prisma.game.findUnique({ where: { id: gid } });
  if (!game) throw new Error("Game not found");

  const position = await prisma.position.findUnique({ where: { id: pid } });
  if (!position) throw new Error("That position does not exist");

  const existing = await prisma.gamePosition.findMany({
    where: { gameId: gid, positionId: pid },
    orderBy: { slotIndex: "asc" },
  });

  if (existing.length + howMany > MAX_SLOTS_PER_POSITION) {
    throw new Error(
      "A game cannot have more than " +
        MAX_SLOTS_PER_POSITION +
        " of the same position"
    );
  }

  const used = new Set(
    existing.map(function (slot) {
      return slot.slotIndex;
    })
  );

  const rows = [];
  let index = 0;

  while (rows.length < howMany) {
    if (!used.has(index)) {
      rows.push({ gameId: gid, positionId: pid, slotIndex: index });
      used.add(index);
    }
    index += 1;
  }

  await prisma.gamePosition.createMany({ data: rows });

  return { added: rows.length, positionName: position.name };
}

export async function removePositionSlot(gamePositionId) {
  const slotId = Number(gamePositionId);
  if (!Number.isInteger(slotId) || slotId <= 0) throw new Error("Invalid slot");

  const slot = await prisma.gamePosition.findUnique({
    where: { id: slotId },
    include: { position: true, assignedStudent: true },
  });
  if (!slot) throw new Error("That slot no longer exists");

  if (slot.assignedStudentId) {
    throw new Error(
      slot.assignedStudent.name +
        " is assigned to this slot. Unassign them first."
    );
  }

  await prisma.gamePosition.delete({ where: { id: slotId } });
  return { id: slotId, removed: true, positionName: slot.position.name };
}

export async function removeOnePositionSlot(gameId, positionId) {
  const gid = Number(gameId);
  const pid = Number(positionId);

  const slots = await prisma.gamePosition.findMany({
    where: { gameId: gid, positionId: pid },
    orderBy: { slotIndex: "desc" },
    include: { position: true },
  });

  if (slots.length === 0) throw new Error("That position is not on this game");

  const open = slots.find(function (slot) {
    return !slot.assignedStudentId;
  });

  if (!open) {
    throw new Error(
      "Every " +
        slots[0].position.name +
        " slot is filled. Unassign someone first."
    );
  }

  await prisma.gamePosition.delete({ where: { id: open.id } });
  return {
    id: open.id,
    removed: true,
    positionName: open.position.name,
    remaining: slots.length - 1,
  };
}

export async function removeAllPositionSlots(gameId, positionId) {
  const gid = Number(gameId);
  const pid = Number(positionId);

  const slots = await prisma.gamePosition.findMany({
    where: { gameId: gid, positionId: pid },
    include: { position: true, assignedStudent: true },
  });

  if (slots.length === 0) throw new Error("That position is not on this game");

  const filled = slots.filter(function (slot) {
    return slot.assignedStudentId;
  });

  if (filled.length > 0) {
    throw new Error(
      filled.length +
        " " +
        slots[0].position.name +
        " slot" +
        (filled.length === 1 ? " is" : "s are") +
        " filled. Unassign them first."
    );
  }

  await prisma.gamePosition.deleteMany({
    where: { gameId: gid, positionId: pid },
  });

  return { removed: slots.length, positionName: slots[0].position.name };
}

export async function summarizeGamePositions(gameId) {
  const gid = Number(gameId);
  if (!Number.isInteger(gid) || gid <= 0) return [];

  const slots = await prisma.gamePosition.findMany({
    where: { gameId: gid },
    include: { position: true },
    orderBy: [{ positionId: "asc" }, { slotIndex: "asc" }],
  });

  const byPosition = new Map();

  for (const slot of slots) {
    if (!byPosition.has(slot.positionId)) {
      byPosition.set(slot.positionId, {
        positionId: slot.positionId,
        name: slot.position.name,
        total: 0,
        filled: 0,
      });
    }
    const entry = byPosition.get(slot.positionId);
    entry.total += 1;
    if (slot.assignedStudentId) entry.filled += 1;
  }

  return Array.from(byPosition.values());
}
