import { z } from "zod";
import { prisma } from "@/lib/db";

export const locationNameSchema = z
  .string()
  .trim()
  .min(1, "Location name is required")
  .max(80, "Location name is too long");

export async function listLocations({ search, includeInactive = true } = {}) {
  const where = {};
  if (!includeInactive) where.active = true;
  if (search && search.trim()) {
    where.name = { contains: search.trim(), mode: "insensitive" };
  }

  return prisma.location.findMany({
    where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}

export async function listActiveLocations() {
  return prisma.location.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });
}

export async function createLocation(name) {
  const parsed = locationNameSchema.safeParse(name);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const clean = parsed.data;

  const existing = await prisma.location.findFirst({
    where: { name: { equals: clean, mode: "insensitive" } },
  });

  if (existing) {
    if (!existing.active) {
      return prisma.location.update({
        where: { id: existing.id },
        data: { active: true },
      });
    }
    throw new Error("That location already exists");
  }

  return prisma.location.create({ data: { name: clean, active: true } });
}

export async function renameLocation(id, name) {
  const parsed = locationNameSchema.safeParse(name);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const locationId = Number(id);
  const location = await prisma.location.findUnique({
    where: { id: locationId },
  });
  if (!location) throw new Error("Location not found");

  const clash = await prisma.location.findFirst({
    where: {
      name: { equals: parsed.data, mode: "insensitive" },
      id: { not: locationId },
    },
  });
  if (clash) throw new Error("Another location already has that name");

  return prisma.location.update({
    where: { id: locationId },
    data: { name: parsed.data },
  });
}

export async function setLocationActive(id, active) {
  const locationId = Number(id);
  const location = await prisma.location.findUnique({
    where: { id: locationId },
  });
  if (!location) throw new Error("Location not found");

  return prisma.location.update({
    where: { id: locationId },
    data: { active: Boolean(active) },
  });
}

export async function getLocationUsage(id) {
  const locationId = Number(id);
  const games = await prisma.game.count({ where: { locationId } });
  return { games, inUse: games > 0 };
}

export async function deleteLocation(id) {
  const locationId = Number(id);
  const location = await prisma.location.findUnique({
    where: { id: locationId },
  });
  if (!location) throw new Error("Location not found");

  const usage = await getLocationUsage(locationId);

  if (usage.inUse) {
    throw new Error(
      `Cannot delete ${location.name} because it is used by ${usage.games} game${usage.games === 1 ? "" : "s"}. Deactivate it instead.`
    );
  }

  await prisma.location.delete({ where: { id: locationId } });
  return { id: locationId, deleted: true };
}
