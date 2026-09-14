import { NextResponse } from "next/server";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { venueLabel } from "@/lib/games";
import { filterAndPage, countByTab } from "@/lib/game-views";
import { formatTime, formatDate, computeReportTime } from "@/lib/report-time";
import { getCrewMap } from "@/lib/crew";

export async function GET(request) {
  try {
    const user = await requireStudent();
    const params = request.nextUrl.searchParams;

    const games = await prisma.game.findMany({
      include: {
        sport: true,
        location: true,
        positions: {
          include: { position: true },
        },
        availability: {
          where: { userId: user.id },
          include: { positions: true },
        },
      },
    });

    const result = filterAndPage(games, {
      tab: params.get("tab") || "upcoming",
      search: params.get("search") || "",
      page: Number(params.get("page")) || 1,
    });

    const crewMap = await getCrewMap(
      result.games.map(function (game) {
        return game.id;
      }),
      user.id
    );

    const now = Date.now();

    const shaped = result.games.map(function (game) {
      const seen = new Map();
      for (const slot of game.positions) {
        if (!seen.has(slot.positionId)) {
          seen.set(slot.positionId, {
            id: slot.positionId,
            name: slot.position.name,
            reportOffsetMinutes: slot.position.reportOffsetMinutes,
            reportTime: formatTime(
              computeReportTime(game.startsAt, slot.position.reportOffsetMinutes)
            ),
            slots: 0,
          });
        }
        seen.get(slot.positionId).slots += 1;
      }

      const response = game.availability[0] || null;

      const assignedSlot = game.positions.find(function (slot) {
        return slot.assignedStudentId === user.id;
      });

      return {
        id: game.id,
        opponent: game.opponent,
        date: formatDate(game.startsAt),
        time: formatTime(game.startsAt),
        isHome: game.isHome,
        venue: venueLabel(game),
        sport: game.sport ? game.sport.name : "",
        color: game.sport ? game.sport.color : "slate",
        offeredPositions: Array.from(seen.values()),
        responded: Boolean(response),
        available: response ? response.available : null,
        chosenPositionIds: response
          ? response.positions.map(function (p) {
              return p.positionId;
            })
          : [],
        assignedPositionId: assignedSlot ? assignedSlot.positionId : null,
        past: new Date(game.startsAt).getTime() < now,
        crew: (crewMap.get(game.id) || []).filter(function (member) {
          return !member.isYou;
        }),
      };
    });

    return NextResponse.json({
      games: shaped,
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
