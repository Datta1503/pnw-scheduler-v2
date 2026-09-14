import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    gamePosition: { findMany: vi.fn() },
    reminderLog: { findMany: vi.fn(), create: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  DAY_AHEAD_MINUTES,
  HOUR_AHEAD_MINUTES,
  WINDOW_MINUTES,
  windowFor,
  buildDayMessage,
  buildHourMessage,
  findDueSlots,
  recordSent,
} from "@/lib/reminders";
import { toUtcInstant } from "@/lib/games";

const now = toUtcInstant("2026-11-13", "14:00");

function slotRow(overrides) {
  return {
    id: 10,
    gameId: 1,
    assignedStudentId: 2,
    position: { name: "Greeter", reportOffsetMinutes: 60 },
    assignedStudent: { id: 2, active: true },
    game: {
      id: 1,
      opponent: "Parkside",
      startsAt: toUtcInstant("2026-11-14", "14:00"),
      isHome: true,
      sport: { name: "MBB" },
      location: { name: "The Kube" },
    },
    ...(overrides || {}),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.gamePosition.findMany.mockResolvedValue([]);
  prisma.reminderLog.findMany.mockResolvedValue([]);
  prisma.reminderLog.create.mockResolvedValue({ id: 1 });
});

describe("constants", () => {
  it("looks a day and two hours ahead", () => {
    expect(DAY_AHEAD_MINUTES).toBe(1440);
    expect(HOUR_AHEAD_MINUTES).toBe(120);
    expect(WINDOW_MINUTES).toBe(20);
  });
});

describe("windowFor", () => {
  it("opens at the target time", () => {
    const range = windowFor(now, 120);
    expect(range.from.getTime()).toBe(now.getTime() + 120 * 60 * 1000);
  });

  it("is as wide as the window", () => {
    const range = windowFor(now, 120);
    const width = (range.to.getTime() - range.from.getTime()) / 60000;
    expect(width).toBe(WINDOW_MINUTES);
  });

  it("accepts a custom width", () => {
    const range = windowFor(now, 120, 5);
    const width = (range.to.getTime() - range.from.getTime()) / 60000;
    expect(width).toBe(5);
  });
});

describe("buildDayMessage", () => {
  it("names the position, opponent, and report time", () => {
    const message = buildDayMessage(slotRow());

    expect(message.title).toBe("You are working tomorrow");
    expect(message.body).toContain("Greeter");
    expect(message.body).toContain("Parkside");
    expect(message.body).toContain("1:00 PM");
    expect(message.body).toContain("The Kube");
    expect(message.url).toBe("/student/assigned");
  });
});

describe("buildHourMessage", () => {
  it("leads with the report time", () => {
    const message = buildHourMessage(slotRow());

    expect(message.title).toBe("Report at 1:00 PM");
    expect(message.body).toContain("Greeter");
    expect(message.body).toContain("2:00 PM");
  });
});

describe("findDueSlots", () => {
  it("queries a window a day ahead", async () => {
    await findDueSlots(now, "day");

    const where = prisma.gamePosition.findMany.mock.calls[0][0].where;
    const expected = new Date(now.getTime() + DAY_AHEAD_MINUTES * 60 * 1000);
    expect(where.game.startsAt.gte.getTime()).toBe(expected.getTime());
  });

  it("queries a window two hours ahead", async () => {
    await findDueSlots(now, "hour");

    const where = prisma.gamePosition.findMany.mock.calls[0][0].where;
    const expected = new Date(now.getTime() + HOUR_AHEAD_MINUTES * 60 * 1000);
    expect(where.game.startsAt.gte.getTime()).toBe(expected.getTime());
  });

  it("only looks at filled slots", async () => {
    await findDueSlots(now, "day");
    expect(
      prisma.gamePosition.findMany.mock.calls[0][0].where.assignedStudentId
    ).toEqual({ not: null });
  });

  it("returns due slots", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([slotRow()]);
    const due = await findDueSlots(now, "day");
    expect(due).toHaveLength(1);
  });

  it("skips slots already logged", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([slotRow()]);
    prisma.reminderLog.findMany.mockResolvedValue([{ gameId: 1, userId: 2 }]);

    expect(await findDueSlots(now, "day")).toHaveLength(0);
  });

  it("does not skip when the log is for the other kind", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([slotRow()]);
    prisma.reminderLog.findMany.mockResolvedValue([]);

    const due = await findDueSlots(now, "hour");
    expect(due).toHaveLength(1);
    expect(prisma.reminderLog.findMany.mock.calls[0][0].where.kind).toBe("hour");
  });

  it("skips deactivated students", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      slotRow({ assignedStudent: { id: 2, active: false } }),
    ]);

    expect(await findDueSlots(now, "day")).toHaveLength(0);
  });

  it("does not query the log when nothing is due", async () => {
    await findDueSlots(now, "day");
    expect(prisma.reminderLog.findMany).not.toHaveBeenCalled();
  });

  it("handles several students on one game", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      slotRow({ id: 10, assignedStudentId: 2, assignedStudent: { id: 2, active: true } }),
      slotRow({ id: 11, assignedStudentId: 3, assignedStudent: { id: 3, active: true } }),
    ]);
    prisma.reminderLog.findMany.mockResolvedValue([{ gameId: 1, userId: 2 }]);

    const due = await findDueSlots(now, "day");
    expect(due).toHaveLength(1);
    expect(due[0].assignedStudentId).toBe(3);
  });
});

describe("recordSent", () => {
  it("writes a log row", async () => {
    expect(await recordSent(1, 2, "day")).toBe(true);
    expect(prisma.reminderLog.create.mock.calls[0][0].data).toEqual({
      gameId: 1,
      userId: 2,
      kind: "day",
    });
  });

  it("returns false when the row already exists", async () => {
    prisma.reminderLog.create.mockRejectedValue(new Error("unique violation"));
    expect(await recordSent(1, 2, "day")).toBe(false);
  });
});
