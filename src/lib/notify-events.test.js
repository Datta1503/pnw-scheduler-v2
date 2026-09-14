import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: { findUnique: vi.fn(), findMany: vi.fn() },
    gamePosition: { findUnique: vi.fn() },
    user: { findMany: vi.fn(), findUnique: vi.fn() },
    availability: { findMany: vi.fn() },
    notification: { create: vi.fn(), createMany: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  notifyGameAdded,
  notifyScheduleUploaded,
  notifyAssigned,
  notifyUnassigned,
  notifyStaffingComplete,
  notifyWithdrawal,
} from "@/lib/notify-events";
import { toUtcInstant } from "@/lib/games";

const start = toUtcInstant("2026-11-14", "14:00");

function gameRow(overrides) {
  return {
    id: 1,
    opponent: "Parkside",
    startsAt: start,
    isHome: true,
    sport: { name: "MBB" },
    location: { name: "The Kube" },
    positions: [{ id: 10 }],
    ...(overrides || {}),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.notification.createMany.mockResolvedValue({ count: 0 });
  prisma.notification.create.mockImplementation(async (args) => ({
    id: 1,
    ...args.data,
  }));
  prisma.user.findMany.mockResolvedValue([{ id: 2 }, { id: 3 }]);
});

describe("notifyGameAdded", () => {
  it("notifies every active student", async () => {
    prisma.game.findUnique.mockResolvedValue(gameRow());

    const result = await notifyGameAdded(1);

    expect(result.created).toBe(2);
    expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({
      role: "student",
      active: true,
    });
  });

  it("includes the opponent, date, and venue", async () => {
    prisma.game.findUnique.mockResolvedValue(gameRow());
    await notifyGameAdded(1);

    const row = prisma.notification.createMany.mock.calls[0][0].data[0];
    expect(row.body).toContain("Parkside");
    expect(row.body).toContain("Nov 14");
    expect(row.body).toContain("The Kube");
    expect(row.url).toBe("/student/games");
  });

  it("skips a game with no positions", async () => {
    prisma.game.findUnique.mockResolvedValue(gameRow({ positions: [] }));

    const result = await notifyGameAdded(1);
    expect(result.created).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("skips an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    expect((await notifyGameAdded(99)).created).toBe(0);
  });
});

describe("notifyScheduleUploaded", () => {
  it("sends one summary for many games", async () => {
    prisma.game.findMany.mockResolvedValue([
      gameRow({ id: 1 }),
      gameRow({ id: 2, opponent: "Calumet" }),
    ]);

    const result = await notifyScheduleUploaded([1, 2]);

    expect(result.created).toBe(2);
    const row = prisma.notification.createMany.mock.calls[0][0].data[0];
    expect(row.title).toBe("2 new games posted");
  });

  it("names the sport when they all share one", async () => {
    prisma.game.findMany.mockResolvedValue([gameRow(), gameRow({ id: 2 })]);
    await notifyScheduleUploaded([1, 2]);

    const row = prisma.notification.createMany.mock.calls[0][0].data[0];
    expect(row.body).toContain("MBB");
  });

  it("does nothing for an empty list", async () => {
    expect((await notifyScheduleUploaded([])).created).toBe(0);
    expect(prisma.game.findMany).not.toHaveBeenCalled();
  });
});

describe("notifyAssigned", () => {
  it("notifies only the assigned student with report time", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue({
      id: 10,
      assignedStudentId: 2,
      position: { name: "Greeter", reportOffsetMinutes: 60 },
      game: gameRow(),
    });

    const note = await notifyAssigned(10);

    expect(note.userId).toBe(2);
    expect(note.title).toBe("You have been assigned");
    expect(note.body).toContain("Greeter");
    expect(note.body).toContain("1:00 PM");
    expect(note.body).toContain("The Kube");
    expect(note.url).toBe("/student/assigned");
  });

  it("does nothing when the slot is empty", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue({
      id: 10,
      assignedStudentId: null,
      position: { name: "Greeter", reportOffsetMinutes: 60 },
      game: gameRow(),
    });

    expect(await notifyAssigned(10)).toBeNull();
  });

  it("does nothing for an unknown slot", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue(null);
    expect(await notifyAssigned(99)).toBeNull();
  });
});

describe("notifyUnassigned", () => {
  it("tells the student they are off the game", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue({
      id: 10,
      position: { name: "Greeter" },
      game: gameRow(),
    });

    const note = await notifyUnassigned(10, 2);
    expect(note.userId).toBe(2);
    expect(note.body).toContain("no longer working Greeter");
  });

  it("does nothing without a student", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue({
      id: 10,
      position: { name: "Greeter" },
      game: gameRow(),
    });

    expect(await notifyUnassigned(10, null)).toBeNull();
  });
});

describe("notifyStaffingComplete", () => {
  it("notifies only those who signed up but were not assigned", async () => {
    prisma.game.findUnique.mockResolvedValue(
      gameRow({
        positions: [{ assignedStudentId: 2 }, { assignedStudentId: null }],
      })
    );
    prisma.availability.findMany.mockResolvedValue([
      { userId: 2 },
      { userId: 3 },
      { userId: 4 },
    ]);

    const result = await notifyStaffingComplete(1);

    expect(result.userIds).toEqual([3, 4]);
    const row = prisma.notification.createMany.mock.calls[0][0].data[0];
    expect(row.title).toBe("Not selected this time");
    expect(row.body).toContain("look out for future games");
  });

  it("does nothing when everyone who signed up was assigned", async () => {
    prisma.game.findUnique.mockResolvedValue(
      gameRow({ positions: [{ assignedStudentId: 2 }] })
    );
    prisma.availability.findMany.mockResolvedValue([{ userId: 2 }]);

    const result = await notifyStaffingComplete(1);
    expect(result.created).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("only considers available students", async () => {
    prisma.game.findUnique.mockResolvedValue(gameRow({ positions: [] }));
    prisma.availability.findMany.mockResolvedValue([]);

    await notifyStaffingComplete(1);
    expect(prisma.availability.findMany.mock.calls[0][0].where.available).toBe(
      true
    );
  });

  it("does nothing for an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    expect((await notifyStaffingComplete(99)).created).toBe(0);
  });
});

describe("notifyWithdrawal", () => {
  it("notifies admins with the student name and position", async () => {
    prisma.game.findUnique.mockResolvedValue(gameRow());
    prisma.user.findUnique.mockResolvedValue({ name: "Sam Rivera" });
    prisma.user.findMany.mockResolvedValue([{ id: 1 }]);

    const result = await notifyWithdrawal(1, 2, "Greeter");

    expect(result.userIds).toEqual([1]);
    const row = prisma.notification.createMany.mock.calls[0][0].data[0];
    expect(row.body).toContain("Sam Rivera");
    expect(row.body).toContain("Greeter");
    expect(row.url).toBe("/admin/games/1");
  });

  it("only notifies active admins", async () => {
    prisma.game.findUnique.mockResolvedValue(gameRow());
    prisma.user.findUnique.mockResolvedValue({ name: "Sam" });
    prisma.user.findMany.mockResolvedValue([{ id: 1 }]);

    await notifyWithdrawal(1, 2, "Greeter");
    expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({
      role: "admin",
      active: true,
    });
  });

  it("does nothing for an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    expect((await notifyWithdrawal(99, 2, "Greeter")).created).toBe(0);
  });
});
