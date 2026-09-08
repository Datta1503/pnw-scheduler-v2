import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    gamePosition: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    game: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    availability: { findUnique: vi.fn(), findMany: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  overlaps,
  findConflicts,
  assignStudent,
  unassignStudent,
  getGameStaffing,
  GAME_LENGTH_MINUTES,
} from "@/lib/assignments";
import { toUtcInstant } from "@/lib/games";

const gameStart = toUtcInstant("2026-11-14", "14:00");

function slotRow(overrides) {
  return {
    id: 10,
    gameId: 1,
    positionId: 5,
    slotIndex: 0,
    assignedStudentId: null,
    position: { id: 5, name: "Greeter", reportOffsetMinutes: 60 },
    game: { id: 1, startsAt: gameStart },
    ...(overrides || {}),
  };
}

function studentRow(overrides) {
  return {
    id: 2,
    name: "Sam Rivera",
    role: "student",
    active: true,
    ...(overrides || {}),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.gamePosition.findUnique.mockResolvedValue(slotRow());
  prisma.user.findUnique.mockResolvedValue(studentRow());
  prisma.availability.findUnique.mockResolvedValue({
    id: 50,
    available: true,
    positions: [{ positionId: 5 }],
  });
  prisma.gamePosition.findFirst.mockResolvedValue(null);
  prisma.gamePosition.findMany.mockResolvedValue([]);
  prisma.gamePosition.update.mockImplementation(async (args) => ({
    id: args.where.id,
    ...args.data,
  }));
});

describe("overlaps", () => {
  it("is true for identical starts", () => {
    expect(
      overlaps({ startsAt: gameStart }, { startsAt: gameStart })
    ).toBe(true);
  });

  it("is true two hours apart", () => {
    expect(
      overlaps(
        { startsAt: gameStart },
        { startsAt: toUtcInstant("2026-11-14", "16:00") }
      )
    ).toBe(true);
  });

  it("is false four hours apart", () => {
    expect(
      overlaps(
        { startsAt: gameStart },
        { startsAt: toUtcInstant("2026-11-14", "18:00") }
      )
    ).toBe(false);
  });

  it("is false on different days", () => {
    expect(
      overlaps(
        { startsAt: gameStart },
        { startsAt: toUtcInstant("2026-11-15", "14:00") }
      )
    ).toBe(false);
  });
});

describe("findConflicts", () => {
  it("returns overlapping assignments", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      {
        assignedStudentId: 2,
        position: { name: "Ticket Taker" },
        game: {
          id: 9,
          opponent: "Calumet",
          startsAt: toUtcInstant("2026-11-14", "15:00"),
          location: { name: "The Kube" },
        },
      },
    ]);

    const conflicts = await findConflicts(2, { id: 1, startsAt: gameStart });
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].opponent).toBe("Calumet");
    expect(conflicts[0].position).toBe("Ticket Taker");
  });

  it("filters out non-overlapping games in the window", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      {
        assignedStudentId: 2,
        position: { name: "Greeter" },
        game: {
          id: 9,
          opponent: "Calumet",
          startsAt: toUtcInstant("2026-11-14", "19:00"),
          location: null,
        },
      },
    ]);

    expect(await findConflicts(2, { id: 1, startsAt: gameStart })).toEqual([]);
  });

  it("returns empty when nothing is assigned", async () => {
    expect(await findConflicts(2, { id: 1, startsAt: gameStart })).toEqual([]);
  });
});

describe("assignStudent", () => {
  it("assigns a valid student", async () => {
    const result = await assignStudent(10, 2);
    expect(result.slot.assignedStudentId).toBe(2);
    expect(result.warnings).toEqual([]);
  });

  it("clears the slot when passed null", async () => {
    const result = await assignStudent(10, null);
    expect(result.slot.assignedStudentId).toBeNull();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("clears the slot when passed an empty string", async () => {
    const result = await assignStudent(10, "");
    expect(result.slot.assignedStudentId).toBeNull();
  });

  it("rejects an unknown slot", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue(null);
    await expect(assignStudent(99, 2)).rejects.toThrow("no longer exists");
  });

  it("rejects a bad slot id", async () => {
    await expect(assignStudent("abc", 2)).rejects.toThrow("Invalid slot");
  });

  it("rejects an unknown student", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(assignStudent(10, 99)).rejects.toThrow("Student not found");
  });

  it("rejects a coach", async () => {
    prisma.user.findUnique.mockResolvedValue(studentRow({ role: "coach" }));
    await expect(assignStudent(10, 2)).rejects.toThrow("Only students");
  });

  it("rejects a deactivated student", async () => {
    prisma.user.findUnique.mockResolvedValue(studentRow({ active: false }));
    await expect(assignStudent(10, 2)).rejects.toThrow("deactivated");
  });

  it("rejects a student who never responded", async () => {
    prisma.availability.findUnique.mockResolvedValue(null);
    await expect(assignStudent(10, 2)).rejects.toThrow("has not said they can work");
  });

  it("rejects a student who said no", async () => {
    prisma.availability.findUnique.mockResolvedValue({
      id: 50,
      available: false,
      positions: [],
    });
    await expect(assignStudent(10, 2)).rejects.toThrow("has not said they can work");
  });

  it("rejects a student who did not pick that position", async () => {
    prisma.availability.findUnique.mockResolvedValue({
      id: 50,
      available: true,
      positions: [{ positionId: 6 }],
    });
    await expect(assignStudent(10, 2)).rejects.toThrow("did not choose Greeter");
  });

  it("rejects a second slot at the same game", async () => {
    prisma.gamePosition.findFirst.mockResolvedValue({
      id: 11,
      position: { name: "Concessions" },
    });
    await expect(assignStudent(10, 2)).rejects.toThrow(
      "already working Concessions"
    );
  });

  it("warns but allows an overlapping game", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      {
        assignedStudentId: 2,
        position: { name: "Ticket Taker" },
        game: {
          id: 9,
          opponent: "Calumet",
          startsAt: toUtcInstant("2026-11-14", "15:00"),
          location: null,
        },
      },
    ]);

    const result = await assignStudent(10, 2);
    expect(result.slot.assignedStudentId).toBe(2);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("Calumet");
  });
});

describe("unassignStudent", () => {
  it("clears the slot", async () => {
    const result = await unassignStudent(10);
    expect(result.slot.assignedStudentId).toBeNull();
  });
});

describe("getGameStaffing", () => {
  beforeEach(() => {
    prisma.game.findUnique.mockResolvedValue({
      id: 1,
      opponent: "Parkside",
      startsAt: gameStart,
      isHome: true,
      sport: { name: "MBB", color: "blue" },
      location: { name: "The Kube" },
      positions: [
        {
          id: 10,
          positionId: 5,
          slotIndex: 0,
          assignedStudentId: null,
          assignedStudent: null,
          position: { id: 5, name: "Greeter", reportOffsetMinutes: 60 },
        },
        {
          id: 11,
          positionId: 6,
          slotIndex: 0,
          assignedStudentId: null,
          assignedStudent: null,
          position: { id: 6, name: "Concessions", reportOffsetMinutes: 30 },
        },
      ],
      staff: [
        {
          id: 20,
          staffRoleId: 3,
          slotIndex: 0,
          assignedMemberId: null,
          assignedMember: null,
          staffRole: { id: 3, name: "Security" },
        },
      ],
    });

    prisma.availability.findMany.mockResolvedValue([
      {
        user: { id: 2, name: "Sam" },
        positions: [{ positionId: 5 }],
      },
      {
        user: { id: 3, name: "Alex" },
        positions: [{ positionId: 5 }, { positionId: 6 }],
      },
    ]);
  });

  it("returns null for an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    expect(await getGameStaffing(99)).toBeNull();
  });

  it("returns null for a bad id", async () => {
    expect(await getGameStaffing("abc")).toBeNull();
  });

  it("pools only students who picked that position", async () => {
    const staffing = await getGameStaffing(1);

    const greeter = staffing.positions[0];
    const concessions = staffing.positions[1];

    expect(greeter.pool.map((p) => p.name)).toEqual(["Sam", "Alex"]);
    expect(concessions.pool.map((p) => p.name)).toEqual(["Alex"]);
  });

  it("computes a report time per slot", async () => {
    const staffing = await getGameStaffing(1);
    expect(staffing.positions[0].reportTime).toBe("1:00 PM");
    expect(staffing.positions[1].reportTime).toBe("1:30 PM");
  });

  it("flags a student already assigned elsewhere on this game", async () => {
    prisma.game.findUnique.mockResolvedValue({
      id: 1,
      opponent: "Parkside",
      startsAt: gameStart,
      isHome: true,
      sport: { name: "MBB", color: "blue" },
      location: null,
      positions: [
        {
          id: 10,
          positionId: 5,
          slotIndex: 0,
          assignedStudentId: null,
          assignedStudent: null,
          position: { id: 5, name: "Greeter", reportOffsetMinutes: 60 },
        },
        {
          id: 11,
          positionId: 5,
          slotIndex: 1,
          assignedStudentId: 2,
          assignedStudent: { id: 2, name: "Sam" },
          position: { id: 5, name: "Greeter", reportOffsetMinutes: 60 },
        },
      ],
      staff: [],
    });

    const staffing = await getGameStaffing(1);
    const openSlot = staffing.positions[0];
    const sam = openSlot.pool.find((p) => p.name === "Sam");

    expect(sam.assignedElsewhereHere).toBe(true);
  });

  it("flags a student with an overlapping game", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      {
        assignedStudentId: 3,
        game: { id: 9, startsAt: toUtcInstant("2026-11-14", "15:00") },
      },
    ]);

    const staffing = await getGameStaffing(1);
    const alex = staffing.positions[0].pool.find((p) => p.name === "Alex");

    expect(alex.conflict).toBe(true);
  });

  it("returns staff slots", async () => {
    const staffing = await getGameStaffing(1);
    expect(staffing.staff).toHaveLength(1);
    expect(staffing.staff[0].staffRoleName).toBe("Security");
  });

  it("summarizes the game", async () => {
    const staffing = await getGameStaffing(1);
    expect(staffing.game.opponent).toBe("Parkside");
    expect(staffing.game.time).toBe("2:00 PM");
    expect(staffing.respondedCount).toBe(2);
  });
});

describe("GAME_LENGTH_MINUTES", () => {
  it("is three hours", () => {
    expect(GAME_LENGTH_MINUTES).toBe(180);
  });
});
