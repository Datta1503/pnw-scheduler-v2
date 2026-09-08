import { describe, it, expect } from "vitest";
import {
  HEADERS,
  excelSerialToParts,
  parseDateCell,
  parseTimeCell,
  parseHomeAway,
  parseGameRows,
} from "@/lib/parse-games";

const catalogs = {
  sports: [
    { id: 1, name: "Men's Basket Ball", color: "blue" },
    { id: 2, name: "Ice Hockey", color: "sky" },
  ],
  locations: [
    { id: 10, name: "The Kube" },
    { id: 11, name: "Dowling" },
  ],
};

function row(overrides) {
  return {
    Date: "2026-11-14",
    Time: "2:00 PM",
    Opponent: "Parkside",
    Location: "The Kube",
    "Home/Away": "Home",
    Sport: "Men's Basket Ball",
    ...(overrides || {}),
  };
}

describe("HEADERS", () => {
  it("lists the six expected columns", () => {
    expect(HEADERS).toEqual([
      "Date",
      "Time",
      "Opponent",
      "Location",
      "Home/Away",
      "Sport",
    ]);
  });
});

describe("excelSerialToParts", () => {
  it("converts a whole day", () => {
    expect(excelSerialToParts(46340).date).toBe("2026-11-14");
  });

  it("converts a fractional time", () => {
    expect(excelSerialToParts(46340.5833333333).time).toBe("14:00");
  });

  it("handles midnight", () => {
    expect(excelSerialToParts(46340).time).toBe("00:00");
  });
});

describe("parseDateCell", () => {
  it("accepts an ISO string", () => {
    expect(parseDateCell("2026-11-14")).toBe("2026-11-14");
  });

  it("pads a short ISO string", () => {
    expect(parseDateCell("2026-1-5")).toBe("2026-01-05");
  });

  it("accepts US slash format", () => {
    expect(parseDateCell("11/14/2026")).toBe("2026-11-14");
  });

  it("accepts a two-digit year", () => {
    expect(parseDateCell("11/14/26")).toBe("2026-11-14");
  });

  it("accepts a named month", () => {
    expect(parseDateCell("Nov 14, 2026")).toBe("2026-11-14");
    expect(parseDateCell("November 14 2026")).toBe("2026-11-14");
  });

  it("accepts an Excel serial", () => {
    expect(parseDateCell(46340)).toBe("2026-11-14");
  });

  it("accepts a Date object", () => {
    expect(parseDateCell(new Date(Date.UTC(2026, 10, 14)))).toBe("2026-11-14");
  });

  it("rejects junk", () => {
    expect(parseDateCell("next Tuesday")).toBeNull();
    expect(parseDateCell("")).toBeNull();
    expect(parseDateCell(null)).toBeNull();
    expect(parseDateCell(undefined)).toBeNull();
  });

  it("rejects an out-of-range serial", () => {
    expect(parseDateCell(0)).toBeNull();
    expect(parseDateCell(999999)).toBeNull();
  });
});

describe("parseTimeCell", () => {
  it("accepts 12-hour with meridiem", () => {
    expect(parseTimeCell("2:00 PM")).toBe("14:00");
    expect(parseTimeCell("7:30 am")).toBe("07:30");
  });

  it("accepts an hour with no minutes", () => {
    expect(parseTimeCell("7 PM")).toBe("19:00");
  });

  it("handles noon and midnight", () => {
    expect(parseTimeCell("12:00 PM")).toBe("12:00");
    expect(parseTimeCell("12:00 AM")).toBe("00:00");
  });

  it("accepts 24-hour", () => {
    expect(parseTimeCell("19:30")).toBe("19:30");
    expect(parseTimeCell("09:05")).toBe("09:05");
  });

  it("accepts seconds and drops them", () => {
    expect(parseTimeCell("19:30:00")).toBe("19:30");
  });

  it("accepts an Excel fraction", () => {
    expect(parseTimeCell(0.5833333333)).toBe("14:00");
  });

  it("accepts a Date object", () => {
    expect(parseTimeCell(new Date(Date.UTC(2026, 10, 14, 19, 30)))).toBe("19:30");
  });

  it("rejects junk", () => {
    expect(parseTimeCell("evening")).toBeNull();
    expect(parseTimeCell("25:00")).toBeNull();
    expect(parseTimeCell("13:00 PM")).toBeNull();
    expect(parseTimeCell("")).toBeNull();
  });
});

describe("parseHomeAway", () => {
  it("accepts full words", () => {
    expect(parseHomeAway("Home")).toBe(true);
    expect(parseHomeAway("away")).toBe(false);
  });

  it("accepts single letters", () => {
    expect(parseHomeAway("H")).toBe(true);
    expect(parseHomeAway("a")).toBe(false);
  });

  it("rejects anything else", () => {
    expect(parseHomeAway("neutral")).toBeNull();
    expect(parseHomeAway("")).toBeNull();
    expect(parseHomeAway(null)).toBeNull();
  });
});

describe("parseGameRows", () => {
  it("parses a valid home row", () => {
    const result = parseGameRows([row()], catalogs);

    expect(result.errors).toEqual([]);
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0]).toMatchObject({
      opponent: "Parkside",
      date: "2026-11-14",
      time: "14:00",
      isHome: true,
      sportId: 1,
      locationId: 10,
      venueText: null,
    });
  });

  it("parses a valid away row with free-text venue", () => {
    const result = parseGameRows(
      [row({ "Home/Away": "Away", Location: "Parkside Arena" })],
      catalogs
    );

    expect(result.errors).toEqual([]);
    expect(result.valid[0].locationId).toBeNull();
    expect(result.valid[0].venueText).toBe("Parkside Arena");
  });

  it("matches sport and location case-insensitively", () => {
    const result = parseGameRows(
      [row({ Sport: "  men's basket ball ", Location: "the kube" })],
      catalogs
    );

    expect(result.errors).toEqual([]);
    expect(result.valid[0].sportId).toBe(1);
    expect(result.valid[0].locationId).toBe(10);
  });

  it("rejects a home row whose location is not in the catalog", () => {
    const result = parseGameRows([row({ Location: "Some Gym" })], catalogs);

    expect(result.valid).toHaveLength(0);
    expect(result.errors[0].problems[0]).toContain("Some Gym");
  });

  it("rejects an unknown sport", () => {
    const result = parseGameRows([row({ Sport: "Curling" })], catalogs);
    expect(result.errors[0].problems[0]).toContain("Curling");
  });

  it("reports several problems on one row", () => {
    const result = parseGameRows(
      [row({ Opponent: "", Date: "soon", Time: "later" })],
      catalogs
    );

    expect(result.errors[0].problems).toHaveLength(3);
  });

  it("reports the spreadsheet row number allowing for the header", () => {
    const result = parseGameRows([row(), row({ Opponent: "" })], catalogs);
    expect(result.errors[0].row).toBe(3);
  });

  it("requires a venue on an away row", () => {
    const result = parseGameRows(
      [row({ "Home/Away": "Away", Location: "" })],
      catalogs
    );
    expect(result.errors[0].problems[0]).toContain("Away games need a venue");
  });

  it("flags duplicate rows", () => {
    const result = parseGameRows([row(), row()], catalogs);

    expect(result.valid).toHaveLength(2);
    expect(result.duplicates).toHaveLength(1);
    expect(result.duplicates[0].firstRow).toBe(2);
  });

  it("does not flag the same opponent at a different time", () => {
    const result = parseGameRows([row(), row({ Time: "7:00 PM" })], catalogs);
    expect(result.duplicates).toEqual([]);
  });

  it("keeps valid rows alongside broken ones", () => {
    const result = parseGameRows(
      [row(), row({ Sport: "Curling" }), row({ Opponent: "Calumet" })],
      catalogs
    );

    expect(result.valid).toHaveLength(2);
    expect(result.errors).toHaveLength(1);
  });

  it("handles an empty sheet", () => {
    const result = parseGameRows([], catalogs);
    expect(result).toEqual({ valid: [], errors: [], duplicates: [] });
  });

  it("handles a non-array", () => {
    expect(parseGameRows(null, catalogs).valid).toEqual([]);
  });

  it("handles Excel serial values end to end", () => {
    const result = parseGameRows(
      [row({ Date: 46340, Time: 0.5833333333 })],
      catalogs
    );

    expect(result.errors).toEqual([]);
    expect(result.valid[0].date).toBe("2026-11-14");
    expect(result.valid[0].time).toBe("14:00");
  });
});
