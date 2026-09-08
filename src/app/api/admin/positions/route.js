import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listPositions, createPosition } from "@/lib/positions";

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
    const positions = await listPositions({ search });
    return NextResponse.json({ positions });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const position = await createPosition(
      body?.name,
      body?.reportOffsetMinutes ?? 60
    );
    return NextResponse.json({ position }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
