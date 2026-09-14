import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: { findUnique: vi.fn() },
    staffRole: { findUnique: vi.fn() },
    gameStaff: {
      findMany: vi.fn(),
      createMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  MAX_SLOTS_PER_ROLE,
  addStaffSlots,
  removeOneStaffSlot,
  removeAllStaffSlots,
  summarizeGameStaff,
} from "@/lib/game-staff-slots";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.game.findUnique.mockResolvedValue({ id: 1 });
  prisma.staffRole.findUnique.mockResolvedValue({ id: 3, name: "Security" });
  prisma.gameStaff.findMany.mockResolvedValue([]);
  prisma.gameStaff.createMany.mockResolvedValue({ count: 1 });
  prisma.gameStaff.delete.mockResolvedValue({ id: 20 });
  prisma.gameStaff.deleteMany.mockResolvedValue({ count: 1 });
});

describe("addStaffSlots", () => {
  it("adds one slot at index 0", async () => {
    const result = await addStaffSlots(1, 3, 1);
    expect(result.added).toBe(1);
    expect(prisma.gameStaff.createMany.mock.calls[0][0].data).toEqual([
      { gameId: 1, staffRoleId: 3, slotIndex: 0 },
    ]);
  });

  it("adds several with sequential indexes", async () => {
    await addStaffSlots(1, 3, 3);
    const rows = prisma.gameStaff.createMany.mock.calls[0][0].data;
    expect(rows.map((r) => r.slotIndex)).toEqual([0, 1, 2]);
  });

  it("reuses a gap", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { slotIndex: 0 },
      { slotIndex: 2 },
    ]);
    await addStaffSlots(1, 3, 1);
    expect(prisma.gameStaff.createMany.mock.calls[0][0].data[0].slotIndex).toBe(1);
  });

  it("defaults to one", async () => {
    expect((await addStaffSlots(1, 3)).added).toBe(1);
  });

  it("rejects a zero count", async () => {
    await expect(addStaffSlots(1, 3, 0)).rejects.toThrow("how many");
  });

  it("rejects going over the cap", async () => {
    const many = [];
    for (let i = 0; i < MAX_SLOTS_PER_ROLE; i += 1) many.push({ slotIndex: i });
    prisma.gameStaff.findMany.mockResolvedValue(many);
    await expect(addStaffSlots(1, 3, 1)).rejects.toThrow("more than 20");
  });

  it("rejects an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    await expect(addStaffSlots(99, 3, 1)).rejects.toThrow("Game not found");
  });

  it("rejects an unknown role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue(null);
    await expect(addStaffSlots(1, 99, 1)).rejects.toThrow("does not exist");
  });
});

describe("removeOneStaffSlot", () => {
  it("removes the highest unassigned slot", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { id: 22, slotIndex: 1, assignedMemberId: null, staffRole: { name: "Security" } },
      { id: 21, slotIndex: 0, assignedMemberId: 5, staffRole: { name: "Security" } },
    ]);

    const result = await removeOneStaffSlot(1, 3);
    expect(result.id).toBe(22);
    expect(result.remaining).toBe(1);
  });

  it("refuses when every slot is filled", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { id: 21, slotIndex: 0, assignedMemberId: 5, staffRole: { name: "Security" } },
    ]);
    await expect(removeOneStaffSlot(1, 3)).rejects.toThrow("Every Security");
  });

  it("rejects a role not on the game", async () => {
    await expect(removeOneStaffSlot(1, 3)).rejects.toThrow("not on this game");
  });
});

describe("removeAllStaffSlots", () => {
  it("removes every slot when none are filled", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { id: 21, assignedMemberId: null, staffRole: { name: "Security" } },
      { id: 22, assignedMemberId: null, staffRole: { name: "Security" } },
    ]);
    expect((await removeAllStaffSlots(1, 3)).removed).toBe(2);
  });

  it("refuses when a slot is filled", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { id: 21, assignedMemberId: 5, staffRole: { name: "Security" } },
    ]);
    await expect(removeAllStaffSlots(1, 3)).rejects.toThrow(
      "1 Security slot is filled"
    );
  });

  it("pluralizes", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { id: 21, assignedMemberId: 5, staffRole: { name: "Security" } },
      { id: 22, assignedMemberId: 6, staffRole: { name: "Security" } },
    ]);
    await expect(removeAllStaffSlots(1, 3)).rejects.toThrow(
      "2 Security slots are filled"
    );
  });
});

describe("summarizeGameStaff", () => {
  it("groups by role with fill counts", async () => {
    prisma.gameStaff.findMany.mockResolvedValue([
      { staffRoleId: 3, assignedMemberId: 5, staffRole: { name: "Security" } },
      { staffRoleId: 3, assignedMemberId: null, staffRole: { name: "Security" } },
      { staffRoleId: 4, assignedMemberId: null, staffRole: { name: "Trainer" } },
    ]);

    expect(await summarizeGameStaff(1)).toEqual([
      { staffRoleId: 3, name: "Security", total: 2, filled: 1 },
      { staffRoleId: 4, name: "Trainer", total: 1, filled: 0 },
    ]);
  });

  it("returns empty for a bad id", async () => {
    expect(await summarizeGameStaff("abc")).toEqual([]);
  });
});
