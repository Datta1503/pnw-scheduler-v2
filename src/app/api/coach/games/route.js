import { NextResponse } from "next/server";
import { requireCoach } from "@/lib/auth";
import { createGame, venueLabel } from "@/lib/games";
import { notifyGameAdded } from "@/lib/notify-events";
import { prisma } from "@/lib/db";
import { filterAndPage, countByTab } from "@/lib/game-views";
import { formatTime, formatDate } from "@/lib/report-time";

export async function POST(request) {
  try {
    const user = await requireCoach();

    if (!user.sportId) {
      throw new Error(
        "No sport is assigned to your account. Ask the athletics office."
      );
    }

    const body = await request.json();

    const game = await createGame(
      {
        opponent: body?.opponent,
        date: body?.date,
        time: body?.time,
        isHome: body?.isHome,
        sportId: user.sportId,
        locationId: body?.locationId,
        venueText: body?.venueText,
        positions: body?.positions,
        staffRoles: body?.staffRoles,
      },
      {
        restrictToSportId: user.sportId,
        needsPositions: true,
      }
    );

    await notifyGameAdded(game.id);

    return NextResponse.json({ game: game }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}

export async function GET(request) {
  try {
    const user = await requireCoach();
    const params = request.nextUrl.searchParams;
    const mineOnly = params.get("scope") !== "all";

    const where = {};
    if (mineOnly && user.sportId) where.sportId = user.sportId;

    const games = await prisma.game.findMany({
      where: where,
      include: {
        sport: true,
        location: true,
        positions: { select: { id: true, assignedStudentId: true } },
      },
    });

    const result = filterAndPage(games, {
      tab: params.get("tab") || "upcoming",
      search: params.get("search") || "",
      page: Number(params.get("page")) || 1,
    });

    return NextResponse.json({
      games: result.games.map(function (game) {
        return {
          id: game.id,
          opponent: game.opponent,
          date: formatDate(game.startsAt),
          time: formatTime(game.startsAt),
          isHome: game.isHome,
          venue: venueLabel(game),
          sport: game.sport ? game.sport.name : "",
          color: game.sport ? game.sport.color : "slate",
          isMine: game.sportId === user.sportId,
          slots: game.positions.length,
          filled: game.positions.filter(function (slot) {
            return slot.assignedStudentId;
          }).length,
        };
      }),
      counts: countByTab(games),
      tab: result.tab,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
