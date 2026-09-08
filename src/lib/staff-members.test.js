import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    staffMember: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    staffRole: { findUnique: vi.fn(), findMany: vi.fn() },
    gameStaff: { count: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  listStaffMembers,
  listStaffByRole,
  createStaffMember,
  updateStaffMember,
  setStaffMemberActive,
  getStaffMemberUsage,
  deleteStaffMember,
} from "@/lib/staff-members";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listStaffMembers", () => {
  it("sorts active first then by name", async () => {
    prisma.staffMember.findMany.mockResolvedValue([]);
    await listStaffMembers();
    expect(prisma.staffMember.findMany.mock.calls[0][0].orderBy).toEqual([
      { active: "desc" },
      { name: "asc" },
    ]);
  });

  it("filters by role", async () => {
    prisma.staffMember.findMany.mockResolvedValue([]);
    await listStaffMembers({ staffRoleId: 3 });
    expect(prisma.staffMember.findMany.mock.calls[0][0].where.staffRoleId).toBe(
      3
    );
  });

  it("searches case-insensitively", async () => {
    prisma.staffMember.findMany.mockResolvedValue([]);
    await listStaffMembers({ search: " dana " });
    expect(prisma.staffMember.findMany.mock.calls[0][0].where.name).toEqual({
      contains: "dana",
      mode: "insensitive",
    });
  });
});

describe("listStaffByRole", () => {
  it("nests members under each role", async () => {
    prisma.staffRole.findMany.mockResolvedValue([
      { id: 1, name: "Security", members: [{ id: 5, name: "Dana" }] },
    ]);

    const roles = await listStaffByRole();
    expect(roles[0].members[0].name).toBe("Dana");
  });

  it("can exclude inactive roles and members", async () => {
    prisma.staffRole.findMany.mockResolvedValue([]);
    await listStaffByRole({ includeInactive: false });

    const call = prisma.staffRole.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ active: true });
    expect(call.include.members.where).toEqual({ active: true });
  });
});

describe("createStaffMember", () => {
  it("creates with name, phone, and role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 2, name: "Security" });
    prisma.staffMember.findFirst.mockResolvedValue(null);
    prisma.staffMember.create.mockImplementation(async ({ data }) => ({
      id: 9,
      ...data,
    }));

    const member = await createStaffMember({
      name: "  Dana Cole ",
      phone: " 219-555-0100 ",
      staffRoleId: 2,
    });

    expect(member.name).toBe("Dana Cole");
    expect(member.phone).toBe("219-555-0100");
    expect(member.staffRoleId).toBe(2);
    expect(member.active).toBe(true);
  });

  it("stores a blank phone as null", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 2, name: "Security" });
    prisma.staffMember.findFirst.mockResolvedValue(null);
    prisma.staffMember.create.mockImplementation(async ({ data }) => ({
      id: 9,
      ...data,
    }));

    const member = await createStaffMember({
      name: "Dana",
      phone: "",
      staffRoleId: 2,
    });
    expect(member.phone).toBeNull();
  });

  it("allows two people in the same role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 2, name: "Security" });
    prisma.staffMember.findFirst.mockResolvedValue(null);
    prisma.staffMember.create.mockImplementation(async ({ data }) => ({
      id: 10,
      ...data,
    }));

    const member = await createStaffMember({ name: "Alex", staffRoleId: 2 });
    expect(member.staffRoleId).toBe(2);
  });

  it("blocks the same name twice in one role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue({ id: 2, name: "Security" });
    prisma.staffMember.findFirst.mockResolvedValue({ id: 5, name: "Dana" });

    await expect(
      createStaffMember({ name: "dana", staffRoleId: 2 })
    ).rejects.toThrow("already listed under Security");
  });

  it("requires a name", async () => {
    await expect(
      createStaffMember({ name: "  ", staffRoleId: 2 })
    ).rejects.toThrow("Name is required");
  });

  it("requires a role", async () => {
    await expect(createStaffMember({ name: "Dana" })).rejects.toThrow(
      "staff role"
    );
  });

  it("rejects an unknown role", async () => {
    prisma.staffRole.findUnique.mockResolvedValue(null);
    await expect(
      createStaffMember({ name: "Dana", staffRoleId: 99 })
    ).rejects.toThrow("does not exist");
  });
});

describe("updateStaffMember", () => {
  it("changes the phone only", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({
      id: 5,
      name: "Dana",
      staffRoleId: 2,
    });
    prisma.staffMember.findFirst.mockResolvedValue(null);
    prisma.staffMember.update.mockImplementation(async ({ data }) => ({
      id: 5,
      ...data,
    }));

    const member = await updateStaffMember(5, { phone: "219-555-0199" });
    expect(member.phone).toBe("219-555-0199");
    expect(member.name).toBeUndefined();
  });

  it("moves someone to another role", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({
      id: 5,
      name: "Dana",
      staffRoleId: 2,
    });
    prisma.staffRole.findUnique.mockResolvedValue({ id: 3, name: "Trainer" });
    prisma.staffMember.findFirst.mockResolvedValue(null);
    prisma.staffMember.update.mockImplementation(async ({ data }) => ({
      id: 5,
      ...data,
    }));

    const member = await updateStaffMember(5, { staffRoleId: 3 });
    expect(member.staffRoleId).toBe(3);
  });

  it("blocks a rename that collides inside the role", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({
      id: 5,
      name: "Dana",
      staffRoleId: 2,
    });
    prisma.staffMember.findFirst.mockResolvedValue({ id: 6, name: "Alex" });

    await expect(updateStaffMember(5, { name: "Alex" })).rejects.toThrow(
      "already listed"
    );
  });

  it("rejects an unknown member", async () => {
    prisma.staffMember.findUnique.mockResolvedValue(null);
    await expect(updateStaffMember(99, { name: "X" })).rejects.toThrow(
      "not found"
    );
  });

  it("rejects an empty update", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({ id: 5, name: "Dana" });
    await expect(updateStaffMember(5, {})).rejects.toThrow("Nothing to update");
  });
});

describe("setStaffMemberActive", () => {
  it("deactivates", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({ id: 5, active: true });
    prisma.staffMember.update.mockResolvedValue({ id: 5, active: false });
    expect((await setStaffMemberActive(5, false)).active).toBe(false);
  });

  it("rejects an unknown member", async () => {
    prisma.staffMember.findUnique.mockResolvedValue(null);
    await expect(setStaffMemberActive(99, false)).rejects.toThrow("not found");
  });
});

describe("getStaffMemberUsage", () => {
  it("reports unused", async () => {
    prisma.gameStaff.count.mockResolvedValue(0);
    expect(await getStaffMemberUsage(5)).toEqual({ games: 0, inUse: false });
  });

  it("reports in use", async () => {
    prisma.gameStaff.count.mockResolvedValue(2);
    expect(await getStaffMemberUsage(5)).toEqual({ games: 2, inUse: true });
  });
});

describe("deleteStaffMember", () => {
  it("hard deletes when unassigned", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({ id: 5, name: "Dana" });
    prisma.gameStaff.count.mockResolvedValue(0);
    prisma.staffMember.delete.mockResolvedValue({ id: 5 });

    expect(await deleteStaffMember(5)).toEqual({ id: 5, deleted: true });
  });

  it("refuses when assigned to games", async () => {
    prisma.staffMember.findUnique.mockResolvedValue({ id: 5, name: "Dana" });
    prisma.gameStaff.count.mockResolvedValue(3);

    await expect(deleteStaffMember(5)).rejects.toThrow("3 games");
    expect(prisma.staffMember.delete).not.toHaveBeenCalled();
  });

  it("rejects an unknown member", async () => {
    prisma.staffMember.findUnique.mockResolvedValue(null);
    await expect(deleteStaffMember(99)).rejects.toThrow("not found");
  });
});
