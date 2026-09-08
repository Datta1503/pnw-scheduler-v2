import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireRole } from "@/lib/auth";
import { HEADERS } from "@/lib/parse-games";
import { listActiveSports } from "@/lib/sports";
import { listActiveLocations } from "@/lib/locations";

export async function GET() {
  try {
    const user = await requireRole("admin", "coach");

    const [sports, locations] = await Promise.all([
      listActiveSports(),
      listActiveLocations(),
    ]);

    const sportName =
      user.role === "coach" && user.sportId
        ? (sports.find(function (s) {
            return s.id === user.sportId;
          }) || {}).name || "Sport name"
        : (sports[0] || {}).name || "Sport name";

    const locationName = (locations[0] || {}).name || "Venue name";

    const example = [
      {
        Date: "2026-11-14",
        Time: "2:00 PM",
        Opponent: "Wisconsin-Parkside",
        Location: locationName,
        "Home/Away": "Home",
        Sport: sportName,
      },
      {
        Date: "2026-11-21",
        Time: "7:00 PM",
        Opponent: "Calumet College",
        Location: "Their gym name",
        "Home/Away": "Away",
        Sport: sportName,
      },
    ];

    const sheet = XLSX.utils.json_to_sheet(example, { header: HEADERS });
    sheet["!cols"] = HEADERS.map(function () {
      return { wch: 22 };
    });

    const reference = XLSX.utils.json_to_sheet(
      sports.map(function (sport, index) {
        return {
          Sports: sport.name,
          Locations: locations[index] ? locations[index].name : "",
        };
      })
    );
    reference["!cols"] = [{ wch: 26 }, { wch: 26 }];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, "Games");
    XLSX.utils.book_append_sheet(workbook, reference, "Valid names");

    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="pnw-schedule-template.xlsx"',
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
