import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { listActiveSports } from "@/lib/sports";
import { listActivePositions } from "@/lib/positions";
import { listActiveLocations } from "@/lib/locations";
import { listActiveStaffRoles } from "@/lib/staff-roles";

export async function GET() {
  try {
    const user = await requireRole("admin", "coach");

    const [sports, positions, locations, staffRoles] = await Promise.all([
      listActiveSports(),
      listActivePositions(),
      listActiveLocations(),
      listActiveStaffRoles(),
    ]);

    const visibleSports =
      user.role === "coach" && user.sportId
        ? sports.filter(function (s) {
            return s.id === user.sportId;
          })
        : sports;

    return NextResponse.json({
      sports: visibleSports,
      positions: positions,
      locations: locations,
      staffRoles: staffRoles,
      role: user.role,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
