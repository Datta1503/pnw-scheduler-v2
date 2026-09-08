import { prisma } from "@/lib/db";
import { toUtcInstant } from "@/lib/games";

export async function findExistingMatches(parsedGames) {
  const list = Array.isArray(parsedGames) ? parsedGames : [];
  if (list.length === 0) return new Map();

  const instants = list.map(function (game) {
    return toUtcInstant(game.date, game.time);
  });

  const times = instants.map(function (instant) {
    return instant.getTime();
  });

  const earliest = new Date(Math.min.apply(null, times));
  const latest = new Date(Math.max.apply(null, times));

  const existing = await prisma.game.findMany({
    where: { startsAt: { gte: earliest, lte: latest } },
    select: { id: true, opponent: true, startsAt: true, sportId: true },
  });

  const index = new Map();
  for (const game of existing) {
    const key =
      game.startsAt.getTime() +
      "|" +
      game.sportId +
      "|" +
      game.opponent.trim().toLowerCase();
    index.set(key, game.id);
  }

  const matches = new Map();

  list.forEach(function (game, position) {
    const key =
      instants[position].getTime() +
      "|" +
      game.sportId +
      "|" +
      game.opponent.trim().toLowerCase();
    if (index.has(key)) matches.set(game.row, index.get(key));
  });

  return matches;
}

export async function createGamesFromParsed(parsedGames, options) {
  const settings = options || {};
  const list = Array.isArray(parsedGames) ? parsedGames : [];

  if (list.length === 0) {
    return { created: 0, skipped: 0, gameIds: [] };
  }

  const allowed = settings.restrictToSportId
    ? list.filter(function (game) {
        return game.sportId === settings.restrictToSportId;
      })
    : list;

  if (settings.restrictToSportId && allowed.length !== list.length) {
    throw new Error("The file contains games for a sport you do not coach");
  }

  const existing = settings.skipExisting
    ? await findExistingMatches(allowed)
    : new Map();

  const rows = [];
  let skipped = 0;

  for (const game of allowed) {
    if (existing.has(game.row)) {
      skipped += 1;
      continue;
    }

    rows.push({
      opponent: game.opponent,
      startsAt: toUtcInstant(game.date, game.time),
      isHome: game.isHome,
      sportId: game.sportId,
      locationId: game.locationId,
      venueText: game.venueText,
      needsPositions: true,
    });
  }

  if (rows.length === 0) {
    return { created: 0, skipped: skipped, gameIds: [] };
  }

  const result = await prisma.game.createManyAndReturn({
    data: rows,
    select: { id: true },
  });

  return {
    created: result.length,
    skipped: skipped,
    gameIds: result.map(function (game) {
      return game.id;
    }),
  };
}
