import { NextResponse } from "next/server";
import { requireRole, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createGame, venueLabel } from "@/lib/games";
import { filterAndPage, countByTab } from "@/lib/game-views";
import { notifyGameAdded } from "@/lib/notify-events";
import { formatTime, formatDate } from "@/lib/report-time";

function shape(game) {
  return {
    id: game.id,
    opponent: game.opponent,
    startsAt: game.startsAt,
    date: formatDate(game.startsAt),
    time: formatTime(game.startsAt),
    isHome: game.isHome,
    venue: venueLabel(game),
    sportId: game.sportId,
    sport: game.sport ? game.sport.name : "",
    color: game.sport ? game.sport.color : "slate",
    slots: game.positions ? game.positions.length : 0,
    filled: game.positions
      ? game.positions.filter(function (p) {
          return p.assignedStudentId;
        }).length
      : 0,
  };
}

export async function GET(request) {
  try {
    const user = await requireRole("admin", "coach");
    const params = request.nextUrl.searchParams;

    const where = {};
    if (user.role === "coach" && user.sportId) {
      where.sportId = user.sportId;
    }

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
      sportId: params.get("sportId") || null,
      page: Number(params.get("page")) || 1,
    });

    return NextResponse.json({
      games: result.games.map(shape),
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

export async function POST(request) {
  try {
    await requireAdmin();
    const body = await request.json();

    const game = await createGame({
      opponent: body?.opponent,
      date: body?.date,
      time: body?.time,
      isHome: body?.isHome,
      sportId: body?.sportId,
      locationId: body?.locationId,
      venueText: body?.venueText,
      positions: body?.positions,
      staffRoles: body?.staffRoles,
    });

    await notifyGameAdded(game.id);

    return NextResponse.json({ game }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
