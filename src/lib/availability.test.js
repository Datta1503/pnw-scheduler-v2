import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: { findUnique: vi.fn() },
    availability: {
      upsert: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    availabilityPosition: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  setAvailability,
  getAvailability,
  listAvailabilityForUser,
  listAvailableStudentsForPosition,
  listRespondentsForGame,
  summarizePreferences,
} from "@/lib/availability";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.game.findUnique.mockResolvedValue({
    id: 1,
    positions: [{ positionId: 5 }, { positionId: 6 }, { positionId: 5 }],
  });
  prisma.availability.upsert.mockResolvedValue({ id: 50 });
  prisma.availability.findUnique.mockResolvedValue({ id: 50, positions: [] });
  prisma.availabilityPosition.deleteMany.mockResolvedValue({ count: 0 });
  prisma.availabilityPosition.createMany.mockResolvedValue({ count: 0 });
});

describe("setAvailability", () => {
  it("saves can-work with chosen positions", async () => {
    await setAvailability(1, 2, true, [5, 6]);

    expect(prisma.availability.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { gameId_userId: { gameId: 1, userId: 2 } },
      })
    );
    expect(prisma.availabilityPosition.createMany.mock.calls[0][0].data).toEqual(
      [
        { availabilityId: 50, positionId: 5 },
        { availabilityId: 50, positionId: 6 },
      ]
    );
  });

  it("collapses duplicate position picks", async () => {
    await setAvailability(1, 2, true, [5, 5, 6]);
    expect(
      prisma.availabilityPosition.createMany.mock.calls[0][0].data
    ).toHaveLength(2);
  });

  it("clears old picks before saving new ones", async () => {
    await setAvailability(1, 2, true, [5]);
    expect(prisma.availabilityPosition.deleteMany).toHaveBeenCalledWith({
      where: { availabilityId: 50 },
    });
  });

  it("requires at least one position when saying can work", async () => {
    await expect(setAvailability(1, 2, true, [])).rejects.toThrow(
      "at least one position"
    );
  });

  it("rejects a position the game does not need", async () => {
    await expect(setAvailability(1, 2, true, [99])).rejects.toThrow(
      "not needed for this game"
    );
  });

  it("saves cannot-work with no positions", async () => {
    await setAvailability(1, 2, false, [5]);

    expect(prisma.availability.upsert.mock.calls[0][0].update).toEqual({
      available: false,
    });
    expect(prisma.availabilityPosition.createMany).not.toHaveBeenCalled();
  });

  it("clears the record when passed null", async () => {
    const result = await setAvailability(1, 2, null);
    expect(result).toBeNull();
    expect(prisma.availability.deleteMany).toHaveBeenCalledWith({
      where: { gameId: 1, userId: 2 },
    });
    expect(prisma.availability.upsert).not.toHaveBeenCalled();
  });

  it("rejects an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    await expect(setAvailability(99, 2, true, [5])).rejects.toThrow(
      "Game not found"
    );
  });

  it("rejects a bad game id", async () => {
    await expect(setAvailability("abc", 2, true, [5])).rejects.toThrow(
      "Invalid game"
    );
  });

  it("rejects a bad user id", async () => {
    await expect(setAvailability(1, 0, true, [5])).rejects.toThrow(
      "Invalid user"
    );
  });

  it("ignores junk entries in the position list", async () => {
    await setAvailability(1, 2, true, [5, null, "6"]);
    expect(
      prisma.availabilityPosition.createMany.mock.calls[0][0].data
    ).toHaveLength(2);
  });
});

describe("getAvailability", () => {
  it("loads the record with positions", async () => {
    prisma.availability.findUnique.mockResolvedValue({ id: 50, positions: [] });
    await getAvailability(1, 2);
    expect(prisma.availability.findUnique).toHaveBeenCalledWith({
      where: { gameId_userId: { gameId: 1, userId: 2 } },
      include: { positions: { include: { position: true } } },
    });
  });

  it("returns null for junk ids", async () => {
    expect(await getAvailability("x", "y")).toBeNull();
  });
});

describe("listAvailabilityForUser", () => {
  it("scopes to the user", async () => {
    prisma.availability.findMany.mockResolvedValue([]);
    await listAvailabilityForUser(2);
    expect(prisma.availability.findMany.mock.calls[0][0].where).toEqual({
      userId: 2,
    });
  });

  it("returns empty for a bad id", async () => {
    expect(await listAvailabilityForUser(0)).toEqual([]);
  });
});

describe("listAvailableStudentsForPosition", () => {
  it("only returns active students who picked that position", async () => {
    prisma.availability.findMany.mockResolvedValue([
      { user: { id: 3, name: "Sam" } },
    ]);

    const students = await listAvailableStudentsForPosition(1, 5);

    const where = prisma.availability.findMany.mock.calls[0][0].where;
    expect(where.available).toBe(true);
    expect(where.user).toEqual({ role: "student", active: true });
    expect(where.positions).toEqual({ some: { positionId: 5 } });
    expect(students[0].name).toBe("Sam");
  });

  it("returns empty for junk ids", async () => {
    expect(await listAvailableStudentsForPosition("a", "b")).toEqual([]);
  });
});

describe("listRespondentsForGame", () => {
  it("loads everyone who responded", async () => {
    prisma.availability.findMany.mockResolvedValue([]);
    await listRespondentsForGame(1);
    expect(prisma.availability.findMany.mock.calls[0][0].where).toEqual({
      gameId: 1,
    });
  });
});

describe("summarizePreferences", () => {
  it("lists position names", () => {
    expect(
      summarizePreferences({
        positions: [
          { position: { name: "Greeter" } },
          { position: { name: "Ticket Taker" } },
        ],
      })
    ).toEqual(["Greeter", "Ticket Taker"]);
  });

  it("handles nothing", () => {
    expect(summarizePreferences(null)).toEqual([]);
  });
});
