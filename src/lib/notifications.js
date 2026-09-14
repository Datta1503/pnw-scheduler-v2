import { prisma } from "@/lib/db";

export const PER_PAGE = 20;

export async function createNotification(userId, title, body, url) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Invalid user");
  if (!title || !String(title).trim()) throw new Error("Title is required");

  return prisma.notification.create({
    data: {
      userId: uid,
      title: String(title).trim(),
      body: String(body || "").trim(),
      url: url ? String(url) : null,
      read: false,
    },
  });
}

export async function notifyUsers(userIds, title, body, url) {
  const ids = Array.from(
    new Set(
      (Array.isArray(userIds) ? userIds : [])
        .map(Number)
        .filter(function (id) {
          return Number.isInteger(id) && id > 0;
        })
    )
  );

  if (ids.length === 0) return { created: 0, userIds: [] };
  if (!title || !String(title).trim()) throw new Error("Title is required");

  const cleanTitle = String(title).trim();
  const cleanBody = String(body || "").trim();
  const cleanUrl = url ? String(url) : null;

  await prisma.notification.createMany({
    data: ids.map(function (id) {
      return {
        userId: id,
        title: cleanTitle,
        body: cleanBody,
        url: cleanUrl,
        read: false,
      };
    }),
  });

  return { created: ids.length, userIds: ids };
}

export async function listForUser(userId, options) {
  const settings = options || {};
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) {
    return { notifications: [], total: 0, page: 1, totalPages: 1 };
  }

  const perPage = Math.max(1, Number(settings.perPage) || PER_PAGE);
  const page = Math.max(1, Number(settings.page) || 1);

  const where = { userId: uid };
  if (settings.unreadOnly) where.read = false;

  const [total, rows] = await Promise.all([
    prisma.notification.count({ where: where }),
    prisma.notification.findMany({
      where: where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);

  return {
    notifications: rows,
    total: total,
    page: page,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function unreadCount(userId) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) return 0;

  return prisma.notification.count({
    where: { userId: uid, read: false },
  });
}

export async function markRead(notificationId, userId) {
  const id = Number(notificationId);
  const uid = Number(userId);
  if (!Number.isInteger(id) || id <= 0) throw new Error("Invalid notification");

  const notification = await prisma.notification.findUnique({
    where: { id: id },
  });

  if (!notification) throw new Error("Notification not found");
  if (notification.userId !== uid) throw new Error("Notification not found");

  if (notification.read) return notification;

  return prisma.notification.update({
    where: { id: id },
    data: { read: true },
  });
}

export async function markAllRead(userId) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) return { updated: 0 };

  const result = await prisma.notification.updateMany({
    where: { userId: uid, read: false },
    data: { read: true },
  });

  return { updated: result.count };
}

export async function deleteOld(daysToKeep) {
  const days = Number(daysToKeep) || 90;
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const result = await prisma.notification.deleteMany({
    where: { createdAt: { lt: cutoff }, read: true },
  });

  return { deleted: result.count };
}
