import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    notification: {
      create: vi.fn(),
      createMany: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  PER_PAGE,
  createNotification,
  notifyUsers,
  listForUser,
  unreadCount,
  markRead,
  markAllRead,
  deleteOld,
} from "@/lib/notifications";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.notification.create.mockImplementation(async (args) => ({
    id: 1,
    ...args.data,
  }));
  prisma.notification.createMany.mockResolvedValue({ count: 0 });
  prisma.notification.findMany.mockResolvedValue([]);
  prisma.notification.count.mockResolvedValue(0);
  prisma.notification.updateMany.mockResolvedValue({ count: 0 });
  prisma.notification.deleteMany.mockResolvedValue({ count: 0 });
});

describe("createNotification", () => {
  it("creates unread with trimmed text", async () => {
    const note = await createNotification(2, "  Assigned ", " Greeter ", "/x");
    expect(note.title).toBe("Assigned");
    expect(note.body).toBe("Greeter");
    expect(note.url).toBe("/x");
    expect(note.read).toBe(false);
  });

  it("stores a missing url as null", async () => {
    const note = await createNotification(2, "Title", "Body");
    expect(note.url).toBeNull();
  });

  it("rejects a bad user id", async () => {
    await expect(createNotification(0, "Title")).rejects.toThrow("Invalid user");
  });

  it("rejects an empty title", async () => {
    await expect(createNotification(2, "   ")).rejects.toThrow(
      "Title is required"
    );
  });
});

describe("notifyUsers", () => {
  it("creates one row per user", async () => {
    const result = await notifyUsers([2, 3, 4], "Game added", "MBB vs X", "/g");

    expect(result.created).toBe(3);
    const rows = prisma.notification.createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(3);
    expect(rows[0].title).toBe("Game added");
  });

  it("collapses duplicate ids", async () => {
    const result = await notifyUsers([2, 2, 3], "Title", "Body");
    expect(result.created).toBe(2);
  });

  it("drops invalid ids", async () => {
    const result = await notifyUsers([2, 0, null, "abc"], "Title", "Body");
    expect(result.userIds).toEqual([2]);
  });

  it("does nothing for an empty list", async () => {
    const result = await notifyUsers([], "Title", "Body");
    expect(result.created).toBe(0);
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it("handles a non-array", async () => {
    expect((await notifyUsers(null, "Title")).created).toBe(0);
  });

  it("rejects an empty title", async () => {
    await expect(notifyUsers([2], "  ")).rejects.toThrow("Title is required");
  });
});

describe("listForUser", () => {
  it("scopes to the user, newest first", async () => {
    await listForUser(2);
    const call = prisma.notification.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ userId: 2 });
    expect(call.orderBy).toEqual({ createdAt: "desc" });
  });

  it("can filter to unread", async () => {
    await listForUser(2, { unreadOnly: true });
    expect(prisma.notification.findMany.mock.calls[0][0].where.read).toBe(false);
  });

  it("pages", async () => {
    prisma.notification.count.mockResolvedValue(45);
    const result = await listForUser(2, { page: 2 });

    const call = prisma.notification.findMany.mock.calls[0][0];
    expect(call.skip).toBe(PER_PAGE);
    expect(call.take).toBe(PER_PAGE);
    expect(result.totalPages).toBe(3);
  });

  it("returns empty for a bad id", async () => {
    const result = await listForUser(0);
    expect(result.notifications).toEqual([]);
    expect(prisma.notification.findMany).not.toHaveBeenCalled();
  });
});

describe("unreadCount", () => {
  it("counts unread for the user", async () => {
    prisma.notification.count.mockResolvedValue(4);
    expect(await unreadCount(2)).toBe(4);
    expect(prisma.notification.count.mock.calls[0][0].where).toEqual({
      userId: 2,
      read: false,
    });
  });

  it("returns zero for a bad id", async () => {
    expect(await unreadCount("abc")).toBe(0);
  });
});

describe("markRead", () => {
  it("marks the owner's notification read", async () => {
    prisma.notification.findUnique.mockResolvedValue({
      id: 5,
      userId: 2,
      read: false,
    });
    prisma.notification.update.mockResolvedValue({ id: 5, read: true });

    const result = await markRead(5, 2);
    expect(result.read).toBe(true);
  });

  it("is a no-op when already read", async () => {
    prisma.notification.findUnique.mockResolvedValue({
      id: 5,
      userId: 2,
      read: true,
    });

    await markRead(5, 2);
    expect(prisma.notification.update).not.toHaveBeenCalled();
  });

  it("refuses someone else's notification", async () => {
    prisma.notification.findUnique.mockResolvedValue({
      id: 5,
      userId: 99,
      read: false,
    });

    await expect(markRead(5, 2)).rejects.toThrow("not found");
    expect(prisma.notification.update).not.toHaveBeenCalled();
  });

  it("rejects an unknown notification", async () => {
    prisma.notification.findUnique.mockResolvedValue(null);
    await expect(markRead(99, 2)).rejects.toThrow("not found");
  });

  it("rejects a bad id", async () => {
    await expect(markRead("abc", 2)).rejects.toThrow("Invalid notification");
  });
});

describe("markAllRead", () => {
  it("marks every unread one read", async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 3 });
    const result = await markAllRead(2);

    expect(result.updated).toBe(3);
    expect(prisma.notification.updateMany.mock.calls[0][0].where).toEqual({
      userId: 2,
      read: false,
    });
  });

  it("returns zero for a bad id", async () => {
    expect(await markAllRead(0)).toEqual({ updated: 0 });
  });
});

describe("deleteOld", () => {
  it("only deletes read notifications past the cutoff", async () => {
    prisma.notification.deleteMany.mockResolvedValue({ count: 7 });
    const result = await deleteOld(30);

    expect(result.deleted).toBe(7);
    const where = prisma.notification.deleteMany.mock.calls[0][0].where;
    expect(where.read).toBe(true);
    expect(where.createdAt.lt instanceof Date).toBe(true);
  });

  it("defaults to 90 days", async () => {
    await deleteOld();
    const cutoff = prisma.notification.deleteMany.mock.calls[0][0].where.createdAt.lt;
    const days = (Date.now() - cutoff.getTime()) / (24 * 60 * 60 * 1000);
    expect(Math.round(days)).toBe(90);
  });
});
