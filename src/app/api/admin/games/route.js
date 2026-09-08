import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createGame } from "@/lib/games";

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

    return NextResponse.json({ game }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
