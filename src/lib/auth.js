import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  COOKIE_NAME,
  signSession,
  verifySession,
  cookieOptions,
} from "@/lib/session";
import { verifyPassword, normalizeUsername, publicUser } from "@/lib/users";

export async function login(username, password) {
  const uname = normalizeUsername(username);
  if (!uname || !password) {
    throw new Error("Username and password are required");
  }

  const user = await prisma.user.findUnique({ where: { username: uname } });
  if (!user) throw new Error("Incorrect username or password");

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) throw new Error("Incorrect username or password");

  if (!user.active) {
    throw new Error("This account has been deactivated");
  }

  const token = await signSession(user);
  const store = await cookies();
  store.set(COOKIE_NAME, token, cookieOptions());

  return publicUser(user);
}

export async function logout() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function currentUser() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const session = await verifySession(token);
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: { sport: true },
  });

  if (!user || !user.active) return null;

  return publicUser(user);
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) {
    const error = new Error("Not signed in");
    error.status = 401;
    throw error;
  }
  return user;
}

export async function requireRole(...roles) {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    const error = new Error("You do not have access to this");
    error.status = 403;
    throw error;
  }
  return user;
}

export async function requireAdmin() {
  return requireRole("admin");
}

export async function requireCoach() {
  return requireRole("coach");
}

export async function requireStudent() {
  return requireRole("student");
}
