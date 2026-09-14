import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { notifyStaffingComplete } from "@/lib/notify-events";

export async function POST(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const gameId = Number(id);

    const game = await prisma.game.findUnique({ where: { id: gameId } });
    if (!game) throw new Error("Game not found");

    if (game.staffingCompleteAt) {
      throw new Error("Staffing was already marked complete for this game");
    }

    const result = await notifyStaffingComplete(gameId);

    await prisma.game.update({
      where: { id: gameId },
      data: { staffingCompleteAt: new Date() },
    });

    return NextResponse.json({
      completed: true,
      notified: result.created,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;

    await prisma.game.update({
      where: { id: Number(id) },
      data: { staffingCompleteAt: null },
    });

    return NextResponse.json({ completed: false });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
