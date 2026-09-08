import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listStaffByRole, createStaffMember } from "@/lib/staff-members";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET() {
  try {
    await requireAdmin();
    const roles = await listStaffByRole();
    return NextResponse.json({ roles });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const member = await createStaffMember({
      name: body?.name,
      phone: body?.phone,
      staffRoleId: body?.staffRoleId,
    });
    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
