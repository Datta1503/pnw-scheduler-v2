import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    contact: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    user: { findMany: vi.fn() },
    staffMember: { findMany: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import {
  listContacts,
  createContact,
  updateContact,
  deleteContact,
  buildDirectory,
} from "@/lib/contacts";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.contact.findMany.mockResolvedValue([]);
  prisma.contact.findFirst.mockResolvedValue(null);
  prisma.user.findMany.mockResolvedValue([]);
  prisma.staffMember.findMany.mockResolvedValue([]);
});

describe("listContacts", () => {
  it("excludes inactive by default", async () => {
    await listContacts();
    expect(prisma.contact.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
  });

  it("can include inactive", async () => {
    await listContacts({ includeInactive: true });
    expect(prisma.contact.findMany.mock.calls[0][0].where).toEqual({});
  });
});

describe("createContact", () => {
  it("creates with all fields", async () => {
    prisma.contact.create.mockImplementation(async (args) => ({
      id: 1,
      ...args.data,
    }));

    const contact = await createContact({
      name: "  Dana Cole ",
      phone: " 219-555-0100 ",
      label: " Facilities ",
      note: " Gym keys ",
    });

    expect(contact.name).toBe("Dana Cole");
    expect(contact.phone).toBe("219-555-0100");
    expect(contact.label).toBe("Facilities");
    expect(contact.note).toBe("Gym keys");
    expect(contact.active).toBe(true);
  });

  it("stores blank optional fields as null", async () => {
    prisma.contact.create.mockImplementation(async (args) => ({
      id: 1,
      ...args.data,
    }));

    const contact = await createContact({ name: "Dana", phone: "", label: "" });
    expect(contact.phone).toBeNull();
    expect(contact.label).toBeNull();
  });

  it("requires a name", async () => {
    await expect(createContact({ name: "  " })).rejects.toThrow(
      "Name is required"
    );
  });

  it("blocks a case-different duplicate", async () => {
    prisma.contact.findFirst.mockResolvedValue({ id: 1, name: "Dana Cole" });
    await expect(createContact({ name: "dana cole" })).rejects.toThrow(
      "already in the directory"
    );
    expect(prisma.contact.create).not.toHaveBeenCalled();
  });

  it("rejects an overlong note", async () => {
    await expect(
      createContact({ name: "Dana", note: "x".repeat(201) })
    ).rejects.toThrow("Note is too long");
  });
});

describe("updateContact", () => {
  beforeEach(() => {
    prisma.contact.findUnique.mockResolvedValue({ id: 1, name: "Dana" });
    prisma.contact.update.mockImplementation(async (args) => ({
      id: 1,
      ...args.data,
    }));
  });

  it("changes the phone only", async () => {
    const contact = await updateContact(1, { phone: "219-555-0199" });
    expect(contact.phone).toBe("219-555-0199");
    expect(contact.name).toBeUndefined();
  });

  it("clears the phone when passed empty", async () => {
    const contact = await updateContact(1, { phone: "" });
    expect(contact.phone).toBeNull();
  });

  it("renames", async () => {
    const contact = await updateContact(1, { name: " Dana Cole " });
    expect(contact.name).toBe("Dana Cole");
  });

  it("blocks a rename onto another contact", async () => {
    prisma.contact.findFirst.mockResolvedValue({ id: 2, name: "Alex" });
    await expect(updateContact(1, { name: "Alex" })).rejects.toThrow(
      "Another contact"
    );
  });

  it("rejects an unknown contact", async () => {
    prisma.contact.findUnique.mockResolvedValue(null);
    await expect(updateContact(99, { name: "X" })).rejects.toThrow("not found");
  });

  it("rejects an empty update", async () => {
    await expect(updateContact(1, {})).rejects.toThrow("Nothing to update");
  });
});

describe("deleteContact", () => {
  it("deletes", async () => {
    prisma.contact.findUnique.mockResolvedValue({ id: 1, name: "Dana" });
    prisma.contact.delete.mockResolvedValue({ id: 1 });
    expect(await deleteContact(1)).toEqual({ id: 1, deleted: true });
  });

  it("rejects an unknown contact", async () => {
    prisma.contact.findUnique.mockResolvedValue(null);
    await expect(deleteContact(99)).rejects.toThrow("not found");
  });
});

describe("buildDirectory", () => {
  it("returns nothing when there is nobody", async () => {
    expect(await buildDirectory()).toEqual([]);
  });

  it("groups admins, coaches, and students separately", async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 1, name: "Nat", role: "admin", phone: "111", sport: null },
      { id: 2, name: "Zach", role: "coach", phone: "222", sport: { name: "MBB" } },
      { id: 3, name: "Sam", role: "student", phone: "333", sport: null },
    ]);

    const groups = await buildDirectory();
    const titles = groups.map(function (g) {
      return g.title;
    });

    expect(titles).toEqual(["Athletics office", "Coaches", "Student workers"]);
  });

  it("shows a coach's sport as the detail", async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 2, name: "Zach", role: "coach", phone: "222", sport: { name: "MBB" } },
    ]);

    const groups = await buildDirectory();
    expect(groups[0].people[0].detail).toBe("MBB");
  });

  it("groups staff by their role", async () => {
    prisma.staffMember.findMany.mockResolvedValue([
      { id: 5, name: "Dana", phone: "444", staffRole: { name: "Security" } },
      { id: 6, name: "Alex", phone: "555", staffRole: { name: "Athletic Trainer" } },
    ]);

    const groups = await buildDirectory();
    const titles = groups.map(function (g) {
      return g.title;
    });

    expect(titles).toEqual(["Athletic Trainer", "Security"]);
  });

  it("puts standalone contacts in their own group", async () => {
    prisma.contact.findMany.mockResolvedValue([
      { id: 9, name: "Facilities Desk", phone: "666", label: "Facilities", note: null },
    ]);

    const groups = await buildDirectory();
    expect(groups[0].title).toBe("Other contacts");
    expect(groups[0].people[0].source).toBe("contact");
    expect(groups[0].people[0].id).toBe(9);
  });

  it("puts students last", async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 3, name: "Sam", role: "student", phone: "333", sport: null },
      { id: 1, name: "Nat", role: "admin", phone: "111", sport: null },
    ]);
    prisma.contact.findMany.mockResolvedValue([
      { id: 9, name: "Facilities", phone: "666", label: null, note: null },
    ]);

    const groups = await buildDirectory();
    expect(groups[groups.length - 1].title).toBe("Student workers");
  });

  it("only includes active people", async () => {
    await buildDirectory();
    expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
    expect(prisma.staffMember.findMany.mock.calls[0][0].where).toEqual({
      active: true,
    });
  });
});
