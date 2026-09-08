import { describe, it, expect } from "vitest";
import {
  computeReportTime,
  formatTime,
  formatDate,
  formatDateTime,
  describeOffset,
  TIME_ZONE,
} from "@/lib/report-time";

const twoPmCentral = new Date("2026-11-14T20:00:00.000Z");

describe("computeReportTime", () => {
  it("subtracts the offset", () => {
    const report = computeReportTime(twoPmCentral, 60);
    expect(formatTime(report)).toBe("1:00 PM");
  });

  it("handles a 90 minute offset", () => {
    expect(formatTime(computeReportTime(twoPmCentral, 90))).toBe("12:30 PM");
  });

  it("returns the start time for a zero offset", () => {
    expect(computeReportTime(twoPmCentral, 0).getTime()).toBe(
      twoPmCentral.getTime()
    );
  });

  it("crosses midnight backwards", () => {
    const justAfterMidnight = new Date("2026-11-15T06:30:00.000Z");
    const report = computeReportTime(justAfterMidnight, 90);
    expect(formatTime(report)).toBe("11:00 PM");
    expect(formatDate(report)).toContain("Nov 14");
  });

  it("accepts an ISO string", () => {
    const report = computeReportTime("2026-11-14T20:00:00.000Z", 30);
    expect(formatTime(report)).toBe("1:30 PM");
  });

  it("throws on an invalid date", () => {
    expect(() => computeReportTime("not a date", 60)).toThrow("Invalid game");
  });

  it("throws on an invalid offset", () => {
    expect(() => computeReportTime(twoPmCentral, "soon")).toThrow(
      "Invalid report offset"
    );
  });
});

describe("formatTime", () => {
  it("renders Central time", () => {
    expect(formatTime(twoPmCentral)).toBe("2:00 PM");
  });

  it("handles the daylight saving switch", () => {
    const julyGame = new Date("2026-07-14T19:00:00.000Z");
    expect(formatTime(julyGame)).toBe("2:00 PM");
  });

  it("returns empty for junk", () => {
    expect(formatTime("nope")).toBe("");
  });
});

describe("formatDate", () => {
  it("renders a short weekday and date", () => {
    expect(formatDate(twoPmCentral)).toBe("Sat, Nov 14");
  });

  it("uses the Central day near midnight UTC", () => {
    const lateGame = new Date("2026-11-15T02:00:00.000Z");
    expect(formatDate(lateGame)).toContain("Nov 14");
  });
});

describe("formatDateTime", () => {
  it("joins date and time", () => {
    expect(formatDateTime(twoPmCentral)).toBe("Sat, Nov 14 · 2:00 PM");
  });
});

describe("describeOffset", () => {
  it("describes minutes", () => {
    expect(describeOffset(30)).toBe("30 min before");
  });

  it("describes exact hours", () => {
    expect(describeOffset(60)).toBe("1 hr before");
    expect(describeOffset(120)).toBe("2 hrs before");
  });

  it("describes hours and minutes", () => {
    expect(describeOffset(90)).toBe("1 hr 30 min before");
  });

  it("describes zero", () => {
    expect(describeOffset(0)).toBe("at game time");
  });
});

describe("TIME_ZONE", () => {
  it("is Central", () => {
    expect(TIME_ZONE).toBe("America/Chicago");
  });
});
