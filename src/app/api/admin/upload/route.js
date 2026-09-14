import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireRole } from "@/lib/auth";
import { listActiveSports } from "@/lib/sports";
import { listActiveLocations } from "@/lib/locations";
import { parseGameRows, HEADERS } from "@/lib/parse-games";
import { createGamesFromParsed } from "@/lib/import-games";
import { notifyScheduleUploaded } from "@/lib/notify-events";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 500;

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

async function loadCatalogs(user) {
  const [sports, locations] = await Promise.all([
    listActiveSports(),
    listActiveLocations(),
  ]);

  const visibleSports =
    user.role === "coach" && user.sportId
      ? sports.filter(function (sport) {
          return sport.id === user.sportId;
        })
      : sports;

  return { sports: visibleSports, locations: locations };
}

export async function POST(request) {
  try {
    const user = await requireRole("admin", "coach");

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file.arrayBuffer !== "function") {
      throw new Error("Choose a spreadsheet to upload");
    }

    if (file.size > MAX_BYTES) {
      throw new Error("That file is too large. Keep it under 2 MB.");
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    let workbook;
    try {
      workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
    } catch {
      throw new Error("Could not read that file. Is it an Excel or CSV file?");
    }

    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("That file has no sheets");

    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
      defval: "",
      raw: false,
    });

    if (rows.length === 0) {
      throw new Error("That sheet has no rows below the header");
    }

    if (rows.length > MAX_ROWS) {
      throw new Error("That file has more than " + MAX_ROWS + " rows");
    }

    const headerKeys = Object.keys(rows[0]);
    const missing = HEADERS.filter(function (header) {
      return !headerKeys.includes(header);
    });

    if (missing.length > 0) {
      throw new Error("Missing column" + (missing.length === 1 ? " " : "s ") + missing.join(", "));
    }

    const catalogs = await loadCatalogs(user);
    const result = parseGameRows(rows, catalogs);

    return NextResponse.json({
      valid: result.valid,
      errors: result.errors,
      duplicates: result.duplicates,
      totalRows: rows.length,
      fileName: file.name || "upload",
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request) {
  try {
    const user = await requireRole("admin", "coach");
    const body = await request.json();

    const games = Array.isArray(body?.games) ? body.games : [];
    if (games.length === 0) throw new Error("Nothing to import");

    const catalogs = await loadCatalogs(user);
    const sportIds = new Set(
      catalogs.sports.map(function (sport) {
        return sport.id;
      })
    );
    const locationIds = new Set(
      catalogs.locations.map(function (location) {
        return location.id;
      })
    );

    for (const game of games) {
      if (!sportIds.has(Number(game.sportId))) {
        throw new Error("One of those games has a sport you cannot add");
      }
      if (game.locationId && !locationIds.has(Number(game.locationId))) {
        throw new Error("One of those games has an unknown location");
      }
    }

    const result = await createGamesFromParsed(games, {
      skipExisting: body?.skipExisting !== false,
      restrictToSportId: user.role === "coach" ? user.sportId : null,
    });

    if (result.gameIds.length > 0) {
      await notifyScheduleUploaded(result.gameIds);
    }

    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
