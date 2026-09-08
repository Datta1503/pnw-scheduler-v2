import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    staffRole: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    staffMember: { count: vi.fn() },
    gameStaff: { count: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  listStaffRoles,
  listActiveStaffRoles,
  createStaffRole,
  renameStaffRole,
  setStaffRoleActive,
  getStaffRoleUsage,
  deleteStaffRole,
} from "@/lib/staff-roles";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listStaffRoles", () => {
  it("sorts active first then by name", async () => {
    prisma.staffRole.findMany.mockResolvedValue([]);
    await listStaffRoles();
    expect(prisma.staffRole.findMany.mock.calls[0][0].orderBy).toEqual([
      { active: "desc" },
      { name: "asc" },
    ]);
  });

  it("includes a member count", async () => {
    prisma.staffRole.findMany.mockResolvedValue([]);
    await listStaffRoles();
    expect(prisma.staffRole.findMany.mock.calls[0][0].include).toEqual({
      _count: { select: { members: true } },
    });
  });

  it("searches case-insensitively", async () => {
    prisma.staffRole.findMany.mockResolvedValue([]);
    await listStaffRoles({ search: " security " });
    expect(prisma.staffRole.findMany.mock.calls[0][0].where.name).toEqual({
      contains: "security",
      mode: "insensitive",
    });
  });

  it("can exclude inactive", async () => {
    prisma.staffRole.findMany.mockResolvedValue([]);
    await listStaffRoles({ includeInactive: false });
    expect(prisma.staffRole.findMany.mock.calls[0][0].where.active).toBe(true);
  });
});

describe("listActiveStaffRoles", () => {
  it("only returns active", async () => {
    prisma.staffRole.findMany.mockResolvedValue([]);
    await listActiveStaffRoles();
    expect(prisma.staffRole.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
  });
});

describe("createStaffRole", () => {
  it("trims and creates", async () => {
    prisma.staffRole.findFirst.mockResolvedValue(null);
    prisma.staffRole.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const role = await createStaffRole("  Athletic Trainer  ");
    expect(role.name).toBe("Athletic Trainer");
    expect(role.active).toBe(true);
  });

  it("blocks a case-different duplicate", async () => {
    prisma.staffRole.findFirst.mockResolvedValue({
      id: 1,
      name: "Security",
      active: true,
    });
    await expect(createStaffRole("security")).rejects.toThrow("already exists");
    expect(prisma.staffRole.create).not.toHaveBeenCalled();
  });

  it("reactivates an inactive match", async () => {
    prisma.staffRole.findFirst.mockResolvedValue({
      id: 2,
      name: "Security",
      active: false,
    });
    prisma.staffRole.update.mockResolvedValue({
      id: 2,
      name: "Security",
      active: true,
    });

    const role = await createStaffRole("security");
    expect(prisma.staffRole.create).not.toHaveBeenCalled();
    expect(role.active).toBe(true);
  });

  it("rejects an empty name", async () => {
    await expect(createStaffRole("   ")).rejects.toThrow("required");
  });
});

describe("renameStaffRole", () => {
  it("renames", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 1, name: "security" });
    prisma.staffRole.findFirst.mockResolvedValue(null);
    prisma.staffRole.update.mockResolvedValue({ id: 1, name: "Security" });

    const role = await renameStaffRole(1, " Security ");
    expect(role.name).toBe("Security");
  });

  it("rejects a name another role has", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 1, name: "Security" });
    prisma.staffRole.findFirst.mockResolvedValue({
      id: 2,
      name: "Athletic Trainer",
    });
    await expect(renameStaffRole(1, "Athletic Trainer")).rejects.toThrow(
      "Another staff role"
    );
  });

  it("rejects an unknown role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue(null);
    await expect(renameStaffRole(99, "X")).rejects.toThrow("not found");
  });
});

describe("setStaffRoleActive", () => {
  it("deactivates", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 1, active: true });
    prisma.staffRole.update.mockResolvedValue({ id: 1, active: false });
    expect((await setStaffRoleActive(1, false)).active).toBe(false);
  });

  it("rejects an unknown role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue(null);
    await expect(setStaffRoleActive(99, false)).rejects.toThrow("not found");
  });
});

describe("getStaffRoleUsage", () => {
  it("reports unused", async () => {
    prisma.staffMember.count.mockResolvedValue(0);
    prisma.gameStaff.count.mockResolvedValue(0);
    expect(await getStaffRoleUsage(1)).toEqual({
      members: 0,
      slots: 0,
      inUse: false,
    });
  });

  it("reports in use", async () => {
    prisma.staffMember.count.mockResolvedValue(3);
    prisma.gameStaff.count.mockResolvedValue(5);
    expect(await getStaffRoleUsage(1)).toEqual({
      members: 3,
      slots: 5,
      inUse: true,
    });
  });
});

describe("deleteStaffRole", () => {
  it("hard deletes when unused", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 3, name: "Typo" });
    prisma.staffMember.count.mockResolvedValue(0);
    prisma.gameStaff.count.mockResolvedValue(0);
    prisma.staffRole.delete.mockResolvedValue({ id: 3 });

    expect(await deleteStaffRole(3)).toEqual({ id: 3, deleted: true });
  });

  it("refuses when members belong to it", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 3, name: "Security" });
    prisma.staffMember.count.mockResolvedValue(1);
    prisma.gameStaff.count.mockResolvedValue(0);

    await expect(deleteStaffRole(3)).rejects.toThrow("1 staff member");
    expect(prisma.staffRole.delete).not.toHaveBeenCalled();
  });

  it("names both counts", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 3, name: "Security" });
    prisma.staffMember.count.mockResolvedValue(2);
    prisma.gameStaff.count.mockResolvedValue(4);

    await expect(deleteStaffRole(3)).rejects.toThrow(
      "2 staff members and 4 game slots"
    );
  });

  it("rejects an unknown role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue(null);
    await expect(deleteStaffRole(99)).rejects.toThrow("not found");
  });
});
