import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  updatePosition,
  setPositionActive,
  deletePosition,
} from "@/lib/positions";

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
      const position = await setPositionActive(id, body.active);
      return NextResponse.json({ position });
    }

    const patch = {};
    if (typeof body?.name === "string") patch.name = body.name;
    if (body?.reportOffsetMinutes !== undefined) {
      patch.reportOffsetMinutes = body.reportOffsetMinutes;
    }

    const position = await updatePosition(id, patch);
    return NextResponse.json({ position });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const result = await deletePosition(id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
