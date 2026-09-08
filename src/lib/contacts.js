import { z } from "zod";
import { prisma } from "@/lib/db";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number is too long")
    .optional()
    .nullable()
    .transform(function (v) {
      return v ? v : null;
    }),
  label: z
    .string()
    .trim()
    .max(60, "Label is too long")
    .optional()
    .nullable()
    .transform(function (v) {
      return v ? v : null;
    }),
  note: z
    .string()
    .trim()
    .max(200, "Note is too long")
    .optional()
    .nullable()
    .transform(function (v) {
      return v ? v : null;
    }),
});

export async function listContacts({ includeInactive = false } = {}) {
  const where = includeInactive ? {} : { active: true };
  return prisma.contact.findMany({
    where: where,
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}

export async function createContact(input) {
  const parsed = contactSchema.safeParse({
    name: input && input.name,
    phone: input && input.phone,
    label: input && input.label,
    note: input && input.note,
  });

  if (!parsed.success) throw new Error(parsed.error.issues[0].message);

  const data = parsed.data;

  const duplicate = await prisma.contact.findFirst({
    where: { name: { equals: data.name, mode: "insensitive" } },
  });

  if (duplicate) throw new Error(data.name + " is already in the directory");

  return prisma.contact.create({
    data: { name: data.name, phone: data.phone, label: data.label, note: data.note, active: true },
  });
}

export async function updateContact(id, input) {
  const contactId = Number(id);
  const contact = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contact) throw new Error("Contact not found");

  const data = {};

  if (input && input.name !== undefined) {
    const parsed = contactSchema.shape.name.safeParse(input.name);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);

    const clash = await prisma.contact.findFirst({
      where: {
        name: { equals: parsed.data, mode: "insensitive" },
        id: { not: contactId },
      },
    });
    if (clash) throw new Error("Another contact already has that name");

    data.name = parsed.data;
  }

  if (input && input.phone !== undefined) {
    const parsed = contactSchema.shape.phone.safeParse(input.phone);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    data.phone = parsed.data;
  }

  if (input && input.label !== undefined) {
    const parsed = contactSchema.shape.label.safeParse(input.label);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    data.label = parsed.data;
  }

  if (input && input.note !== undefined) {
    const parsed = contactSchema.shape.note.safeParse(input.note);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
    data.note = parsed.data;
  }

  if (Object.keys(data).length === 0) throw new Error("Nothing to update");

  return prisma.contact.update({ where: { id: contactId }, data: data });
}

export async function deleteContact(id) {
  const contactId = Number(id);
  const contact = await prisma.contact.findUnique({ where: { id: contactId } });
  if (!contact) throw new Error("Contact not found");

  await prisma.contact.delete({ where: { id: contactId } });
  return { id: contactId, deleted: true };
}

export async function buildDirectory() {
  const [users, staff, contacts] = await Promise.all([
    prisma.user.findMany({
      where: { active: true },
      include: { sport: true },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    }),
    prisma.staffMember.findMany({
      where: { active: true },
      include: { staffRole: true },
      orderBy: { name: "asc" },
    }),
    listContacts(),
  ]);

  const groups = [];

  const byRole = { admin: [], coach: [], student: [] };

  for (const user of users) {
    byRole[user.role].push({
      key: "user-" + user.id,
      name: user.name,
      phone: user.phone,
      detail: user.sport ? user.sport.name : null,
      source: "account",
    });
  }

  if (byRole.admin.length > 0) {
    groups.push({ title: "Athletics office", people: byRole.admin });
  }
  if (byRole.coach.length > 0) {
    groups.push({ title: "Coaches", people: byRole.coach });
  }

  const byStaffRole = new Map();
  for (const member of staff) {
    const title = member.staffRole.name;
    if (!byStaffRole.has(title)) byStaffRole.set(title, []);
    byStaffRole.get(title).push({
      key: "staff-" + member.id,
      name: member.name,
      phone: member.phone,
      detail: null,
      source: "staff",
    });
  }

  for (const entry of Array.from(byStaffRole.entries()).sort(function (a, b) {
    return a[0].localeCompare(b[0]);
  })) {
    groups.push({ title: entry[0], people: entry[1] });
  }

  if (contacts.length > 0) {
    groups.push({
      title: "Other contacts",
      people: contacts.map(function (contact) {
        return {
          key: "contact-" + contact.id,
          id: contact.id,
          name: contact.name,
          phone: contact.phone,
          detail: contact.label,
          note: contact.note,
          source: "contact",
        };
      }),
    });
  }

  if (byRole.student.length > 0) {
    groups.push({ title: "Student workers", people: byRole.student });
  }

  return groups;
}
