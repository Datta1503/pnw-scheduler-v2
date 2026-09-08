import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  renameLocation,
  setLocationActive,
  deleteLocation,
} from "@/lib/locations";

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
      const location = await setLocationActive(id, body.active);
      return NextResponse.json({ location });
    }

    if (typeof body?.name === "string") {
      const location = await renameLocation(id, body.name);
      return NextResponse.json({ location });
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
    const result = await deleteLocation(id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
