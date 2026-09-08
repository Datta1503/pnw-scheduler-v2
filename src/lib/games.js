import { z } from "zod";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { format } from "date-fns";
import { prisma } from "@/lib/db";
import { TIME_ZONE } from "@/lib/report-time";

export const gameInputSchema = z.object({
  opponent: z
    .string()
    .trim()
    .min(1, "Opponent is required")
    .max(100, "Opponent name is too long"),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date"),
  time: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, "Pick a valid time"),
  isHome: z.boolean(),
  sportId: z.number().int().positive("Choose a sport"),
  locationId: z.number().int().positive().optional().nullable(),
  venueText: z
    .string()
    .trim()
    .max(120, "Venue name is too long")
    .optional()
    .nullable()
    .transform(function (v) {
      return v ? v : null;
    }),
});

export function toUtcInstant(date, time) {
  const local = date + "T" + time + ":00";
  const instant = fromZonedTime(local, TIME_ZONE);
  if (Number.isNaN(instant.getTime())) {
    throw new Error("Pick a valid date and time");
  }
  return instant;
}

export function toLocalParts(startsAt) {
  const value = startsAt instanceof Date ? startsAt : new Date(startsAt);
  if (Number.isNaN(value.getTime())) {
    throw new Error("Invalid game start time");
  }
  const zoned = toZonedTime(value, TIME_ZONE);
  return {
    date: format(zoned, "yyyy-MM-dd"),
    time: format(zoned, "HH:mm"),
  };
}

export function startOfLocalDay(startsAt) {
  const parts = toLocalParts(startsAt);
  return toUtcInstant(parts.date, "00:00");
}

export async function createGame(input, options) {
  const settings = options || {};

  const parsed = gameInputSchema.safeParse({
    opponent: input && input.opponent,
    date: input && input.date,
    time: input && input.time,
    isHome: Boolean(input && input.isHome),
    sportId: Number(input && input.sportId),
    locationId:
      input && input.locationId ? Number(input.locationId) : null,
    venueText: input && input.venueText,
  });

  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const data = parsed.data;

  const sport = await prisma.sport.findUnique({ where: { id: data.sportId } });
  if (!sport) throw new Error("That sport does not exist");
  if (settings.restrictToSportId && settings.restrictToSportId !== sport.id) {
    throw new Error("You can only add games for your own sport");
  }

  let locationId = null;
  let venueText = null;

  if (data.isHome) {
    if (data.locationId) {
      const location = await prisma.location.findUnique({
        where: { id: data.locationId },
      });
      if (!location) throw new Error("That location does not exist");
      locationId = location.id;
    } else if (data.venueText) {
      venueText = data.venueText;
    } else {
      throw new Error("Choose a location for a home game");
    }
  } else {
    if (!data.venueText) throw new Error("Enter the venue for an away game");
    venueText = data.venueText;
  }

  const startsAt = toUtcInstant(data.date, data.time);

  const positionSlots = normalizeSlots(input && input.positions);
  const staffSlots = normalizeSlots(input && input.staffRoles);

  if (positionSlots.length === 0 && !settings.allowNoPositions) {
    throw new Error("Choose at least one position");
  }

  await assertPositionsExist(positionSlots);
  await assertStaffRolesExist(staffSlots);

  const game = await prisma.game.create({
    data: {
      opponent: data.opponent,
      startsAt: startsAt,
      isHome: data.isHome,
      sportId: sport.id,
      locationId: locationId,
      venueText: venueText,
      needsPositions: Boolean(settings.needsPositions),
      positions: {
        create: expandSlots(positionSlots, "positionId"),
      },
      staff: {
        create: expandSlots(staffSlots, "staffRoleId"),
      },
    },
    include: {
      sport: true,
      location: true,
      positions: { include: { position: true } },
      staff: { include: { staffRole: true } },
    },
  });

  return game;
}

export function normalizeSlots(entries) {
  if (!Array.isArray(entries)) return [];

  const byId = new Map();

  for (const entry of entries) {
    const id = Number(entry && entry.id !== undefined ? entry.id : entry);
    if (!Number.isInteger(id) || id <= 0) continue;

    const rawCount =
      entry && entry.count !== undefined ? Number(entry.count) : 1;
    const count = Number.isInteger(rawCount) ? rawCount : 1;
    if (count < 1) continue;

    byId.set(id, Math.min(count, 20));
  }

  return Array.from(byId.entries()).map(function (pair) {
    return { id: pair[0], count: pair[1] };
  });
}

function expandSlots(slots, key) {
  const rows = [];
  for (const slot of slots) {
    for (let index = 0; index < slot.count; index += 1) {
      const row = { slotIndex: index };
      row[key] = slot.id;
      rows.push(row);
    }
  }
  return rows;
}

async function assertPositionsExist(slots) {
  if (slots.length === 0) return;
  const ids = slots.map(function (s) {
    return s.id;
  });
  const found = await prisma.position.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new Error("One of those positions no longer exists");
}

async function assertStaffRolesExist(slots) {
  if (slots.length === 0) return;
  const ids = slots.map(function (s) {
    return s.id;
  });
  const found = await prisma.staffRole.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new Error("One of those staff roles no longer exists");
}

export async function listGamesOnDate(date, sportId) {
  const dayStart = toUtcInstant(date, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

  const where = { startsAt: { gte: dayStart, lt: dayEnd } };
  if (sportId) where.sportId = Number(sportId);

  return prisma.game.findMany({
    where: where,
    orderBy: { startsAt: "asc" },
    include: { sport: true, location: true },
  });
}

export async function getGame(id) {
  const gameId = Number(id);
  if (!Number.isInteger(gameId) || gameId <= 0) return null;

  return prisma.game.findUnique({
    where: { id: gameId },
    include: {
      sport: true,
      location: true,
      positions: {
        include: { position: true, assignedStudent: true },
        orderBy: [{ positionId: "asc" }, { slotIndex: "asc" }],
      },
      staff: {
        include: { staffRole: true, assignedMember: true },
        orderBy: [{ staffRoleId: "asc" }, { slotIndex: "asc" }],
      },
    },
  });
}

export async function deleteGame(id) {
  const gameId = Number(id);
  const game = await prisma.game.findUnique({ where: { id: gameId } });
  if (!game) throw new Error("Game not found");

  await prisma.game.delete({ where: { id: gameId } });
  return { id: gameId, deleted: true };
}

export function venueLabel(game) {
  if (!game) return "";
  if (game.location && game.location.name) return game.location.name;
  return game.venueText || "";
}
