import { NextResponse } from "next/server";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { venueLabel } from "@/lib/games";
import { tabFor, countByTab } from "@/lib/game-views";
import { getCrewMap } from "@/lib/crew";
import {
  computeReportTime,
  formatTime,
  formatDate,
  describeOffset,
} from "@/lib/report-time";

export async function GET() {
  try {
    const user = await requireStudent();

    const slots = await prisma.gamePosition.findMany({
      where: { assignedStudentId: user.id },
      include: {
        position: true,
        game: { include: { sport: true, location: true } },
      },
    });

    const crewMap = await getCrewMap(
      slots.map(function (slot) {
        return slot.gameId;
      }),
      user.id
    );

    const now = new Date();

    const shifts = slots.map(function (slot) {
      const game = slot.game;
      const report = computeReportTime(
        game.startsAt,
        slot.position.reportOffsetMinutes
      );

      const crew = (crewMap.get(game.id) || []).filter(function (member) {
        return !member.isYou;
      });

      return {
        id: slot.id,
        gameId: game.id,
        opponent: game.opponent,
        startsAt: game.startsAt,
        date: formatDate(game.startsAt),
        time: formatTime(game.startsAt),
        isHome: game.isHome,
        venue: venueLabel(game),
        sport: game.sport ? game.sport.name : "",
        color: game.sport ? game.sport.color : "slate",
        position: slot.position.name,
        reportTime: formatTime(report),
        reportDate: formatDate(report),
        offsetLabel: describeOffset(slot.position.reportOffsetMinutes),
        tab: tabFor(game, now),
        crew: crew,
      };
    });

    shifts.sort(function (a, b) {
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });

    return NextResponse.json({
      shifts: shifts,
      counts: countByTab(
        slots.map(function (slot) {
          return slot.game;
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
