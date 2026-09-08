import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: {
      findMany: vi.fn(),
      createManyAndReturn: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import { findExistingMatches, createGamesFromParsed } from "@/lib/import-games";
import { toUtcInstant } from "@/lib/games";

function parsed(overrides) {
  return {
    row: 2,
    opponent: "Parkside",
    date: "2026-11-14",
    time: "14:00",
    isHome: true,
    sportId: 1,
    locationId: 10,
    venueText: null,
    ...(overrides || {}),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.game.findMany.mockResolvedValue([]);
  prisma.game.createManyAndReturn.mockImplementation(async (args) =>
    args.data.map(function (item, index) {
      return { id: 100 + index };
    })
  );
});

describe("findExistingMatches", () => {
  it("returns empty for no input", async () => {
    expect((await findExistingMatches([])).size).toBe(0);
    expect(prisma.game.findMany).not.toHaveBeenCalled();
  });

  it("matches on time, sport, and opponent", async () => {
    prisma.game.findMany.mockResolvedValue([
      {
        id: 7,
        opponent: "Parkside",
        startsAt: toUtcInstant("2026-11-14", "14:00"),
        sportId: 1,
      },
    ]);

    const matches = await findExistingMatches([parsed()]);
    expect(matches.get(2)).toBe(7);
  });

  it("matches opponent case-insensitively", async () => {
    prisma.game.findMany.mockResolvedValue([
      {
        id: 7,
        opponent: "  parkside ",
        startsAt: toUtcInstant("2026-11-14", "14:00"),
        sportId: 1,
      },
    ]);

    expect((await findExistingMatches([parsed()])).get(2)).toBe(7);
  });

  it("does not match a different sport", async () => {
    prisma.game.findMany.mockResolvedValue([
      {
        id: 7,
        opponent: "Parkside",
        startsAt: toUtcInstant("2026-11-14", "14:00"),
        sportId: 2,
      },
    ]);

    expect((await findExistingMatches([parsed()])).size).toBe(0);
  });

  it("does not match a different time", async () => {
    prisma.game.findMany.mockResolvedValue([
      {
        id: 7,
        opponent: "Parkside",
        startsAt: toUtcInstant("2026-11-14", "19:00"),
        sportId: 1,
      },
    ]);

    expect((await findExistingMatches([parsed()])).size).toBe(0);
  });

  it("queries only the span the file covers", async () => {
    await findExistingMatches([
      parsed({ row: 2, date: "2026-11-14" }),
      parsed({ row: 3, date: "2026-12-01" }),
    ]);

    const where = prisma.game.findMany.mock.calls[0][0].where;
    expect(where.startsAt.gte.getTime()).toBeLessThan(
      where.startsAt.lte.getTime()
    );
  });
});

describe("createGamesFromParsed", () => {
  it("creates games flagged as needing positions", async () => {
    const result = await createGamesFromParsed([parsed()]);

    expect(result.created).toBe(1);
    expect(result.gameIds).toEqual([100]);

    const rows = prisma.game.createManyAndReturn.mock.calls[0][0].data;
    expect(rows[0].needsPositions).toBe(true);
    expect(rows[0].opponent).toBe("Parkside");
    expect(rows[0].locationId).toBe(10);
  });

  it("converts date and time to a real instant", async () => {
    await createGamesFromParsed([parsed()]);
    const rows = prisma.game.createManyAndReturn.mock.calls[0][0].data;
    expect(rows[0].startsAt instanceof Date).toBe(true);
    expect(rows[0].startsAt.getTime()).toBe(
      toUtcInstant("2026-11-14", "14:00").getTime()
    );
  });

  it("creates several games at once", async () => {
    const result = await createGamesFromParsed([
      parsed({ row: 2 }),
      parsed({ row: 3, opponent: "Calumet" }),
    ]);

    expect(result.created).toBe(2);
  });

  it("carries free-text venue for away games", async () => {
    await createGamesFromParsed([
      parsed({ isHome: false, locationId: null, venueText: "Parkside Arena" }),
    ]);

    const rows = prisma.game.createManyAndReturn.mock.calls[0][0].data;
    expect(rows[0].venueText).toBe("Parkside Arena");
    expect(rows[0].locationId).toBeNull();
  });

  it("returns zero for an empty list", async () => {
    const result = await createGamesFromParsed([]);
    expect(result).toEqual({ created: 0, skipped: 0, gameIds: [] });
    expect(prisma.game.createManyAndReturn).not.toHaveBeenCalled();
  });

  it("handles a non-array", async () => {
    expect((await createGamesFromParsed(null)).created).toBe(0);
  });

  it("skips games already in the database when asked", async () => {
    prisma.game.findMany.mockResolvedValue([
      {
        id: 7,
        opponent: "Parkside",
        startsAt: toUtcInstant("2026-11-14", "14:00"),
        sportId: 1,
      },
    ]);

    const result = await createGamesFromParsed(
      [parsed({ row: 2 }), parsed({ row: 3, opponent: "Calumet" })],
      { skipExisting: true }
    );

    expect(result.created).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it("does not check for existing games unless asked", async () => {
    await createGamesFromParsed([parsed()]);
    expect(prisma.game.findMany).not.toHaveBeenCalled();
  });

  it("returns zero created when everything is skipped", async () => {
    prisma.game.findMany.mockResolvedValue([
      {
        id: 7,
        opponent: "Parkside",
        startsAt: toUtcInstant("2026-11-14", "14:00"),
        sportId: 1,
      },
    ]);

    const result = await createGamesFromParsed([parsed()], {
      skipExisting: true,
    });

    expect(result).toEqual({ created: 0, skipped: 1, gameIds: [] });
    expect(prisma.game.createManyAndReturn).not.toHaveBeenCalled();
  });

  it("allows a coach uploading only their own sport", async () => {
    const result = await createGamesFromParsed([parsed({ sportId: 1 })], {
      restrictToSportId: 1,
    });

    expect(result.created).toBe(1);
  });

  it("blocks a coach whose file contains another sport", async () => {
    await expect(
      createGamesFromParsed(
        [parsed({ sportId: 1 }), parsed({ row: 3, sportId: 2 })],
        { restrictToSportId: 1 }
      )
    ).rejects.toThrow("do not coach");
  });
});
