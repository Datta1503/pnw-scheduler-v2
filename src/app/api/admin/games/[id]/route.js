import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { deleteGame } from "@/lib/games";

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const result = await deleteGame(id);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
