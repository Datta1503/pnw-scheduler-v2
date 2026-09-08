import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listStaffRoles, createStaffRole } from "@/lib/staff-roles";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET(request) {
  try {
    await requireAdmin();
    const search = request.nextUrl.searchParams.get("search") ?? "";
    const staffRoles = await listStaffRoles({ search });
    return NextResponse.json({ staffRoles });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const staffRole = await createStaffRole(body?.name);
    return NextResponse.json({ staffRole }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
