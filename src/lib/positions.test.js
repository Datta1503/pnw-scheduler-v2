import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    position: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    gamePosition: { count: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  listPositions,
  listActivePositions,
  createPosition,
  updatePosition,
  setPositionActive,
  getPositionUsage,
  deletePosition,
} from "@/lib/positions";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listPositions", () => {
  it("sorts active first then by name", async () => {
    prisma.position.findMany.mockResolvedValue([]);
    await listPositions();
    expect(prisma.position.findMany.mock.calls[0][0].orderBy).toEqual([
      { active: "desc" },
      { name: "asc" },
    ]);
  });

  it("searches case-insensitively", async () => {
    prisma.position.findMany.mockResolvedValue([]);
    await listPositions({ search: " gate " });
    expect(prisma.position.findMany.mock.calls[0][0].where.name).toEqual({
      contains: "gate",
      mode: "insensitive",
    });
  });

  it("can exclude inactive", async () => {
    prisma.position.findMany.mockResolvedValue([]);
    await listPositions({ includeInactive: false });
    expect(prisma.position.findMany.mock.calls[0][0].where.active).toBe(true);
  });
});

describe("listActivePositions", () => {
  it("only returns active", async () => {
    prisma.position.findMany.mockResolvedValue([]);
    await listActivePositions();
    expect(prisma.position.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
  });
});

describe("createPosition", () => {
  it("creates with a trimmed name and offset", async () => {
    prisma.position.findFirst.mockResolvedValue(null);
    prisma.position.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const position = await createPosition("  Ticket Taker  ", 75);
    expect(position.name).toBe("Ticket Taker");
    expect(position.reportOffsetMinutes).toBe(75);
  });

  it("defaults the offset to 60", async () => {
    prisma.position.findFirst.mockResolvedValue(null);
    prisma.position.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const position = await createPosition("Greeter");
    expect(position.reportOffsetMinutes).toBe(60);
  });

  it("accepts a numeric string offset", async () => {
    prisma.position.findFirst.mockResolvedValue(null);
    prisma.position.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const position = await createPosition("Greeter", "45");
    expect(position.reportOffsetMinutes).toBe(45);
  });

  it("blocks a case-different duplicate", async () => {
    prisma.position.findFirst.mockResolvedValue({
      id: 1,
      name: "Concessions",
      active: true,
    });
    await expect(createPosition("concessions")).rejects.toThrow(
      "already exists"
    );
    expect(prisma.position.create).not.toHaveBeenCalled();
  });

  it("reactivates an inactive match and applies the new offset", async () => {
    prisma.position.findFirst.mockResolvedValue({
      id: 2,
      name: "Greeter",
      active: false,
    });
    prisma.position.update.mockImplementation(async ({ data }) => ({
      id: 2,
      ...data,
    }));

    const position = await createPosition("greeter", 30);
    expect(prisma.position.create).not.toHaveBeenCalled();
    expect(position.active).toBe(true);
    expect(position.reportOffsetMinutes).toBe(30);
  });

  it("rejects an empty name", async () => {
    await expect(createPosition("  ")).rejects.toThrow("required");
  });

  it("rejects a negative offset", async () => {
    await expect(createPosition("Greeter", -10)).rejects.toThrow("negative");
  });

  it("rejects a fractional offset", async () => {
    await expect(createPosition("Greeter", 12.5)).rejects.toThrow("whole number");
  });

  it("rejects an offset over eight hours", async () => {
    await expect(createPosition("Greeter", 600)).rejects.toThrow("8 hours");
  });

  it("rejects a non-numeric offset", async () => {
    await expect(createPosition("Greeter", "soon")).rejects.toThrow("number");
  });
});

describe("updatePosition", () => {
  it("renames", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 1, name: "Greter" });
    prisma.position.findFirst.mockResolvedValue(null);
    prisma.position.update.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const position = await updatePosition(1, { name: " Greeter " });
    expect(position.name).toBe("Greeter");
  });

  it("changes only the offset", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 1, name: "Greeter" });
    prisma.position.update.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const position = await updatePosition(1, { reportOffsetMinutes: 45 });
    expect(position.reportOffsetMinutes).toBe(45);
    expect(position.name).toBeUndefined();
  });

  it("changes both at once", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 1, name: "Greeter" });
    prisma.position.findFirst.mockResolvedValue(null);
    prisma.position.update.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const position = await updatePosition(1, {
      name: "Door Greeter",
      reportOffsetMinutes: 20,
    });
    expect(position.name).toBe("Door Greeter");
    expect(position.reportOffsetMinutes).toBe(20);
  });

  it("rejects a name another position has", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 1, name: "Greeter" });
    prisma.position.findFirst.mockResolvedValue({ id: 2, name: "Manager" });
    await expect(updatePosition(1, { name: "Manager" })).rejects.toThrow(
      "Another position"
    );
  });

  it("rejects an unknown position", async () => {
    prisma.position.findUnique.mockResolvedValue(null);
    await expect(updatePosition(99, { name: "X" })).rejects.toThrow("not found");
  });

  it("rejects an empty update", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 1, name: "Greeter" });
    await expect(updatePosition(1, {})).rejects.toThrow("Nothing to update");
  });
});

describe("setPositionActive", () => {
  it("deactivates", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 1, active: true });
    prisma.position.update.mockResolvedValue({ id: 1, active: false });
    expect((await setPositionActive(1, false)).active).toBe(false);
  });

  it("rejects an unknown position", async () => {
    prisma.position.findUnique.mockResolvedValue(null);
    await expect(setPositionActive(99, false)).rejects.toThrow("not found");
  });
});

describe("getPositionUsage", () => {
  it("reports unused", async () => {
    prisma.gamePosition.count.mockResolvedValue(0);
    expect(await getPositionUsage(1)).toEqual({ slots: 0, inUse: false });
  });

  it("reports in use", async () => {
    prisma.gamePosition.count.mockResolvedValue(4);
    expect(await getPositionUsage(1)).toEqual({ slots: 4, inUse: true });
  });
});

describe("deletePosition", () => {
  it("hard deletes when unused", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 3, name: "Typo" });
    prisma.gamePosition.count.mockResolvedValue(0);
    prisma.position.delete.mockResolvedValue({ id: 3 });

    expect(await deletePosition(3)).toEqual({ id: 3, deleted: true });
  });

  it("refuses when used on games", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 3, name: "Greeter" });
    prisma.gamePosition.count.mockResolvedValue(1);

    await expect(deletePosition(3)).rejects.toThrow("1 game slot");
    expect(prisma.position.delete).not.toHaveBeenCalled();
  });

  it("pluralizes the slot count", async () => {
    prisma.position.findUnique.mockResolvedValue({ id: 3, name: "Greeter" });
    prisma.gamePosition.count.mockResolvedValue(7);
    await expect(deletePosition(3)).rejects.toThrow("7 game slots");
  });

  it("rejects an unknown position", async () => {
    prisma.position.findUnique.mockResolvedValue(null);
    await expect(deletePosition(99)).rejects.toThrow("not found");
  });
});
