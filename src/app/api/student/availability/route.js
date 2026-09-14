import { NextResponse } from "next/server";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { setAvailability } from "@/lib/availability";
import { notifyWithdrawal } from "@/lib/notify-events";
import { venueLabel } from "@/lib/games";
import { tabFor, countByTab } from "@/lib/game-views";
import { formatTime, formatDate } from "@/lib/report-time";

export async function GET() {
  try {
    const user = await requireStudent();

    const rows = await prisma.availability.findMany({
      where: { userId: user.id },
      include: {
        positions: { include: { position: true } },
        game: {
          include: {
            sport: true,
            location: true,
            positions: { where: { assignedStudentId: user.id }, include: { position: true } },
          },
        },
      },
    });

    const now = new Date();

    const responses = rows.map(function (row) {
      const game = row.game;
      const assignedSlot = game.positions[0] || null;

      return {
        id: row.id,
        gameId: game.id,
        opponent: game.opponent,
        startsAt: game.startsAt,
        date: formatDate(game.startsAt),
        time: formatTime(game.startsAt),
        isHome: game.isHome,
        venue: venueLabel(game),
        sport: game.sport ? game.sport.name : "",
        color: game.sport ? game.sport.color : "slate",
        available: row.available,
        chosen: row.positions.map(function (entry) {
          return entry.position.name;
        }),
        assignedPosition: assignedSlot ? assignedSlot.position.name : null,
        tab: tabFor(game, now),
      };
    });

    responses.sort(function (a, b) {
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });

    return NextResponse.json({
      responses: responses,
      counts: countByTab(
        rows.map(function (row) {
          return row.game;
        }),
        now
      ),
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}

export async function POST(request) {
  try {
    const user = await requireStudent();
    const body = await request.json();

    const gameId = Number(body?.gameId);
    const available = body?.available;
    const positionIds = Array.isArray(body?.positionIds)
      ? body.positionIds.map(Number)
      : [];

    const game = await prisma.game.findUnique({
      where: { id: gameId },
      select: { startsAt: true },
    });

    if (!game) throw new Error("Game not found");

    if (new Date(game.startsAt).getTime() < Date.now()) {
      throw new Error("That game has already started");
    }

    const assigned = await prisma.gamePosition.findFirst({
      where: { gameId: gameId, assignedStudentId: user.id },
      include: { position: true },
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

    if (withdrewFrom) {
      await notifyWithdrawal(gameId, user.id, withdrewFrom);
    }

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
