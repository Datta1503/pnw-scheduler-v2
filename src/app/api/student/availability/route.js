import { NextResponse } from "next/server";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { setAvailability } from "@/lib/availability";

export async function POST(request) {
  try {
    const user = await requireStudent();
    const body = await request.json();

    const gameId = Number(body?.gameId);

    const assigned = await prisma.gamePosition.findFirst({
      where: { gameId: gameId, assignedStudentId: user.id },
      include: { position: true },
    });

    if (assigned) {
      throw new Error(
        "You are already assigned to " +
          assigned.position.name +
          " for this game. Ask the athletics office to change it."
      );
    }

    const record = await setAvailability(
      gameId,
      user.id,
      body?.available,
      body?.positionIds
    );

    return NextResponse.json({ availability: record });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
