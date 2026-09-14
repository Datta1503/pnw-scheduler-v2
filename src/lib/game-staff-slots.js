import { prisma } from "@/lib/db";

export const MAX_SLOTS_PER_ROLE = 20;

export async function addStaffSlots(gameId, staffRoleId, count) {
  const gid = Number(gameId);
  const rid = Number(staffRoleId);
  const howMany = count === undefined || count === null ? 1 : Number(count);

  if (!Number.isInteger(gid) || gid <= 0) throw new Error("Invalid game");
  if (!Number.isInteger(rid) || rid <= 0) throw new Error("Choose a staff role");
  if (!Number.isInteger(howMany) || howMany < 1) {
    throw new Error("Choose how many you need");
  }

  const game = await prisma.game.findUnique({ where: { id: gid } });
  if (!game) throw new Error("Game not found");

  const role = await prisma.staffRole.findUnique({ where: { id: rid } });
  if (!role) throw new Error("That staff role does not exist");

  const existing = await prisma.gameStaff.findMany({
    where: { gameId: gid, staffRoleId: rid },
    orderBy: { slotIndex: "asc" },
  });

  if (existing.length + howMany > MAX_SLOTS_PER_ROLE) {
    throw new Error(
      "A game cannot have more than " + MAX_SLOTS_PER_ROLE + " of the same role"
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
      rows.push({ gameId: gid, staffRoleId: rid, slotIndex: index });
      used.add(index);
    }
    index += 1;
  }

  await prisma.gameStaff.createMany({ data: rows });

  return { added: rows.length, roleName: role.name };
}

export async function removeOneStaffSlot(gameId, staffRoleId) {
  const gid = Number(gameId);
  const rid = Number(staffRoleId);

  const slots = await prisma.gameStaff.findMany({
    where: { gameId: gid, staffRoleId: rid },
    orderBy: { slotIndex: "desc" },
    include: { staffRole: true, assignedMember: true },
  });

  if (slots.length === 0) throw new Error("That role is not on this game");

  const open = slots.find(function (slot) {
    return !slot.assignedMemberId;
  });

  if (!open) {
    throw new Error(
      "Every " + slots[0].staffRole.name + " slot is filled. Unassign someone first."
    );
  }

  await prisma.gameStaff.delete({ where: { id: open.id } });

  return {
    id: open.id,
    removed: true,
    roleName: open.staffRole.name,
    remaining: slots.length - 1,
  };
}

export async function removeAllStaffSlots(gameId, staffRoleId) {
  const gid = Number(gameId);
  const rid = Number(staffRoleId);

  const slots = await prisma.gameStaff.findMany({
    where: { gameId: gid, staffRoleId: rid },
    include: { staffRole: true },
  });

  if (slots.length === 0) throw new Error("That role is not on this game");

  const filled = slots.filter(function (slot) {
    return slot.assignedMemberId;
  });

  if (filled.length > 0) {
    throw new Error(
      filled.length +
        " " +
        slots[0].staffRole.name +
        " slot" +
        (filled.length === 1 ? " is" : "s are") +
        " filled. Unassign them first."
    );
  }

  await prisma.gameStaff.deleteMany({
    where: { gameId: gid, staffRoleId: rid },
  });

  return { removed: slots.length, roleName: slots[0].staffRole.name };
}

export async function summarizeGameStaff(gameId) {
  const gid = Number(gameId);
  if (!Number.isInteger(gid) || gid <= 0) return [];

  const slots = await prisma.gameStaff.findMany({
    where: { gameId: gid },
    include: { staffRole: true },
    orderBy: [{ staffRoleId: "asc" }, { slotIndex: "asc" }],
  });

  const byRole = new Map();

  for (const slot of slots) {
    if (!byRole.has(slot.staffRoleId)) {
      byRole.set(slot.staffRoleId, {
        staffRoleId: slot.staffRoleId,
        name: slot.staffRole.name,
        total: 0,
        filled: 0,
      });
    }
    const entry = byRole.get(slot.staffRoleId);
    entry.total += 1;
    if (slot.assignedMemberId) entry.filled += 1;
  }

  return Array.from(byRole.values());
}
