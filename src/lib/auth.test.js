import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";

const cookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

vi.mock("@/lib/db", () => {
  const prisma = {
    user: {
      findUnique: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/users";
import { signSession, COOKIE_NAME } from "@/lib/session";
import {
  login,
  logout,
  currentUser,
  requireUser,
  requireRole,
  requireAdmin,
} from "@/lib/auth";

let natHash;

beforeAll(async () => {
  process.env.SESSION_SECRET = "test-secret-value-for-vitest-only";
  natHash = await hashPassword("natpass");
});

beforeEach(() => {
  vi.clearAllMocks();
});

function natRow(overrides = {}) {
  return {
    id: 1,
    name: "Nat",
    username: "nat",
    passwordHash: natHash,
    role: "admin",
    phone: null,
    active: true,
    mustChangePassword: false,
    sportId: null,
    ...overrides,
  };
}

describe("login", () => {
  it("sets a cookie and returns the user without the hash", async () => {
    prisma.user.findUnique.mockResolvedValue(natRow());

    const user = await login("NAT", "natpass");

    expect(user.username).toBe("nat");
    expect(user.passwordHash).toBeUndefined();
    expect(cookieStore.set).toHaveBeenCalledWith(
      COOKIE_NAME,
      expect.any(String),
      expect.objectContaining({ httpOnly: true })
    );
  });

  it("rejects a wrong password", async () => {
    prisma.user.findUnique.mockResolvedValue(natRow());
    await expect(login("nat", "wrongpass")).rejects.toThrow(
      "Incorrect username or password"
    );
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("rejects an unknown user with the same message", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(login("ghost", "natpass")).rejects.toThrow(
      "Incorrect username or password"
    );
  });

  it("rejects a deactivated account", async () => {
    prisma.user.findUnique.mockResolvedValue(natRow({ active: false }));
    await expect(login("nat", "natpass")).rejects.toThrow("deactivated");
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("requires both fields", async () => {
    await expect(login("", "natpass")).rejects.toThrow("required");
    await expect(login("nat", "")).rejects.toThrow("required");
  });
});

describe("logout", () => {
  it("clears the cookie", async () => {
    await logout();
    expect(cookieStore.delete).toHaveBeenCalledWith(COOKIE_NAME);
  });
});

describe("currentUser", () => {
  it("returns null with no cookie", async () => {
    cookieStore.get.mockReturnValue(undefined);
    expect(await currentUser()).toBeNull();
  });

  it("returns null for a junk token", async () => {
    cookieStore.get.mockReturnValue({ value: "not.a.jwt" });
    expect(await currentUser()).toBeNull();
  });

  it("reads the user fresh from the database", async () => {
    const token = await signSession(natRow());
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow({ name: "Natalie" }));

    const user = await currentUser();

    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1 } })
    );
    expect(user.name).toBe("Natalie");
    expect(user.id).toBe(1);
  });

  it("returns null when the user was deleted", async () => {
    const token = await signSession(natRow());
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(null);

    expect(await currentUser()).toBeNull();
  });

  it("returns null when the user was deactivated after signing in", async () => {
    const token = await signSession(natRow());
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow({ active: false }));

    expect(await currentUser()).toBeNull();
  });

  it("never returns the password hash", async () => {
    const token = await signSession(natRow());
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow());

    const user = await currentUser();
    expect(user.passwordHash).toBeUndefined();
  });

  it("trusts the database role over the token role", async () => {
    const token = await signSession(natRow({ role: "admin" }));
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow({ role: "student" }));

    const user = await currentUser();
    expect(user.role).toBe("student");
  });
});

describe("requireUser", () => {
  it("throws 401 when signed out", async () => {
    cookieStore.get.mockReturnValue(undefined);
    await expect(requireUser()).rejects.toMatchObject({ status: 401 });
  });

  it("returns the user when signed in", async () => {
    const token = await signSession(natRow());
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow());

    const user = await requireUser();
    expect(user.id).toBe(1);
  });
});

describe("requireRole", () => {
  it("throws 403 for the wrong role", async () => {
    const token = await signSession(natRow({ role: "student" }));
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow({ role: "student" }));

    await expect(requireRole("admin")).rejects.toMatchObject({ status: 403 });
  });

  it("allows any listed role", async () => {
    const token = await signSession(natRow({ role: "coach" }));
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow({ role: "coach" }));

    const user = await requireRole("admin", "coach");
    expect(user.role).toBe("coach");
  });
});

describe("requireAdmin", () => {
  it("allows an admin", async () => {
    const token = await signSession(natRow());
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow());

    const user = await requireAdmin();
    expect(user.role).toBe("admin");
  });

  it("blocks a student", async () => {
    const token = await signSession(natRow({ role: "student" }));
    cookieStore.get.mockReturnValue({ value: token });
    prisma.user.findUnique.mockResolvedValue(natRow({ role: "student" }));

    await expect(requireAdmin()).rejects.toMatchObject({ status: 403 });
  });
});
