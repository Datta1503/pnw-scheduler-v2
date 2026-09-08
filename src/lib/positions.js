import { z } from "zod";
import { prisma } from "@/lib/db";

export const MAX_OFFSET_MINUTES = 480;

export const positionNameSchema = z
  .string()
  .trim()
  .min(1, "Position name is required")
  .max(60, "Position name is too long");

export const offsetSchema = z
  .number({ message: "Report offset must be a number" })
  .int("Report offset must be a whole number of minutes")
  .min(0, "Report offset cannot be negative")
  .max(MAX_OFFSET_MINUTES, "Report offset cannot be more than 8 hours");

function parseOffset(value) {
  const numeric = typeof value === "string" ? Number(value.trim()) : value;
  const parsed = offsetSchema.safeParse(numeric);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  return parsed.data;
}

export async function listPositions({ search, includeInactive = true } = {}) {
  const where = {};
  if (!includeInactive) where.active = true;
  if (search && search.trim()) {
    where.name = { contains: search.trim(), mode: "insensitive" };
  }

  return prisma.position.findMany({
    where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}

export async function listActivePositions() {
  return prisma.position.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });
}

export async function createPosition(name, reportOffsetMinutes = 60) {
  const parsedName = positionNameSchema.safeParse(name);
  if (!parsedName.success) throw new Error(parsedName.error.issues[0].message);

  const clean = parsedName.data;
  const offset = parseOffset(reportOffsetMinutes);

  const existing = await prisma.position.findFirst({
    where: { name: { equals: clean, mode: "insensitive" } },
  });

  if (existing) {
    if (!existing.active) {
      return prisma.position.update({
        where: { id: existing.id },
        data: { active: true, reportOffsetMinutes: offset },
      });
    }
    throw new Error("That position already exists");
  }

  return prisma.position.create({
    data: { name: clean, reportOffsetMinutes: offset, active: true },
  });
}

export async function updatePosition(id, { name, reportOffsetMinutes } = {}) {
  const positionId = Number(id);
  const position = await prisma.position.findUnique({
    where: { id: positionId },
  });
  if (!position) throw new Error("Position not found");

  const data = {};

  if (name !== undefined) {
    const parsedName = positionNameSchema.safeParse(name);
    if (!parsedName.success) {
      throw new Error(parsedName.error.issues[0].message);
    }

    const clash = await prisma.position.findFirst({
      where: {
        name: { equals: parsedName.data, mode: "insensitive" },
        id: { not: positionId },
      },
    });
    if (clash) throw new Error("Another position already has that name");

    data.name = parsedName.data;
  }

  if (reportOffsetMinutes !== undefined) {
    data.reportOffsetMinutes = parseOffset(reportOffsetMinutes);
  }

  if (Object.keys(data).length === 0) {
    throw new Error("Nothing to update");
  }

  return prisma.position.update({ where: { id: positionId }, data });
}

export async function setPositionActive(id, active) {
  const positionId = Number(id);
  const position = await prisma.position.findUnique({
    where: { id: positionId },
  });
  if (!position) throw new Error("Position not found");

  return prisma.position.update({
    where: { id: positionId },
    data: { active: Boolean(active) },
  });
}

export async function getPositionUsage(id) {
  const positionId = Number(id);
  const slots = await prisma.gamePosition.count({ where: { positionId } });
  return { slots, inUse: slots > 0 };
}

export async function deletePosition(id) {
  const positionId = Number(id);
  const position = await prisma.position.findUnique({
    where: { id: positionId },
  });
  if (!position) throw new Error("Position not found");

  const usage = await getPositionUsage(positionId);

  if (usage.inUse) {
    throw new Error(
      `Cannot delete ${position.name} because it is used on ${usage.slots} game slot${usage.slots === 1 ? "" : "s"}. Deactivate it instead.`
    );
  }

  await prisma.position.delete({ where: { id: positionId } });
  return { id: positionId, deleted: true };
}
