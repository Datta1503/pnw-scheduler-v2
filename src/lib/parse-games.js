export const HEADERS = ["Date", "Time", "Opponent", "Location", "Home/Away", "Sport"];

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function pad(value) {
  return String(value).padStart(2, "0");
}

export function excelSerialToParts(serial) {
  const whole = Math.floor(serial);
  const fraction = serial - whole;

  const utc = new Date(Date.UTC(1899, 11, 30) + whole * 86400000);
  const date =
    utc.getUTCFullYear() +
    "-" +
    pad(utc.getUTCMonth() + 1) +
    "-" +
    pad(utc.getUTCDate());

  const totalMinutes = Math.round(fraction * 24 * 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;

  return { date: date, time: pad(hours) + ":" + pad(minutes) };
}

export function parseDateCell(value) {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return (
      value.getUTCFullYear() +
      "-" +
      pad(value.getUTCMonth() + 1) +
      "-" +
      pad(value.getUTCDate())
    );
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 1 || value > 100000) return null;
    return excelSerialToParts(value).date;
  }

  const text = String(value).trim();
  if (!text) return null;

  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return iso[1] + "-" + pad(iso[2]) + "-" + pad(iso[3]);
  }

  const slash = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slash) {
    let year = Number(slash[3]);
    if (year < 100) year += 2000;
    return year + "-" + pad(slash[1]) + "-" + pad(slash[2]);
  }

  const named = text.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (named) {
    const month = MONTHS[named[1].slice(0, 3).toLowerCase()];
    if (!month) return null;
    return named[3] + "-" + pad(month) + "-" + pad(named[2]);
  }

  return null;
}

export function parseTimeCell(value) {
  if (value === null || value === undefined || value === "") return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return pad(value.getUTCHours()) + ":" + pad(value.getUTCMinutes());
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return excelSerialToParts(value).time;
  }

  const text = String(value).trim().toLowerCase();
  if (!text) return null;

  const withMeridiem = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (withMeridiem) {
    let hours = Number(withMeridiem[1]);
    const minutes = withMeridiem[2] ? Number(withMeridiem[2]) : 0;
    if (hours < 1 || hours > 12 || minutes > 59) return null;
    if (withMeridiem[3] === "pm" && hours !== 12) hours += 12;
    if (withMeridiem[3] === "am" && hours === 12) hours = 0;
    return pad(hours) + ":" + pad(minutes);
  }

  const military = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (military) {
    const hours = Number(military[1]);
    const minutes = Number(military[2]);
    if (hours > 23 || minutes > 59) return null;
    return pad(hours) + ":" + pad(minutes);
  }

  return null;
}

export function parseHomeAway(value) {
  const text = String(value === null || value === undefined ? "" : value)
    .trim()
    .toLowerCase();

  if (!text) return null;
  if (text === "h" || text === "home") return true;
  if (text === "a" || text === "away") return false;
  return null;
}

function matchByName(list, name) {
  const target = String(name || "").trim().toLowerCase();
  if (!target) return null;
  return (
    list.find(function (item) {
      return item.name.trim().toLowerCase() === target;
    }) || null
  );
}

export function parseGameRows(rows, catalogs) {
  const sports = (catalogs && catalogs.sports) || [];
  const locations = (catalogs && catalogs.locations) || [];

  const valid = [];
  const errors = [];

  const list = Array.isArray(rows) ? rows : [];

  list.forEach(function (row, index) {
    const rowNumber = index + 2;
    const problems = [];

    const opponent = String(row.Opponent || "").trim();
    if (!opponent) problems.push("Opponent is missing");

    const date = parseDateCell(row.Date);
    if (!date) problems.push("Date is missing or not a date");

    const time = parseTimeCell(row.Time);
    if (!time) problems.push("Time is missing or not a time");

    const isHome = parseHomeAway(row["Home/Away"]);
    if (isHome === null) problems.push("Home/Away must be Home or Away");

    const sport = matchByName(sports, row.Sport);
    if (!sport) {
      problems.push(
        row.Sport
          ? "Sport " + String(row.Sport).trim() + " is not in the catalog"
          : "Sport is missing"
      );
    }

    const rawLocation = String(row.Location || "").trim();
    let locationId = null;
    let venueText = null;

    if (isHome === true) {
      const location = matchByName(locations, rawLocation);
      if (!location) {
        problems.push(
          rawLocation
            ? "Location " + rawLocation + " is not in the catalog"
            : "Home games need a location from the catalog"
        );
      } else {
        locationId = location.id;
      }
    } else if (isHome === false) {
      if (!rawLocation) {
        problems.push("Away games need a venue");
      } else {
        venueText = rawLocation;
      }
    }

    if (problems.length > 0) {
      errors.push({
        row: rowNumber,
        opponent: opponent || "(no opponent)",
        problems: problems,
      });
      return;
    }

    valid.push({
      row: rowNumber,
      opponent: opponent,
      date: date,
      time: time,
      isHome: isHome,
      sportId: sport.id,
      sportName: sport.name,
      sportColor: sport.color || "slate",
      locationId: locationId,
      venueText: venueText,
      venueLabel: locationId
        ? matchByName(locations, rawLocation).name
        : venueText,
    });
  });

  const seen = new Map();
  const duplicates = [];

  for (const game of valid) {
    const key =
      game.date + "|" + game.time + "|" + game.sportId + "|" + game.opponent.toLowerCase();
    if (seen.has(key)) {
      duplicates.push({ row: game.row, opponent: game.opponent, firstRow: seen.get(key) });
    } else {
      seen.set(key, game.row);
    }
  }

  return { valid: valid, errors: errors, duplicates: duplicates };
}
