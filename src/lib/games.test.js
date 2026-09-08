import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
    },
    sport: { findUnique: vi.fn() },
    location: { findUnique: vi.fn() },
    position: { count: vi.fn() },
    staffRole: { count: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  toUtcInstant,
  toLocalParts,
  normalizeSlots,
  createGame,
  listGamesOnDate,
  getGame,
  deleteGame,
  venueLabel,
} from "@/lib/games";
import { formatTime, formatDate } from "@/lib/report-time";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.sport.findUnique.mockResolvedValue({ id: 1, name: "MBB" });
  prisma.location.findUnique.mockResolvedValue({ id: 2, name: "The Kube" });
  prisma.position.count.mockResolvedValue(1);
  prisma.staffRole.count.mockResolvedValue(1);
  prisma.game.create.mockImplementation(async (args) => {
    return { id: 1, ...args.data };
  });
});

const basic = {
  opponent: "Wisconsin-Parkside",
  date: "2026-11-14",
  time: "14:00",
  isHome: true,
  sportId: 1,
  locationId: 2,
  positions: [{ id: 5, count: 1 }],
};

describe("toUtcInstant", () => {
  it("treats input as Central time", () => {
    const instant = toUtcInstant("2026-11-14", "14:00");
    expect(formatTime(instant)).toBe("2:00 PM");
  });

  it("handles a summer date across the DST change", () => {
    const instant = toUtcInstant("2026-07-14", "14:00");
    expect(formatTime(instant)).toBe("2:00 PM");
  });

  it("handles midnight", () => {
    const instant = toUtcInstant("2026-11-14", "00:00");
    expect(formatTime(instant)).toBe("12:00 AM");
    expect(formatDate(instant)).toContain("Nov 14");
  });
});

describe("toLocalParts", () => {
  it("round-trips a date and time", () => {
    const instant = toUtcInstant("2026-11-14", "19:30");
    expect(toLocalParts(instant)).toEqual({
      date: "2026-11-14",
      time: "19:30",
    });
  });

  it("uses the Central day for a late game", () => {
    const instant = toUtcInstant("2026-11-14", "22:00");
    expect(toLocalParts(instant).date).toBe("2026-11-14");
  });

  it("throws on junk", () => {
    expect(() => toLocalParts("nope")).toThrow("Invalid game");
  });
});

describe("normalizeSlots", () => {
  it("accepts bare ids as one slot each", () => {
    expect(normalizeSlots([3, 4])).toEqual([
      { id: 3, count: 1 },
      { id: 4, count: 1 },
    ]);
  });

  it("accepts objects with counts", () => {
    expect(normalizeSlots([{ id: 3, count: 2 }])).toEqual([
      { id: 3, count: 2 },
    ]);
  });

  it("collapses duplicate ids", () => {
    expect(normalizeSlots([{ id: 3, count: 1 }, { id: 3, count: 4 }])).toEqual([
      { id: 3, count: 4 },
    ]);
  });

  it("drops invalid ids and counts", () => {
    expect(normalizeSlots([{ id: 0, count: 2 }, { id: 3, count: 0 }])).toEqual(
      []
    );
  });

  it("caps a count at 20", () => {
    expect(normalizeSlots([{ id: 3, count: 99 }])).toEqual([
      { id: 3, count: 20 },
    ]);
  });

  it("returns empty for non-arrays", () => {
    expect(normalizeSlots(null)).toEqual([]);
  });
});

describe("createGame", () => {
  it("creates a home game with a catalog location", async () => {
    const game = await createGame(basic);
    expect(game.opponent).toBe("Wisconsin-Parkside");
    expect(game.isHome).toBe(true);
    expect(game.locationId).toBe(2);
    expect(game.venueText).toBeNull();
  });

  it("stores the start time as a real instant", async () => {
    const game = await createGame(basic);
    expect(game.startsAt instanceof Date).toBe(true);
    expect(formatTime(game.startsAt)).toBe("2:00 PM");
  });

  it("creates one slot row per requested count", async () => {
    await createGame({
      ...basic,
      positions: [{ id: 5, count: 3 }],
    });

    const rows = prisma.game.create.mock.calls[0][0].data.positions.create;
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.slotIndex)).toEqual([0, 1, 2]);
    expect(rows.every((r) => r.positionId === 5)).toBe(true);
  });

  it("creates staff slot rows too", async () => {
    await createGame({
      ...basic,
      staffRoles: [{ id: 7, count: 2 }],
    });

    const rows = prisma.game.create.mock.calls[0][0].data.staff.create;
    expect(rows).toHaveLength(2);
    expect(rows[1]).toEqual({ slotIndex: 1, staffRoleId: 7 });
  });

  it("accepts a home game with free-text venue instead of a catalog location", async () => {
    const game = await createGame({
      ...basic,
      locationId: null,
      venueText: "Practice Gym",
    });
    expect(game.locationId).toBeNull();
    expect(game.venueText).toBe("Practice Gym");
  });

  it("requires a venue for a home game", async () => {
    await expect(
      createGame({ ...basic, locationId: null, venueText: null })
    ).rejects.toThrow("Choose a location");
  });

  it("requires free-text venue for an away game", async () => {
    await expect(
      createGame({ ...basic, isHome: false, locationId: 2, venueText: null })
    ).rejects.toThrow("Enter the venue");
  });

  it("ignores the catalog location on an away game", async () => {
    const game = await createGame({
      ...basic,
      isHome: false,
      locationId: 2,
      venueText: "Parkside Arena",
    });
    expect(game.locationId).toBeNull();
    expect(game.venueText).toBe("Parkside Arena");
  });

  it("requires at least one position", async () => {
    await expect(
      createGame({ ...basic, positions: [] })
    ).rejects.toThrow("at least one position");
  });

  it("requires an opponent", async () => {
    await expect(
      createGame({ ...basic, opponent: "  " })
    ).rejects.toThrow("Opponent is required");
  });

  it("rejects a malformed date", async () => {
    await expect(
      createGame({ ...basic, date: "11/14/2026" })
    ).rejects.toThrow("valid date");
  });

  it("rejects a malformed time", async () => {
    await expect(createGame({ ...basic, time: "2pm" })).rejects.toThrow(
      "valid time"
    );
  });

  it("rejects an unknown sport", async () => {
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(createGame(basic)).rejects.toThrow("sport does not exist");
  });

  it("rejects an unknown location", async () => {
    prisma.location.findUnique.mockResolvedValue(null);
    await expect(createGame(basic)).rejects.toThrow("location does not exist");
  });

  it("rejects a position that no longer exists", async () => {
    prisma.position.count.mockResolvedValue(0);
    await expect(createGame(basic)).rejects.toThrow("no longer exists");
  });

  it("blocks a coach adding a game for another sport", async () => {
    await expect(
      createGame(basic, { restrictToSportId: 9 })
    ).rejects.toThrow("your own sport");
  });

  it("allows a coach adding a game for their own sport", async () => {
    const game = await createGame(basic, {
      restrictToSportId: 1,
      needsPositions: true,
    });
    expect(game.needsPositions).toBe(true);
  });

  it("defaults needsPositions to false for admin", async () => {
    const game = await createGame(basic);
    expect(game.needsPositions).toBe(false);
  });
});

describe("listGamesOnDate", () => {
  it("queries a 24 hour Central window", async () => {
    prisma.game.findMany.mockResolvedValue([]);
    await listGamesOnDate("2026-11-14");

    const where = prisma.game.findMany.mock.calls[0][0].where;
    const span = where.startsAt.lt.getTime() - where.startsAt.gte.getTime();
    expect(span).toBe(24 * 60 * 60 * 1000);
  });

  it("can filter by sport", async () => {
    prisma.game.findMany.mockResolvedValue([]);
    await listGamesOnDate("2026-11-14", 3);
    expect(prisma.game.findMany.mock.calls[0][0].where.sportId).toBe(3);
  });
});

describe("getGame", () => {
  it("returns null for a bad id", async () => {
    expect(await getGame("abc")).toBeNull();
    expect(prisma.game.findUnique).not.toHaveBeenCalled();
  });

  it("loads slots ordered by index", async () => {
    prisma.game.findUnique.mockResolvedValue({ id: 1 });
    await getGame(1);
    const include = prisma.game.findUnique.mock.calls[0][0].include;
    expect(include.positions.orderBy).toEqual([
      { positionId: "asc" },
      { slotIndex: "asc" },
    ]);
  });
});

describe("deleteGame", () => {
  it("deletes", async () => {
    prisma.game.findUnique.mockResolvedValue({ id: 4 });
    prisma.game.delete.mockResolvedValue({ id: 4 });
    expect(await deleteGame(4)).toEqual({ id: 4, deleted: true });
  });

  it("rejects an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    await expect(deleteGame(99)).rejects.toThrow("not found");
  });
});

describe("venueLabel", () => {
  it("prefers the catalog location", () => {
    expect(
      venueLabel({ location: { name: "The Kube" }, venueText: "Other" })
    ).toBe("The Kube");
  });

  it("falls back to free text", () => {
    expect(venueLabel({ location: null, venueText: "Parkside Arena" })).toBe(
      "Parkside Arena"
    );
  });

  it("handles nothing", () => {
    expect(venueLabel(null)).toBe("");
  });
});
