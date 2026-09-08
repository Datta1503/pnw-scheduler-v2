import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    availability: { findUnique: vi.fn(), findMany: vi.fn() },
    gamePosition: { findMany: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import { canSeeCrew, getCrewForGame, getCrewMap } from "@/lib/crew";
import { toUtcInstant } from "@/lib/games";

const start = toUtcInstant("2026-11-14", "14:00");

function slot(id, studentId, name, positionName, offset) {
  return {
    id: id,
    position: { name: positionName, reportOffsetMinutes: offset },
    assignedStudent: { id: studentId, name: name },
    game: { id: 1, startsAt: start },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("canSeeCrew", () => {
  it("allows a student who said they can work", async () => {
    prisma.availability.findUnique.mockResolvedValue({ available: true });
    expect(await canSeeCrew(1, 2)).toBe(true);
  });

  it("blocks a student who said they cannot work", async () => {
    prisma.availability.findUnique.mockResolvedValue({ available: false });
    expect(await canSeeCrew(1, 2)).toBe(false);
  });

  it("blocks a student who never responded", async () => {
    prisma.availability.findUnique.mockResolvedValue(null);
    expect(await canSeeCrew(1, 2)).toBe(false);
  });

  it("blocks junk ids", async () => {
    expect(await canSeeCrew("a", "b")).toBe(false);
  });
});

describe("getCrewForGame", () => {
  it("returns assigned students with positions and report times", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      slot(10, 2, "Sam", "Greeter", 60),
      slot(11, 3, "Alex", "Manager", 90),
    ]);

    const crew = await getCrewForGame(1, 2);

    expect(crew).toHaveLength(2);
    expect(crew[0].name).toBe("Sam");
    expect(crew[0].reportTime).toBe("1:00 PM");
    expect(crew[1].reportTime).toBe("12:30 PM");
  });

  it("flags the viewer", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      slot(10, 2, "Sam", "Greeter", 60),
      slot(11, 3, "Alex", "Manager", 90),
    ]);

    const crew = await getCrewForGame(1, 3);
    expect(crew[0].isYou).toBe(false);
    expect(crew[1].isYou).toBe(true);
  });

  it("only queries filled slots", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([]);
    await getCrewForGame(1, 2);
    expect(prisma.gamePosition.findMany.mock.calls[0][0].where).toEqual({
      gameId: 1,
      assignedStudentId: { not: null },
    });
  });

  it("returns empty for a bad id", async () => {
    expect(await getCrewForGame("abc", 2)).toEqual([]);
  });
});

describe("getCrewMap", () => {
  it("returns empty when the student signed up for nothing", async () => {
    prisma.availability.findMany.mockResolvedValue([]);
    const map = await getCrewMap([1, 2], 5);
    expect(map.size).toBe(0);
    expect(prisma.gamePosition.findMany).not.toHaveBeenCalled();
  });

  it("only includes games the student signed up for", async () => {
    prisma.availability.findMany.mockResolvedValue([{ gameId: 1 }]);
    prisma.gamePosition.findMany.mockResolvedValue([
      slot(10, 2, "Sam", "Greeter", 60),
    ]);

    await getCrewMap([1, 2, 3], 2);

    const where = prisma.gamePosition.findMany.mock.calls[0][0].where;
    expect(where.gameId).toEqual({ in: [1] });
  });

  it("groups crew by game id", async () => {
    prisma.availability.findMany.mockResolvedValue([{ gameId: 1 }]);
    prisma.gamePosition.findMany.mockResolvedValue([
      slot(10, 2, "Sam", "Greeter", 60),
      slot(11, 3, "Alex", "Manager", 90),
    ]);

    const map = await getCrewMap([1], 2);
    expect(map.get(1)).toHaveLength(2);
    expect(map.get(1)[0].isYou).toBe(true);
  });

  it("ignores junk ids", async () => {
    const map = await getCrewMap(["x", 0, null], 2);
    expect(map.size).toBe(0);
  });

  it("handles a non-array", async () => {
    expect((await getCrewMap(null, 2)).size).toBe(0);
  });
});
