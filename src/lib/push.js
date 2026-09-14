import webpush from "web-push";
import { prisma } from "@/lib/db";

let configured = false;

function configure() {
  if (configured) return true;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;

  if (!publicKey || !privateKey || !subject) return false;

  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

export function pushConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
      process.env.VAPID_PRIVATE_KEY &&
      process.env.VAPID_SUBJECT
  );
}

export async function saveSubscription(userId, subscription) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Invalid user");

  const endpoint = subscription && subscription.endpoint;
  const keys = (subscription && subscription.keys) || {};

  if (!endpoint || !keys.p256dh || !keys.auth) {
    throw new Error("That subscription is missing its keys");
  }

  return prisma.pushSubscription.upsert({
    where: { endpoint: endpoint },
    create: {
      userId: uid,
      endpoint: endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
    update: { userId: uid, p256dh: keys.p256dh, auth: keys.auth },
  });
}

export async function removeSubscription(endpoint) {
  if (!endpoint) return { deleted: 0 };

  const result = await prisma.pushSubscription.deleteMany({
    where: { endpoint: String(endpoint) },
  });

  return { deleted: result.count };
}

export async function countSubscriptions(userId) {
  const uid = Number(userId);
  if (!Number.isInteger(uid) || uid <= 0) return 0;

  return prisma.pushSubscription.count({ where: { userId: uid } });
}

export async function sendToUsers(userIds, payload) {
  const ids = Array.from(
    new Set(
      (Array.isArray(userIds) ? userIds : [])
        .map(Number)
        .filter(function (id) {
          return Number.isInteger(id) && id > 0;
        })
    )
  );

  if (ids.length === 0) return { sent: 0, failed: 0, pruned: 0 };
  if (!configure()) return { sent: 0, failed: 0, pruned: 0, skipped: true };

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId: { in: ids } },
  });

  if (subscriptions.length === 0) return { sent: 0, failed: 0, pruned: 0 };

  const body = JSON.stringify({
    title: payload && payload.title ? String(payload.title) : "PNW Athletics",
    body: payload && payload.body ? String(payload.body) : "",
    url: payload && payload.url ? String(payload.url) : "/notifications",
    tag: payload && payload.tag ? String(payload.tag) : undefined,
  });

  let sent = 0;
  let failed = 0;
  const dead = [];

  const attempts = subscriptions.map(async function (subscription) {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        body
      );
      sent += 1;
    } catch (error) {
      const status = error && error.statusCode;
      if (status === 404 || status === 410) {
        dead.push(subscription.endpoint);
      } else {
        failed += 1;
      }
    }
  });

  await Promise.all(attempts);

  if (dead.length > 0) {
    await prisma.pushSubscription.deleteMany({
      where: { endpoint: { in: dead } },
    });
  }

  return { sent: sent, failed: failed, pruned: dead.length };
}

export async function sendToUser(userId, payload) {
  return sendToUsers([userId], payload);
}
