import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  updateStaffMember,
  setStaffMemberActive,
  deleteStaffMember,
} from "@/lib/staff-members";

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
      const member = await setStaffMemberActive(id, body.active);
      return NextResponse.json({ member });
    }

    const patch = {};
    if (typeof body?.name === "string") patch.name = body.name;
    if ("phone" in (body ?? {})) patch.phone = body.phone;
    if (body?.staffRoleId !== undefined) patch.staffRoleId = body.staffRoleId;

    const member = await updateStaffMember(id, patch);
    return NextResponse.json({ member });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const result = await deleteStaffMember(id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
