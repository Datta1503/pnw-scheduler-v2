import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { updateContact, deleteContact } from "@/lib/contacts";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function PATCH(request, { params }) {
  try {
    await requireRole("admin");
    const { id } = await params;
    const body = await request.json();

    const patch = {};
    if (typeof body?.name === "string") patch.name = body.name;
    if ("phone" in (body ?? {})) patch.phone = body.phone;
    if ("label" in (body ?? {})) patch.label = body.label;
    if ("note" in (body ?? {})) patch.note = body.note;

    const contact = await updateContact(id, patch);
    return NextResponse.json({ contact: contact });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireRole("admin");
    const { id } = await params;
    const result = await deleteContact(id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
