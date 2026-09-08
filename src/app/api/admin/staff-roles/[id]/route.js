import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  renameStaffRole,
  setStaffRoleActive,
  deleteStaffRole,
} from "@/lib/staff-roles";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function PATCH(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await request.json();

    if (typeof body?.active === "boolean") {
      const staffRole = await setStaffRoleActive(id, body.active);
      return NextResponse.json({ staffRole });
    }

    if (typeof body?.name === "string") {
      const staffRole = await renameStaffRole(id, body.name);
      return NextResponse.json({ staffRole });
    }

    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const result = await deleteStaffRole(id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
