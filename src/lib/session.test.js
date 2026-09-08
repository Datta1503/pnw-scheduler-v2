import { describe, it, expect, beforeAll, vi, afterEach } from "vitest";
import { SignJWT } from "jose";
import {
  signSession,
  verifySession,
  cookieOptions,
  COOKIE_NAME,
  SESSION_DAYS,
} from "@/lib/session";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-value-for-vitest-only";
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const nat = {
  id: 1,
  name: "Nat",
  username: "nat",
  role: "admin",
};

describe("signSession", () => {
  it("produces a three-part token", async () => {
    const token = await signSession(nat);
    expect(token.split(".")).toHaveLength(3);
  });

  it("throws without a user", async () => {
    await expect(signSession(null)).rejects.toThrow("without a user");
  });
});

describe("verifySession", () => {
  it("round-trips a user with a numeric id", async () => {
    const token = await signSession(nat);
    const session = await verifySession(token);

    expect(session.id).toBe(1);
    expect(typeof session.id).toBe("number");
    expect(session.role).toBe("admin");
    expect(session.username).toBe("nat");
  });

  it("never leaks a password hash", async () => {
    const token = await signSession({ ...nat, passwordHash: "secret" });
    const session = await verifySession(token);
    expect(session.passwordHash).toBeUndefined();
  });

  it("returns null for an empty token", async () => {
    expect(await verifySession(null)).toBeNull();
    expect(await verifySession("")).toBeNull();
  });

  it("returns null for a malformed token", async () => {
    expect(await verifySession("not.a.jwt")).toBeNull();
  });

  it("rejects a token signed with the wrong secret", async () => {
    const wrong = new TextEncoder().encode("some-other-secret-entirely");
    const token = await new SignJWT({ role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setExpirationTime("7d")
      .sign(wrong);

    expect(await verifySession(token)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
    const token = await new SignJWT({ role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("1")
      .setIssuedAt(Math.floor(Date.now() / 1000) - 60 * 60 * 24 * 30)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(secret);

    expect(await verifySession(token)).toBeNull();
  });

  it("rejects a token with a non-numeric subject", async () => {
    const secret = new TextEncoder().encode(process.env.SESSION_SECRET);
    const token = await new SignJWT({ role: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("abc")
      .setExpirationTime("7d")
      .sign(secret);

    expect(await verifySession(token)).toBeNull();
  });
});

describe("cookieOptions", () => {
  it("is httpOnly and lax", () => {
    const opts = cookieOptions();
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe("lax");
    expect(opts.path).toBe("/");
  });

  it("matches the session length", () => {
    expect(cookieOptions().maxAge).toBe(SESSION_DAYS * 24 * 60 * 60);
  });

  it("is not secure outside production", () => {
    expect(cookieOptions().secure).toBe(false);
  });

  it("is secure in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(cookieOptions().secure).toBe(true);
  });
});

describe("COOKIE_NAME", () => {
  it("is stable", () => {
    expect(COOKIE_NAME).toBe("pnw_session");
  });
});
