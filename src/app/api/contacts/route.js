import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { buildDirectory, createContact } from "@/lib/contacts";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET() {
  try {
    const user = await requireRole("admin", "coach");
    const groups = await buildDirectory();
    return NextResponse.json({ groups: groups, canEdit: user.role === "admin" });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireRole("admin");
    const body = await request.json();

    const contact = await createContact({
      name: body?.name,
      phone: body?.phone,
      label: body?.label,
      note: body?.note,
    });

    return NextResponse.json({ contact: contact }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
