import { prisma } from "@/lib/db";
import { gameInputSchema, toUtcInstant, toLocalParts } from "@/lib/games";

export async function getGameForEdit(gameId, user) {
  const gid = Number(gameId);
  if (!Number.isInteger(gid) || gid <= 0) return null;

  const game = await prisma.game.findUnique({
    where: { id: gid },
    include: {
      sport: true,
      location: true,
      positions: { select: { id: true, assignedStudentId: true } },
      availability: { select: { id: true, available: true } },
    },
  });

  if (!game) return null;

  const canEdit =
    user.role === "admin" ||
    (user.role === "coach" && user.sportId === game.sportId);

  const parts = toLocalParts(game.startsAt);

  return {
    id: game.id,
    opponent: game.opponent,
    date: parts.date,
    time: parts.time,
    isHome: game.isHome,
    sportId: game.sportId,
    sportName: game.sport ? game.sport.name : "",
    sportColor: game.sport ? game.sport.color : "slate",
    locationId: game.locationId,
    venueText: game.venueText,
    canEdit: canEdit,
    canChangeSport: user.role === "admin",
    respondedCount: game.availability.length,
    availableCount: game.availability.filter(function (row) {
      return row.available;
    }).length,
    assignedCount: game.positions.filter(function (slot) {
      return slot.assignedStudentId;
    }).length,
  };
}

export async function updateGame(gameId, input, user) {
  const gid = Number(gameId);

  const game = await prisma.game.findUnique({
    where: { id: gid },
    include: { positions: { select: { assignedStudentId: true } } },
  });
  if (!game) throw new Error("Game not found");

  if (user.role === "coach" && user.sportId !== game.sportId) {
    throw new Error("You can only edit games for your own sport");
  }
  if (user.role !== "admin" && user.role !== "coach") {
    throw new Error("You cannot edit games");
  }

  const requestedSportId =
    user.role === "admin" && input && input.sportId
      ? Number(input.sportId)
      : game.sportId;

  const parsed = gameInputSchema.safeParse({
    opponent: input && input.opponent,
    date: input && input.date,
    time: input && input.time,
    isHome: Boolean(input && input.isHome),
    sportId: requestedSportId,
    locationId: input && input.locationId ? Number(input.locationId) : null,
    venueText: input && input.venueText,
  });

  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const data = parsed.data;

  if (data.sportId !== game.sportId) {
    const assigned = game.positions.filter(function (slot) {
      return slot.assignedStudentId;
    }).length;

    if (assigned > 0) {
      throw new Error(
        "Unassign everyone before changing the sport of this game"
      );
    }

    const sport = await prisma.sport.findUnique({
      where: { id: data.sportId },
    });
    if (!sport) throw new Error("That sport does not exist");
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
  const timeChanged = startsAt.getTime() !== game.startsAt.getTime();

  const updated = await prisma.game.update({
    where: { id: gid },
    data: {
      opponent: data.opponent,
      startsAt: startsAt,
      isHome: data.isHome,
      sportId: data.sportId,
      locationId: locationId,
      venueText: venueText,
    },
    include: { sport: true, location: true },
  });

  return { game: updated, timeChanged: timeChanged };
}
