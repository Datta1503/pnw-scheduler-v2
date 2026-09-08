import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  renameSport,
  setSportColor,
  setSportActive,
  deleteSport,
} from "@/lib/sports";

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
      const sport = await setSportActive(id, body.active);
      return NextResponse.json({ sport });
    }

    if (typeof body?.color === "string") {
      const sport = await setSportColor(id, body.color);
      return NextResponse.json({ sport });
    }

    if (typeof body?.name === "string") {
      const sport = await renameSport(id, body.name);
      return NextResponse.json({ sport });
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
    const result = await deleteSport(id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
