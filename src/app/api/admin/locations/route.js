import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listLocations, createLocation } from "@/lib/locations";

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
    const locations = await listLocations({ search });
    return NextResponse.json({ locations });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const location = await createLocation(body?.name);
    return NextResponse.json({ location }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
