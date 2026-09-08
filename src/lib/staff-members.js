import { z } from "zod";
import { prisma } from "@/lib/db";

export const staffMemberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name is too long"),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number is too long")
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  staffRoleId: z
    .number({ message: "Choose a staff role" })
    .int()
    .positive("Choose a staff role"),
});

export async function listStaffMembers({
  staffRoleId,
  search,
  includeInactive = true,
} = {}) {
  const where = {};
  if (staffRoleId) where.staffRoleId = Number(staffRoleId);
  if (!includeInactive) where.active = true;
  if (search && search.trim()) {
    where.name = { contains: search.trim(), mode: "insensitive" };
  }

  return prisma.staffMember.findMany({
    where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: { staffRole: true },
  });
}

export async function listStaffByRole({ includeInactive = true } = {}) {
  const roleWhere = includeInactive ? {} : { active: true };

  const roles = await prisma.staffRole.findMany({
    where: roleWhere,
    orderBy: [{ active: "desc" }, { name: "asc" }],
    include: {
      members: {
        where: includeInactive ? {} : { active: true },
        orderBy: [{ active: "desc" }, { name: "asc" }],
      },
    },
  });

  return roles;
}

export async function createStaffMember(input) {
  const parsed = staffMemberSchema.safeParse({
    name: input?.name,
    phone: input?.phone,
    staffRoleId: Number(input?.staffRoleId),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const data = parsed.data;

  const role = await prisma.staffRole.findUnique({
    where: { id: data.staffRoleId },
  });
  if (!role) throw new Error("That staff role does not exist");

  const duplicate = await prisma.staffMember.findFirst({
    where: {
      staffRoleId: data.staffRoleId,
      name: { equals: data.name, mode: "insensitive" },
    },
  });
  if (duplicate) {
    throw new Error(`${data.name} is already listed under ${role.name}`);
  }

  return prisma.staffMember.create({
    data: {
      name: data.name,
      phone: data.phone,
      staffRoleId: data.staffRoleId,
      active: true,
    },
  });
}

export async function updateStaffMember(id, { name, phone, staffRoleId } = {}) {
  const memberId = Number(id);
  const member = await prisma.staffMember.findUnique({
    where: { id: memberId },
  });
  if (!member) throw new Error("Staff member not found");

  const data = {};

  if (name !== undefined) {
    const parsed = staffMemberSchema.shape.name.safeParse(name);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    data.name = parsed.data;
  }

  if (phone !== undefined) {
    const parsed = staffMemberSchema.shape.phone.safeParse(phone);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    data.phone = parsed.data;
  }

  if (staffRoleId !== undefined) {
    const roleId = Number(staffRoleId);
    const role = await prisma.staffRole.findUnique({ where: { id: roleId } });
    if (!role) throw new Error("That staff role does not exist");
    data.staffRoleId = roleId;
  }

  if (Object.keys(data).length === 0) {
    throw new Error("Nothing to update");
  }

  const targetRoleId = data.staffRoleId ?? member.staffRoleId;
  const targetName = data.name ?? member.name;

  const duplicate = await prisma.staffMember.findFirst({
    where: {
      staffRoleId: targetRoleId,
      name: { equals: targetName, mode: "insensitive" },
      id: { not: memberId },
    },
  });
  if (duplicate) {
    throw new Error(`${targetName} is already listed under that role`);
  }

  return prisma.staffMember.update({ where: { id: memberId }, data });
}

export async function setStaffMemberActive(id, active) {
  const memberId = Number(id);
  const member = await prisma.staffMember.findUnique({
    where: { id: memberId },
  });
  if (!member) throw new Error("Staff member not found");

  return prisma.staffMember.update({
    where: { id: memberId },
    data: { active: Boolean(active) },
  });
}

export async function getStaffMemberUsage(id) {
  const memberId = Number(id);
  const games = await prisma.gameStaff.count({
    where: { assignedMemberId: memberId },
  });
  return { games, inUse: games > 0 };
}

export async function deleteStaffMember(id) {
  const memberId = Number(id);
  const member = await prisma.staffMember.findUnique({
    where: { id: memberId },
  });
  if (!member) throw new Error("Staff member not found");

  const usage = await getStaffMemberUsage(memberId);

  if (usage.inUse) {
    throw new Error(
      `Cannot delete ${member.name} because they are assigned to ${usage.games} game${usage.games === 1 ? "" : "s"}. Deactivate them instead.`
    );
  }

  await prisma.staffMember.delete({ where: { id: memberId } });
  return { id: memberId, deleted: true };
}
