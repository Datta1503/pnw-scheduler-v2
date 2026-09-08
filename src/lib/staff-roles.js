import { z } from "zod";
import { prisma } from "@/lib/db";

export const staffRoleNameSchema = z
  .string()
  .trim()
  .min(1, "Staff role name is required")
  .max(60, "Staff role name is too long");

export async function listStaffRoles({ search, includeInactive = true } = {}) {
  const where = {};
  if (!includeInactive) where.active = true;
  if (search && search.trim()) {
    where.name = { contains: search.trim(), mode: "insensitive" };
  }

  return prisma.staffRole.findMany({
    where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: {
      _count: { select: { members: true } },
    },
  });
}

export async function listActiveStaffRoles() {
  return prisma.staffRole.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });
}

export async function createStaffRole(name) {
  const parsed = staffRoleNameSchema.safeParse(name);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const clean = parsed.data;

  const existing = await prisma.staffRole.findFirst({
    where: { name: { equals: clean, mode: "insensitive" } },
  });

  if (existing) {
    if (!existing.active) {
      return prisma.staffRole.update({
        where: { id: existing.id },
        data: { active: true },
      });
    }
    throw new Error("That staff role already exists");
  }

  return prisma.staffRole.create({ data: { name: clean, active: true } });
}

export async function renameStaffRole(id, name) {
  const parsed = staffRoleNameSchema.safeParse(name);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const roleId = Number(id);
  const role = await prisma.staffRole.findUnique({ where: { id: roleId } });
  if (!role) throw new Error("Staff role not found");

  const clash = await prisma.staffRole.findFirst({
    where: {
      name: { equals: parsed.data, mode: "insensitive" },
      id: { not: roleId },
    },
  });
  if (clash) throw new Error("Another staff role already has that name");

  return prisma.staffRole.update({
    where: { id: roleId },
    data: { name: parsed.data },
  });
}

export async function setStaffRoleActive(id, active) {
  const roleId = Number(id);
  const role = await prisma.staffRole.findUnique({ where: { id: roleId } });
  if (!role) throw new Error("Staff role not found");

  return prisma.staffRole.update({
    where: { id: roleId },
    data: { active: Boolean(active) },
  });
}

export async function getStaffRoleUsage(id) {
  const roleId = Number(id);
  const [members, slots] = await Promise.all([
    prisma.staffMember.count({ where: { staffRoleId: roleId } }),
    prisma.gameStaff.count({ where: { staffRoleId: roleId } }),
  ]);
  return { members, slots, inUse: members > 0 || slots > 0 };
}

export async function deleteStaffRole(id) {
  const roleId = Number(id);
  const role = await prisma.staffRole.findUnique({ where: { id: roleId } });
  if (!role) throw new Error("Staff role not found");

  const usage = await getStaffRoleUsage(roleId);

  if (usage.inUse) {
    const parts = [];
    if (usage.members) {
      parts.push(
        `${usage.members} staff member${usage.members === 1 ? "" : "s"}`
      );
    }
    if (usage.slots) {
      parts.push(`${usage.slots} game slot${usage.slots === 1 ? "" : "s"}`);
    }
    throw new Error(
      `Cannot delete ${role.name} because it is used by ${parts.join(" and ")}. Deactivate it instead.`
    );
  }

  await prisma.staffRole.delete({ where: { id: roleId } });
  return { id: roleId, deleted: true };
}
