import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: { findUnique: vi.fn() },
    position: { findUnique: vi.fn() },
    gamePosition: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      createMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  MAX_SLOTS_PER_POSITION,
  addPositionSlots,
  removePositionSlot,
  removeOnePositionSlot,
  removeAllPositionSlots,
  summarizeGamePositions,
} from "@/lib/game-positions";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.game.findUnique.mockResolvedValue({ id: 1 });
  prisma.position.findUnique.mockResolvedValue({ id: 5, name: "Greeter" });
  prisma.gamePosition.findMany.mockResolvedValue([]);
  prisma.gamePosition.createMany.mockResolvedValue({ count: 1 });
  prisma.gamePosition.delete.mockResolvedValue({ id: 10 });
  prisma.gamePosition.deleteMany.mockResolvedValue({ count: 1 });
});

describe("addPositionSlots", () => {
  it("adds one slot at index 0 when the game has none", async () => {
    const result = await addPositionSlots(1, 5, 1);

    expect(result.added).toBe(1);
    expect(prisma.gamePosition.createMany.mock.calls[0][0].data).toEqual([
      { gameId: 1, positionId: 5, slotIndex: 0 },
    ]);
  });

  it("adds several slots with sequential indexes", async () => {
    await addPositionSlots(1, 5, 3);
    const rows = prisma.gamePosition.createMany.mock.calls[0][0].data;
    expect(rows.map((r) => r.slotIndex)).toEqual([0, 1, 2]);
  });

  it("continues after existing slots", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { slotIndex: 0 },
      { slotIndex: 1 },
    ]);

    await addPositionSlots(1, 5, 2);
    const rows = prisma.gamePosition.createMany.mock.calls[0][0].data;
    expect(rows.map((r) => r.slotIndex)).toEqual([2, 3]);
  });

  it("reuses a gap in the indexes", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { slotIndex: 0 },
      { slotIndex: 2 },
    ]);

    await addPositionSlots(1, 5, 1);
    const rows = prisma.gamePosition.createMany.mock.calls[0][0].data;
    expect(rows[0].slotIndex).toBe(1);
  });

  it("defaults to one slot", async () => {
    const result = await addPositionSlots(1, 5);
    expect(result.added).toBe(1);
  });

  it("rejects going over the cap", async () => {
    const many = [];
    for (let i = 0; i < MAX_SLOTS_PER_POSITION; i += 1) {
      many.push({ slotIndex: i });
    }
    prisma.gamePosition.findMany.mockResolvedValue(many);

    await expect(addPositionSlots(1, 5, 1)).rejects.toThrow("more than 20");
  });

  it("rejects an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    await expect(addPositionSlots(99, 5, 1)).rejects.toThrow("Game not found");
  });

  it("rejects an unknown position", async () => {
    prisma.position.findUnique.mockResolvedValue(null);
    await expect(addPositionSlots(1, 99, 1)).rejects.toThrow("does not exist");
  });

  it("rejects a bad game id", async () => {
    await expect(addPositionSlots("abc", 5, 1)).rejects.toThrow("Invalid game");
  });

  it("rejects a bad position id", async () => {
    await expect(addPositionSlots(1, 0, 1)).rejects.toThrow("Choose a position");
  });

  it("rejects a zero count", async () => {
    await expect(addPositionSlots(1, 5, 0)).rejects.toThrow("how many");
  });
});

describe("removePositionSlot", () => {
  it("removes an empty slot", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue({
      id: 10,
      assignedStudentId: null,
      position: { name: "Greeter" },
      assignedStudent: null,
    });

    const result = await removePositionSlot(10);
    expect(result.removed).toBe(true);
    expect(result.positionName).toBe("Greeter");
  });

  it("refuses a filled slot and names the student", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue({
      id: 10,
      assignedStudentId: 2,
      position: { name: "Greeter" },
      assignedStudent: { name: "Sam Rivera" },
    });

    await expect(removePositionSlot(10)).rejects.toThrow("Sam Rivera");
    expect(prisma.gamePosition.delete).not.toHaveBeenCalled();
  });

  it("rejects an unknown slot", async () => {
    prisma.gamePosition.findUnique.mockResolvedValue(null);
    await expect(removePositionSlot(99)).rejects.toThrow("no longer exists");
  });

  it("rejects a bad id", async () => {
    await expect(removePositionSlot("abc")).rejects.toThrow("Invalid slot");
  });
});

describe("removeOnePositionSlot", () => {
  it("removes the highest unassigned slot", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { id: 12, slotIndex: 2, assignedStudentId: null, position: { name: "Greeter" } },
      { id: 11, slotIndex: 1, assignedStudentId: 3, position: { name: "Greeter" } },
      { id: 10, slotIndex: 0, assignedStudentId: 2, position: { name: "Greeter" } },
    ]);

    const result = await removeOnePositionSlot(1, 5);
    expect(result.id).toBe(12);
    expect(result.remaining).toBe(2);
  });

  it("skips filled slots to find an open one", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { id: 12, slotIndex: 2, assignedStudentId: 4, position: { name: "Greeter" } },
      { id: 11, slotIndex: 1, assignedStudentId: null, position: { name: "Greeter" } },
    ]);

    const result = await removeOnePositionSlot(1, 5);
    expect(result.id).toBe(11);
  });

  it("refuses when every slot is filled", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { id: 10, slotIndex: 0, assignedStudentId: 2, position: { name: "Greeter" } },
    ]);

    await expect(removeOnePositionSlot(1, 5)).rejects.toThrow("Every Greeter");
  });

  it("rejects a position not on the game", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([]);
    await expect(removeOnePositionSlot(1, 5)).rejects.toThrow("not on this game");
  });
});

describe("removeAllPositionSlots", () => {
  it("removes every slot when none are filled", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { id: 10, assignedStudentId: null, position: { name: "Greeter" }, assignedStudent: null },
      { id: 11, assignedStudentId: null, position: { name: "Greeter" }, assignedStudent: null },
    ]);

    const result = await removeAllPositionSlots(1, 5);
    expect(result.removed).toBe(2);
  });

  it("refuses when a slot is filled", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { id: 10, assignedStudentId: 2, position: { name: "Greeter" }, assignedStudent: {} },
      { id: 11, assignedStudentId: null, position: { name: "Greeter" }, assignedStudent: null },
    ]);

    await expect(removeAllPositionSlots(1, 5)).rejects.toThrow("1 Greeter slot is filled");
  });

  it("pluralizes multiple filled slots", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { id: 10, assignedStudentId: 2, position: { name: "Greeter" }, assignedStudent: {} },
      { id: 11, assignedStudentId: 3, position: { name: "Greeter" }, assignedStudent: {} },
    ]);

    await expect(removeAllPositionSlots(1, 5)).rejects.toThrow("2 Greeter slots are filled");
  });

  it("rejects a position not on the game", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([]);
    await expect(removeAllPositionSlots(1, 5)).rejects.toThrow("not on this game");
  });
});

describe("summarizeGamePositions", () => {
  it("groups slots by position with fill counts", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([
      { positionId: 5, assignedStudentId: 2, position: { name: "Greeter" } },
      { positionId: 5, assignedStudentId: null, position: { name: "Greeter" } },
      { positionId: 6, assignedStudentId: null, position: { name: "Manager" } },
    ]);

    const summary = await summarizeGamePositions(1);

    expect(summary).toEqual([
      { positionId: 5, name: "Greeter", total: 2, filled: 1 },
      { positionId: 6, name: "Manager", total: 1, filled: 0 },
    ]);
  });

  it("returns empty for a game with no positions", async () => {
    prisma.gamePosition.findMany.mockResolvedValue([]);
    expect(await summarizeGamePositions(1)).toEqual([]);
  });

  it("returns empty for a bad id", async () => {
    expect(await summarizeGamePositions("abc")).toEqual([]);
  });
});
