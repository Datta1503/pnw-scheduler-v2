import { NextResponse } from "next/server";
import { requireCoach } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { venueLabel } from "@/lib/games";
import { computeReportTime, formatTime, formatDate } from "@/lib/report-time";

export async function GET(request, { params }) {
  try {
    const user = await requireCoach();
    const { id } = await params;
    const gameId = Number(id);

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      include: {
        sport: true,
        location: true,
        positions: {
          include: { position: true, assignedStudent: true },
          orderBy: [{ positionId: "asc" }, { slotIndex: "asc" }],
        },
        staff: {
          include: { staffRole: true, assignedMember: true },
          orderBy: [{ staffRoleId: "asc" }, { slotIndex: "asc" }],
        },
      },
    });

    if (!game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    const isMine = game.sportId === user.sportId;

    return NextResponse.json({
      game: {
        id: game.id,
        opponent: game.opponent,
        date: formatDate(game.startsAt),
        time: formatTime(game.startsAt),
        isHome: game.isHome,
        venue: venueLabel(game),
        sport: game.sport ? game.sport.name : "",
        color: game.sport ? game.sport.color : "slate",
        isMine: isMine,
      },
      positions: game.positions.map(function (slot) {
        return {
          id: slot.id,
          name: slot.position.name,
          slotIndex: slot.slotIndex,
          reportTime: formatTime(
            computeReportTime(game.startsAt, slot.position.reportOffsetMinutes)
          ),
          student: slot.assignedStudent ? slot.assignedStudent.name : null,
        };
      }),
      staff: game.staff.map(function (slot) {
        return {
          id: slot.id,
          role: slot.staffRole.name,
          slotIndex: slot.slotIndex,
          member: slot.assignedMember ? slot.assignedMember.name : null,
        };
      }),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
