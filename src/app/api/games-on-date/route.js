import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { listGamesOnDate, venueLabel } from "@/lib/games";
import { formatTime } from "@/lib/report-time";

export async function GET(request) {
  try {
    await requireRole("admin", "coach");

    const date = request.nextUrl.searchParams.get("date");
    if (!date) return NextResponse.json({ games: [] });

    const games = await listGamesOnDate(date);

    return NextResponse.json({
      games: games.map(function (game) {
        return {
          id: game.id,
          opponent: game.opponent,
          time: formatTime(game.startsAt),
          venue: venueLabel(game),
          isHome: game.isHome,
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
