import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getGameForEdit, updateGame } from "@/lib/edit-game";
import { listActiveSports } from "@/lib/sports";
import { listActiveLocations } from "@/lib/locations";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET(request, { params }) {
  try {
    const user = await requireRole("admin", "coach");
    const { id } = await params;

    const game = await getGameForEdit(id, user);
    if (!game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    if (!game.canEdit) {
      return NextResponse.json(
        { error: "You can only edit games for your own sport" },
        { status: 403 }
      );
    }

    const [sports, locations] = await Promise.all([
      listActiveSports(),
      listActiveLocations(),
    ]);

    return NextResponse.json({
      game: game,
      sports: game.canChangeSport
        ? sports
        : sports.filter(function (sport) {
            return sport.id === game.sportId;
          }),
      locations: locations,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request, { params }) {
  try {
    const user = await requireRole("admin", "coach");
    const { id } = await params;
    const body = await request.json();

    const result = await updateGame(
      id,
      {
        opponent: body?.opponent,
        date: body?.date,
        time: body?.time,
        isHome: body?.isHome,
        sportId: body?.sportId,
        locationId: body?.locationId,
        venueText: body?.venueText,
      },
      user
    );

    return NextResponse.json({
      game: { id: result.game.id, opponent: result.game.opponent },
      timeChanged: result.timeChanged,
    });
  } catch (error) {
    return fail(error);
  }
}
