import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { venueLabel } from "@/lib/games";
import { localDayKey } from "@/lib/game-views";
import { formatTime } from "@/lib/report-time";

export async function GET() {
  try {
    await requireUser();

    const games = await prisma.game.findMany({
      include: { sport: true, location: true },
      orderBy: { startsAt: "asc" },
    });

    return NextResponse.json({
      games: games.map(function (game) {
        return {
          id: game.id,
          opponent: game.opponent,
          dayKey: localDayKey(game.startsAt),
          time: formatTime(game.startsAt),
          isHome: game.isHome,
          venue: venueLabel(game),
          sport: game.sport ? game.sport.name : "",
          color: game.sport ? game.sport.color : "slate",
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
