import { NextResponse } from "next/server";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { setAvailability } from "@/lib/availability";

export async function POST(request) {
  try {
    const user = await requireStudent();
    const body = await request.json();

    const gameId = Number(body?.gameId);
    const available = body?.available;
    const positionIds = Array.isArray(body?.positionIds)
      ? body.positionIds.map(Number)
      : [];

    const assigned = await prisma.gamePosition.findFirst({
      where: { gameId: gameId, assignedStudentId: user.id },
      include: { position: true, game: true },
    });

    let withdrewFrom = null;

    if (assigned) {
      const stillWants =
        available === true && positionIds.includes(assigned.positionId);

      if (!stillWants) {
        await prisma.gamePosition.update({
          where: { id: assigned.id },
          data: { assignedStudentId: null },
        });
        withdrewFrom = assigned.position.name;
      }
    }

    const record = await setAvailability(
      gameId,
      user.id,
      available,
      positionIds
    );

    return NextResponse.json({
      availability: record,
      withdrewFrom: withdrewFrom,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
