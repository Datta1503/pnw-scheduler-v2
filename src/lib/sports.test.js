import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    sport: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    user: { count: vi.fn() },
    game: { count: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  listSports,
  listActiveSports,
  createSport,
  renameSport,
  setSportColor,
  setSportActive,
  getSportUsage,
  deleteSport,
} from "@/lib/sports";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.sport.findMany.mockResolvedValue([]);
});

describe("listSports", () => {
  it("sorts active first then by name", async () => {
    await listSports();
    const call = prisma.sport.findMany.mock.calls[0][0];
    expect(call.orderBy).toEqual([{ active: "desc" }, { name: "asc" }]);
  });

  it("filters by search case-insensitively", async () => {
    await listSports({ search: "  bb " });
    const call = prisma.sport.findMany.mock.calls[0][0];
    expect(call.where.name).toEqual({ contains: "bb", mode: "insensitive" });
  });

  it("can exclude inactive", async () => {
    await listSports({ includeInactive: false });
    expect(prisma.sport.findMany.mock.calls[0][0].where.active).toBe(true);
  });
});

describe("listActiveSports", () => {
  it("only returns active", async () => {
    await listActiveSports();
    expect(prisma.sport.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
  });
});

describe("createSport", () => {
  it("trims and creates with the requested color", async () => {
    prisma.sport.findFirst.mockResolvedValue(null);
    prisma.sport.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const sport = await createSport("  WBB  ", "teal");
    expect(sport.name).toBe("WBB");
    expect(sport.color).toBe("teal");
    expect(sport.active).toBe(true);
  });

  it("auto-picks an unused color when none is given", async () => {
    prisma.sport.findFirst.mockResolvedValue(null);
    prisma.sport.findMany.mockResolvedValue([
      { color: "red" },
      { color: "orange" },
    ]);
    prisma.sport.create.mockImplementation(async ({ data }) => ({
      id: 2,
      ...data,
    }));

    const sport = await createSport("Golf");
    expect(sport.color).toBe("amber");
  });

  it("rejects an invalid color", async () => {
    await expect(createSport("Golf", "chartreuse")).rejects.toThrow(
      "valid color"
    );
  });

  it("rejects an empty name", async () => {
    await expect(createSport("   ")).rejects.toThrow("required");
  });

  it("rejects a duplicate active name", async () => {
    prisma.sport.findFirst.mockResolvedValue({
      id: 1,
      name: "MBB",
      active: true,
    });
    await expect(createSport("mbb")).rejects.toThrow("already exists");
  });

  it("reactivates an inactive match instead of duplicating", async () => {
    prisma.sport.findFirst.mockResolvedValue({
      id: 3,
      name: "WVB",
      active: false,
    });
    prisma.sport.update.mockResolvedValue({ id: 3, name: "WVB", active: true });

    const sport = await createSport("wvb");
    expect(prisma.sport.create).not.toHaveBeenCalled();
    expect(sport.active).toBe(true);
  });

  it("applies a new color when reactivating", async () => {
    prisma.sport.findFirst.mockResolvedValue({
      id: 3,
      name: "WVB",
      active: false,
    });
    prisma.sport.update.mockImplementation(async ({ data }) => ({
      id: 3,
      ...data,
    }));

    await createSport("wvb", "rose");
    expect(prisma.sport.update.mock.calls[0][0].data.color).toBe("rose");
  });
});

describe("renameSport", () => {
  it("renames", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 1, name: "MenBaseBall" });
    prisma.sport.findFirst.mockResolvedValue(null);
    prisma.sport.update.mockResolvedValue({ id: 1, name: "MBaseball" });

    const sport = await renameSport(1, " MBaseball ");
    expect(sport.name).toBe("MBaseball");
  });

  it("rejects a name another sport already has", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 1, name: "MBB" });
    prisma.sport.findFirst.mockResolvedValue({ id: 2, name: "WBB" });
    await expect(renameSport(1, "WBB")).rejects.toThrow("Another sport");
  });

  it("rejects an unknown sport", async () => {
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(renameSport(99, "X")).rejects.toThrow("not found");
  });
});

describe("setSportColor", () => {
  it("sets a valid color", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 1, color: "slate" });
    prisma.sport.update.mockResolvedValue({ id: 1, color: "violet" });

    const sport = await setSportColor(1, "violet");
    expect(sport.color).toBe("violet");
  });

  it("rejects an unknown color", async () => {
    await expect(setSportColor(1, "chartreuse")).rejects.toThrow("valid color");
    expect(prisma.sport.update).not.toHaveBeenCalled();
  });

  it("rejects an unknown sport", async () => {
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(setSportColor(99, "violet")).rejects.toThrow("not found");
  });
});

describe("setSportActive", () => {
  it("deactivates", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 1, active: true });
    prisma.sport.update.mockResolvedValue({ id: 1, active: false });

    const sport = await setSportActive(1, false);
    expect(sport.active).toBe(false);
  });

  it("rejects an unknown sport", async () => {
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(setSportActive(99, false)).rejects.toThrow("not found");
  });
});

describe("getSportUsage", () => {
  it("reports unused", async () => {
    prisma.user.count.mockResolvedValue(0);
    prisma.game.count.mockResolvedValue(0);
    expect(await getSportUsage(1)).toEqual({
      coaches: 0,
      games: 0,
      inUse: false,
    });
  });

  it("reports in use", async () => {
    prisma.user.count.mockResolvedValue(2);
    prisma.game.count.mockResolvedValue(5);
    expect(await getSportUsage(1)).toEqual({
      coaches: 2,
      games: 5,
      inUse: true,
    });
  });
});

describe("deleteSport", () => {
  it("hard deletes when unused", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 4, name: "Typo" });
    prisma.user.count.mockResolvedValue(0);
    prisma.game.count.mockResolvedValue(0);
    prisma.sport.delete.mockResolvedValue({ id: 4 });

    expect(await deleteSport(4)).toEqual({ id: 4, deleted: true });
  });

  it("refuses when a coach uses it", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 4, name: "MBB" });
    prisma.user.count.mockResolvedValue(1);
    prisma.game.count.mockResolvedValue(0);

    await expect(deleteSport(4)).rejects.toThrow("1 coach");
    expect(prisma.sport.delete).not.toHaveBeenCalled();
  });

  it("refuses when games use it and names both counts", async () => {
    prisma.sport.findUnique.mockResolvedValue({ id: 4, name: "MBB" });
    prisma.user.count.mockResolvedValue(2);
    prisma.game.count.mockResolvedValue(3);

    await expect(deleteSport(4)).rejects.toThrow("2 coaches and 3 games");
  });

  it("rejects an unknown sport", async () => {
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(deleteSport(99)).rejects.toThrow("not found");
  });
});
