import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    sport: {
      findUnique: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  normalizeUsername,
  publicUser,
  hashPassword,
  verifyPassword,
  findByUsername,
  createUser,
  listUsers,
  resetPassword,
  changeOwnPassword,
  setUserActive,
  deleteUser,
} from "@/lib/users";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("normalizeUsername", () => {
  it("lowercases and trims", () => {
    expect(normalizeUsername("  NatSmith ")).toBe("natsmith");
  });

  it("handles null", () => {
    expect(normalizeUsername(null)).toBe("");
  });
});

describe("publicUser", () => {
  it("strips the password hash", () => {
    const result = publicUser({ id: 1, name: "Nat", passwordHash: "secret" });
    expect(result).toEqual({ id: 1, name: "Nat" });
    expect(result.passwordHash).toBeUndefined();
  });

  it("returns null for null", () => {
    expect(publicUser(null)).toBeNull();
  });
});

describe("password hashing", () => {
  it("hashes and verifies", async () => {
    const hash = await hashPassword("natpass");
    expect(hash).not.toBe("natpass");
    expect(await verifyPassword("natpass", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});

describe("findByUsername", () => {
  it("looks up the lowercased name", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, username: "nat" });
    const user = await findByUsername("NAT");
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { username: "nat" },
    });
    expect(user.id).toBe(1);
  });

  it("returns null for a blank name", async () => {
    expect(await findByUsername("   ")).toBeNull();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });
});

describe("createUser", () => {
  it("creates a student and strips the hash", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      id: 7,
      ...data,
    }));

    const user = await createUser({
      name: "Sam Student",
      username: "SamS",
      password: "password1",
      role: "student",
      phone: "219-555-0100",
    });

    expect(user.username).toBe("sams");
    expect(user.passwordHash).toBeUndefined();
    expect(user.sportId).toBeNull();
    expect(user.mustChangePassword).toBe(false);
  });

  it("rejects a duplicate username", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, username: "nat" });
    await expect(
      createUser({
        name: "Nat",
        username: "nat",
        password: "natpass",
        role: "admin",
      })
    ).rejects.toThrow("already taken");
  });

  it("requires a sport for a coach", async () => {
    await expect(
      createUser({
        name: "Coach K",
        username: "coachk",
        password: "password1",
        role: "coach",
      })
    ).rejects.toThrow("must be assigned a sport");
  });

  it("rejects a coach with an unknown sport", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(
      createUser({
        name: "Coach K",
        username: "coachk",
        password: "password1",
        role: "coach",
        sportId: 99,
      })
    ).rejects.toThrow("does not exist");
  });

  it("drops sportId for a non-coach", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({
      id: 8,
      ...data,
    }));

    const user = await createUser({
      name: "Admin Two",
      username: "admin2",
      password: "password1",
      role: "admin",
      sportId: 3,
    });

    expect(user.sportId).toBeNull();
  });

  it("rejects a short password", async () => {
    await expect(
      createUser({
        name: "Sam",
        username: "sam",
        password: "abc",
        role: "student",
      })
    ).rejects.toThrow("at least 6 characters");
  });

  it("rejects an invalid username", async () => {
    await expect(
      createUser({
        name: "Sam",
        username: "sam smith",
        password: "password1",
        role: "student",
      })
    ).rejects.toThrow("letters, numbers");
  });

  it("rejects a bad role", async () => {
    await expect(
      createUser({
        name: "Sam",
        username: "sam",
        password: "password1",
        role: "principal",
      })
    ).rejects.toThrow();
  });
});

describe("listUsers", () => {
  it("pages and strips hashes", async () => {
    prisma.user.count.mockResolvedValue(25);
    prisma.user.findMany.mockResolvedValue([
      { id: 1, name: "A", passwordHash: "x" },
      { id: 2, name: "B", passwordHash: "y" },
    ]);

    const result = await listUsers({ page: 2, perPage: 10 });

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 })
    );
    expect(result.totalPages).toBe(3);
    expect(result.users[0].passwordHash).toBeUndefined();
  });

  it("filters by role and search", async () => {
    prisma.user.count.mockResolvedValue(0);
    prisma.user.findMany.mockResolvedValue([]);

    await listUsers({ role: "student", search: "sam" });

    const call = prisma.user.findMany.mock.calls[0][0];
    expect(call.where.role).toBe("student");
    expect(call.where.OR).toHaveLength(2);
  });
});

describe("resetPassword", () => {
  it("sets a new hash and forces a change", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 5, role: "student" });
    prisma.user.update.mockImplementation(async ({ data }) => ({
      id: 5,
      ...data,
    }));

    const user = await resetPassword(5, "newpass1");

    expect(user.mustChangePassword).toBe(false);
    expect(user.passwordHash).toBeUndefined();
  });

  it("rejects a short password", async () => {
    await expect(resetPassword(5, "abc")).rejects.toThrow("at least 6");
  });

  it("rejects an unknown user", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(resetPassword(999, "newpass1")).rejects.toThrow("not found");
  });
});

describe("changeOwnPassword", () => {
  it("clears the must-change flag", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 5 });
    prisma.user.update.mockImplementation(async ({ data }) => ({
      id: 5,
      ...data,
    }));

    const user = await changeOwnPassword(5, "newpass1");
    expect(user.mustChangePassword).toBe(false);
  });
});

describe("setUserActive", () => {
  it("blocks deactivating yourself", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, role: "admin" });
    await expect(setUserActive(1, false, 1)).rejects.toThrow("your own account");
  });

  it("blocks deactivating the last admin", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, role: "admin" });
    prisma.user.count.mockResolvedValue(0);
    await expect(setUserActive(1, false, 2)).rejects.toThrow("last active admin");
  });

  it("allows deactivating when another admin remains", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, role: "admin" });
    prisma.user.count.mockResolvedValue(1);
    prisma.user.update.mockResolvedValue({ id: 1, active: false });

    const user = await setUserActive(1, false, 2);
    expect(user.active).toBe(false);
  });
});

describe("deleteUser", () => {
  it("blocks deleting yourself", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, role: "admin" });
    await expect(deleteUser(1, 1)).rejects.toThrow("your own account");
  });

  it("blocks deleting the last admin", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, role: "admin" });
    prisma.user.count.mockResolvedValue(0);
    await expect(deleteUser(1, 2)).rejects.toThrow("last active admin");
  });

  it("deletes a student", async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 4, role: "student" });
    prisma.user.delete.mockResolvedValue({ id: 4 });

    const result = await deleteUser(4, 1);
    expect(result).toEqual({ id: 4, deleted: true });
  });
});
