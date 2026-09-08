import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listUsers, createUser } from "@/lib/users";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET(request) {
  try {
    await requireAdmin();
    const params = request.nextUrl.searchParams;
    const result = await listUsers({
      role: params.get("role") || undefined,
      search: params.get("search") || undefined,
      page: Number(params.get("page")) || 1,
      perPage: 10,
    });
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();
    const user = await createUser({
      name: body?.name,
      username: body?.username,
      password: body?.password,
      role: body?.role,
      phone: body?.phone,
      sportId: body?.sportId ? Number(body.sportId) : null,
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
