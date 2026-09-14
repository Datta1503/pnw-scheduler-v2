import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("web-push", () => {
  const mock = {
    setVapidDetails: vi.fn(),
    sendNotification: vi.fn(),
  };
  return { default: mock, ...mock };
});

vi.mock("@/lib/db", () => {
  const prisma = {
    pushSubscription: {
      upsert: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import webpush from "web-push";
import { prisma } from "@/lib/db";
import {
  pushConfigured,
  saveSubscription,
  removeSubscription,
  countSubscriptions,
  sendToUsers,
  sendToUser,
} from "@/lib/push";

function subRow(id, endpoint) {
  return {
    id: id,
    userId: 2,
    endpoint: endpoint,
    p256dh: "key" + id,
    auth: "auth" + id,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = "test-public";
  process.env.VAPID_PRIVATE_KEY = "test-private";
  process.env.VAPID_SUBJECT = "mailto:test@example.com";

  prisma.pushSubscription.upsert.mockImplementation(async (args) => ({
    id: 1,
    ...args.create,
  }));
  prisma.pushSubscription.findMany.mockResolvedValue([]);
  prisma.pushSubscription.deleteMany.mockResolvedValue({ count: 0 });
  prisma.pushSubscription.count.mockResolvedValue(0);
  webpush.sendNotification.mockResolvedValue({});
});

describe("pushConfigured", () => {
  it("is true when all three variables are set", () => {
    expect(pushConfigured()).toBe(true);
  });

  it("is false when the private key is missing", () => {
    delete process.env.VAPID_PRIVATE_KEY;
    expect(pushConfigured()).toBe(false);
  });
});

describe("saveSubscription", () => {
  it("upserts on endpoint", async () => {
    await saveSubscription(2, {
      endpoint: "https://push.example/abc",
      keys: { p256dh: "p", auth: "a" },
    });

    const call = prisma.pushSubscription.upsert.mock.calls[0][0];
    expect(call.where).toEqual({ endpoint: "https://push.example/abc" });
    expect(call.create.userId).toBe(2);
    expect(call.update.p256dh).toBe("p");
  });

  it("rejects a subscription with no keys", async () => {
    await expect(
      saveSubscription(2, { endpoint: "https://push.example/abc" })
    ).rejects.toThrow("missing its keys");
  });

  it("rejects a bad user id", async () => {
    await expect(saveSubscription(0, {})).rejects.toThrow("Invalid user");
  });
});

describe("removeSubscription", () => {
  it("deletes by endpoint", async () => {
    prisma.pushSubscription.deleteMany.mockResolvedValue({ count: 1 });
    const result = await removeSubscription("https://push.example/abc");
    expect(result.deleted).toBe(1);
  });

  it("does nothing without an endpoint", async () => {
    expect(await removeSubscription(null)).toEqual({ deleted: 0 });
    expect(prisma.pushSubscription.deleteMany).not.toHaveBeenCalled();
  });
});

describe("countSubscriptions", () => {
  it("counts for the user", async () => {
    prisma.pushSubscription.count.mockResolvedValue(2);
    expect(await countSubscriptions(2)).toBe(2);
  });

  it("returns zero for a bad id", async () => {
    expect(await countSubscriptions("abc")).toBe(0);
  });
});

describe("sendToUsers", () => {
  it("sends to every subscription a user has", async () => {
    prisma.pushSubscription.findMany.mockResolvedValue([
      subRow(1, "https://push.example/one"),
      subRow(2, "https://push.example/two"),
    ]);

    const result = await sendToUsers([2], { title: "Hi", body: "There" });

    expect(result.sent).toBe(2);
    expect(webpush.sendNotification).toHaveBeenCalledTimes(2);
  });

  it("sends the payload as JSON with a default url", async () => {
    prisma.pushSubscription.findMany.mockResolvedValue([
      subRow(1, "https://push.example/one"),
    ]);

    await sendToUsers([2], { title: "Assigned", body: "Greeter" });

    const payload = JSON.parse(webpush.sendNotification.mock.calls[0][1]);
    expect(payload.title).toBe("Assigned");
    expect(payload.url).toBe("/notifications");
  });

  it("prunes subscriptions that return 410", async () => {
    prisma.pushSubscription.findMany.mockResolvedValue([
      subRow(1, "https://push.example/dead"),
      subRow(2, "https://push.example/live"),
    ]);

    webpush.sendNotification.mockImplementation(async (subscription) => {
      if (subscription.endpoint.includes("dead")) {
        const error = new Error("Gone");
        error.statusCode = 410;
        throw error;
      }
      return {};
    });

    const result = await sendToUsers([2], { title: "Hi" });

    expect(result.sent).toBe(1);
    expect(result.pruned).toBe(1);
    expect(prisma.pushSubscription.deleteMany.mock.calls[0][0].where).toEqual({
      endpoint: { in: ["https://push.example/dead"] },
    });
  });

  it("counts other errors as failures without pruning", async () => {
    prisma.pushSubscription.findMany.mockResolvedValue([
      subRow(1, "https://push.example/one"),
    ]);

    webpush.sendNotification.mockImplementation(async () => {
      const error = new Error("Server error");
      error.statusCode = 500;
      throw error;
    });

    const result = await sendToUsers([2], { title: "Hi" });

    expect(result.failed).toBe(1);
    expect(result.pruned).toBe(0);
    expect(prisma.pushSubscription.deleteMany).not.toHaveBeenCalled();
  });

  it("does nothing when nobody has a subscription", async () => {
    const result = await sendToUsers([2], { title: "Hi" });
    expect(result).toEqual({ sent: 0, failed: 0, pruned: 0 });
    expect(webpush.sendNotification).not.toHaveBeenCalled();
  });

  it("collapses duplicate user ids", async () => {
    prisma.pushSubscription.findMany.mockResolvedValue([]);
    await sendToUsers([2, 2, 3], { title: "Hi" });
    expect(prisma.pushSubscription.findMany.mock.calls[0][0].where).toEqual({
      userId: { in: [2, 3] },
    });
  });

  it("does nothing for an empty list", async () => {
    const result = await sendToUsers([], { title: "Hi" });
    expect(result.sent).toBe(0);
    expect(prisma.pushSubscription.findMany).not.toHaveBeenCalled();
  });

  it("handles a non-array", async () => {
    expect((await sendToUsers(null, { title: "Hi" })).sent).toBe(0);
  });
});

describe("sendToUser", () => {
  it("sends to one user", async () => {
    prisma.pushSubscription.findMany.mockResolvedValue([
      subRow(1, "https://push.example/one"),
    ]);

    const result = await sendToUser(2, { title: "Hi" });
    expect(result.sent).toBe(1);
  });
});
