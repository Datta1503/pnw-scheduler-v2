import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";

export const ROLES = ["admin", "coach", "student"];

const SALT_ROUNDS = 10;

export const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(40)
    .regex(/^[A-Za-z0-9._-]+$/, "Username may use letters, numbers, dot, dash, underscore"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100),
  role: z.enum(ROLES),
  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  sportId: z.number().int().positive().optional().nullable(),
});

export const passwordSchema = z
  .string()
  .min(6, "Password must be at least 6 characters")
  .max(100);

export function normalizeUsername(username) {
  return String(username ?? "").trim().toLowerCase();
}

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...rest } = user;
  return rest;
}

export function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

export async function findByUsername(username) {
  const uname = normalizeUsername(username);
  if (!uname) return null;
  return prisma.user.findUnique({ where: { username: uname } });
}

export async function findById(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;
  return prisma.user.findUnique({ where: { id: numericId } });
}

export async function createUser(input) {
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const data = parsed.data;
  const username = normalizeUsername(data.username);

  if (data.role === "coach" && !data.sportId) {
    throw new Error("A coach must be assigned a sport");
  }

  const sportId = data.role === "coach" ? data.sportId : null;

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    throw new Error("That username is already taken");
  }

  if (sportId) {
    const sport = await prisma.sport.findUnique({ where: { id: sportId } });
    if (!sport) throw new Error("That sport does not exist");
  }

  const passwordHash = await hashPassword(data.password);

  const created = await prisma.user.create({
    data: {
      name: data.name,
      username,
      passwordHash,
      role: data.role,
      phone: data.phone,
      sportId,
      mustChangePassword: false,
    },
  });

  return publicUser(created);
}

export async function listUsers({ role, search, page = 1, perPage = 10 } = {}) {
  const where = {};
  if (role) where.role = role;
  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { username: { contains: term, mode: "insensitive" } },
    ];
  }

  const currentPage = Math.max(1, Number(page) || 1);
  const take = Math.max(1, Number(perPage) || 10);
  const skip = (currentPage - 1) * take;

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { name: "asc" }],
      skip,
      take,
      include: { sport: true },
    }),
  ]);

  return {
    users: rows.map(publicUser),
    total,
    page: currentPage,
    perPage: take,
    totalPages: Math.max(1, Math.ceil(total / take)),
  };
}

export async function resetPassword(id, newPassword) {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const user = await findById(id);
  if (!user) throw new Error("User not found");

  const passwordHash = await hashPassword(parsed.data);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false },
  });

  return publicUser(updated);
}

export async function changeOwnPassword(id, newPassword) {
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0].message);
  }

  const user = await findById(id);
  if (!user) throw new Error("User not found");

  const passwordHash = await hashPassword(parsed.data);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false },
  });

  return publicUser(updated);
}

export async function setUserActive(id, active, actingUserId) {
  const user = await findById(id);
  if (!user) throw new Error("User not found");

  if (!active && Number(actingUserId) === user.id) {
    throw new Error("You cannot deactivate your own account");
  }

  if (!active && user.role === "admin") {
    const otherAdmins = await prisma.user.count({
      where: { role: "admin", active: true, id: { not: user.id } },
    });
    if (otherAdmins === 0) {
      throw new Error("Cannot deactivate the last active admin");
    }
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { active: Boolean(active) },
  });

  return publicUser(updated);
}

export async function deleteUser(id, actingUserId) {
  const user = await findById(id);
  if (!user) throw new Error("User not found");

  if (Number(actingUserId) === user.id) {
    throw new Error("You cannot delete your own account");
  }

  if (user.role === "admin") {
    const otherAdmins = await prisma.user.count({
      where: { role: "admin", active: true, id: { not: user.id } },
    });
    if (otherAdmins === 0) {
      throw new Error("Cannot delete the last active admin");
    }
  }

  await prisma.user.delete({ where: { id: user.id } });
  return { id: user.id, deleted: true };
}
