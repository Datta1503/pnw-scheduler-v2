import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listSports, createSport } from "@/lib/sports";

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
    const sports = await listSports({ search });
    return NextResponse.json({ sports });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const sport = await createSport(body?.name, body?.color);
    return NextResponse.json({ sport }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
