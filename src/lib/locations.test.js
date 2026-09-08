import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    location: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    game: { count: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  listLocations,
  listActiveLocations,
  createLocation,
  renameLocation,
  setLocationActive,
  getLocationUsage,
  deleteLocation,
} from "@/lib/locations";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listLocations", () => {
  it("sorts active first then by name", async () => {
    prisma.location.findMany.mockResolvedValue([]);
    await listLocations();
    expect(prisma.location.findMany.mock.calls[0][0].orderBy).toEqual([
      { active: "desc" },
      { name: "asc" },
    ]);
  });

  it("searches case-insensitively", async () => {
    prisma.location.findMany.mockResolvedValue([]);
    await listLocations({ search: "  kube " });
    expect(prisma.location.findMany.mock.calls[0][0].where.name).toEqual({
      contains: "kube",
      mode: "insensitive",
    });
  });

  it("can exclude inactive", async () => {
    prisma.location.findMany.mockResolvedValue([]);
    await listLocations({ includeInactive: false });
    expect(prisma.location.findMany.mock.calls[0][0].where.active).toBe(true);
  });
});

describe("listActiveLocations", () => {
  it("only returns active", async () => {
    prisma.location.findMany.mockResolvedValue([]);
    await listActiveLocations();
    expect(prisma.location.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
  });
});

describe("createLocation", () => {
  it("trims and creates", async () => {
    prisma.location.findFirst.mockResolvedValue(null);
    prisma.location.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const location = await createLocation("  The Kube  ");
    expect(location.name).toBe("The Kube");
    expect(location.active).toBe(true);
  });

  it("blocks a case-different duplicate", async () => {
    prisma.location.findFirst.mockResolvedValue({
      id: 1,
      name: "The Kube",
      active: true,
    });
    await expect(createLocation("the kube")).rejects.toThrow("already exists");
    expect(prisma.location.create).not.toHaveBeenCalled();
  });

  it("reactivates an inactive match", async () => {
    prisma.location.findFirst.mockResolvedValue({
      id: 2,
      name: "FCW",
      active: false,
    });
    prisma.location.update.mockResolvedValue({
      id: 2,
      name: "FCW",
      active: true,
    });

    const location = await createLocation("fcw");
    expect(prisma.location.create).not.toHaveBeenCalled();
    expect(location.active).toBe(true);
  });

  it("rejects an empty name", async () => {
    await expect(createLocation("   ")).rejects.toThrow("required");
  });

  it("rejects an overlong name", async () => {
    await expect(createLocation("x".repeat(81))).rejects.toThrow("too long");
  });
});

describe("renameLocation", () => {
  it("renames", async () => {
    prisma.location.findUnique.mockResolvedValue({ id: 1, name: "FRC" });
    prisma.location.findFirst.mockResolvedValue(null);
    prisma.location.update.mockResolvedValue({
      id: 1,
      name: "Fitness & Recreation Center",
    });

    const location = await renameLocation(1, " Fitness & Recreation Center ");
    expect(location.name).toBe("Fitness & Recreation Center");
  });

  it("rejects a name another location has", async () => {
    prisma.location.findUnique.mockResolvedValue({ id: 1, name: "FRC" });
    prisma.location.findFirst.mockResolvedValue({ id: 2, name: "Dowling" });
    await expect(renameLocation(1, "Dowling")).rejects.toThrow(
      "Another location"
    );
  });

  it("rejects an unknown location", async () => {
    prisma.location.findUnique.mockResolvedValue(null);
    await expect(renameLocation(99, "X")).rejects.toThrow("not found");
  });
});

describe("setLocationActive", () => {
  it("deactivates", async () => {
    prisma.location.findUnique.mockResolvedValue({ id: 1, active: true });
    prisma.location.update.mockResolvedValue({ id: 1, active: false });
    expect((await setLocationActive(1, false)).active).toBe(false);
  });

  it("rejects an unknown location", async () => {
    prisma.location.findUnique.mockResolvedValue(null);
    await expect(setLocationActive(99, false)).rejects.toThrow("not found");
  });
});

describe("getLocationUsage", () => {
  it("reports unused", async () => {
    prisma.game.count.mockResolvedValue(0);
    expect(await getLocationUsage(1)).toEqual({ games: 0, inUse: false });
  });

  it("reports in use", async () => {
    prisma.game.count.mockResolvedValue(3);
    expect(await getLocationUsage(1)).toEqual({ games: 3, inUse: true });
  });
});

describe("deleteLocation", () => {
  it("hard deletes when unused", async () => {
    prisma.location.findUnique.mockResolvedValue({ id: 3, name: "Typo" });
    prisma.game.count.mockResolvedValue(0);
    prisma.location.delete.mockResolvedValue({ id: 3 });

    expect(await deleteLocation(3)).toEqual({ id: 3, deleted: true });
  });

  it("refuses when games use it", async () => {
    prisma.location.findUnique.mockResolvedValue({ id: 3, name: "The Kube" });
    prisma.game.count.mockResolvedValue(1);

    await expect(deleteLocation(3)).rejects.toThrow("1 game");
    expect(prisma.location.delete).not.toHaveBeenCalled();
  });

  it("pluralizes the game count", async () => {
    prisma.location.findUnique.mockResolvedValue({ id: 3, name: "The Kube" });
    prisma.game.count.mockResolvedValue(12);
    await expect(deleteLocation(3)).rejects.toThrow("12 games");
  });

  it("rejects an unknown location", async () => {
    prisma.location.findUnique.mockResolvedValue(null);
    await expect(deleteLocation(99)).rejects.toThrow("not found");
  });
});
