import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  COLOR_TOKENS,
  DEFAULT_COLOR,
  isValidColor,
  nextUnusedColor,
} from "@/lib/sport-colors";

export const sportNameSchema = z
  .string()
  .trim()
  .min(1, "Sport name is required")
  .max(60, "Sport name is too long");

export const sportColorSchema = z.enum(COLOR_TOKENS, {
  message: "That is not a valid color",
});

export async function listSports({ search, includeInactive = true } = {}) {
  const where = {};
  if (!includeInactive) where.active = true;
  if (search && search.trim()) {
    where.name = { contains: search.trim(), mode: "insensitive" };
  }

  return prisma.sport.findMany({
    where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}

export async function listActiveSports() {
  return prisma.sport.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
  });
}

async function pickColor(requested) {
  if (requested && isValidColor(requested)) return requested;

  const existing = await prisma.sport.findMany({ select: { color: true } });
  return nextUnusedColor(existing.map((s) => s.color));
}

export async function createSport(name, color) {
  const parsed = sportNameSchema.safeParse(name);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  if (color && !isValidColor(color)) {
    throw new Error("That is not a valid color");
  }

  const clean = parsed.data;

  const existing = await prisma.sport.findFirst({
    where: { name: { equals: clean, mode: "insensitive" } },
  });

  if (existing) {
    if (!existing.active) {
      return prisma.sport.update({
        where: { id: existing.id },
        data: { active: true, ...(color ? { color } : {}) },
      });
    }
    throw new Error("That sport already exists");
  }

  const chosen = await pickColor(color);

  return prisma.sport.create({
    data: { name: clean, color: chosen, active: true },
  });
}

export async function renameSport(id, name) {
  const parsed = sportNameSchema.safeParse(name);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const sportId = Number(id);
  const sport = await prisma.sport.findUnique({ where: { id: sportId } });
  if (!sport) throw new Error("Sport not found");

  const clash = await prisma.sport.findFirst({
    where: {
      name: { equals: parsed.data, mode: "insensitive" },
      id: { not: sportId },
    },
  });
  if (clash) throw new Error("Another sport already has that name");

  return prisma.sport.update({
    where: { id: sportId },
    data: { name: parsed.data },
  });
}

export async function setSportColor(id, color) {
  const parsed = sportColorSchema.safeParse(color);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const sportId = Number(id);
  const sport = await prisma.sport.findUnique({ where: { id: sportId } });
  if (!sport) throw new Error("Sport not found");

  return prisma.sport.update({
    where: { id: sportId },
    data: { color: parsed.data },
  });
}

export async function setSportActive(id, active) {
  const sportId = Number(id);
  const sport = await prisma.sport.findUnique({ where: { id: sportId } });
  if (!sport) throw new Error("Sport not found");

  return prisma.sport.update({
    where: { id: sportId },
    data: { active: Boolean(active) },
  });
}

export async function getSportUsage(id) {
  const sportId = Number(id);
  const [coaches, games] = await Promise.all([
    prisma.user.count({ where: { sportId } }),
    prisma.game.count({ where: { sportId } }),
  ]);
  return { coaches, games, inUse: coaches > 0 || games > 0 };
}

export async function deleteSport(id) {
  const sportId = Number(id);
  const sport = await prisma.sport.findUnique({ where: { id: sportId } });
  if (!sport) throw new Error("Sport not found");

  const usage = await getSportUsage(sportId);

  if (usage.inUse) {
    const parts = [];
    if (usage.coaches) {
      parts.push(`${usage.coaches} coach${usage.coaches === 1 ? "" : "es"}`);
    }
    if (usage.games) {
      parts.push(`${usage.games} game${usage.games === 1 ? "" : "s"}`);
    }
    throw new Error(
      `Cannot delete ${sport.name} because it is used by ${parts.join(" and ")}. Deactivate it instead.`
    );
  }

  await prisma.sport.delete({ where: { id: sportId } });
  return { id: sportId, deleted: true };
}
