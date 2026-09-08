import { describe, it, expect } from "vitest";
import {
  SPORT_COLORS,
  COLOR_TOKENS,
  DEFAULT_COLOR,
  isValidColor,
  getColor,
  pillClass,
  blockClass,
  dotClass,
  nextUnusedColor,
} from "@/lib/sport-colors";

describe("palette", () => {
  it("has unique tokens", () => {
    expect(new Set(COLOR_TOKENS).size).toBe(COLOR_TOKENS.length);
  });

  it("includes the default", () => {
    expect(COLOR_TOKENS).toContain(DEFAULT_COLOR);
  });

  it("gives every entry a full class set", () => {
    for (const color of SPORT_COLORS) {
      expect(color.pill).toBeTruthy();
      expect(color.block).toBeTruthy();
      expect(color.dot).toBeTruthy();
      expect(color.swatch).toBeTruthy();
      expect(color.label).toBeTruthy();
    }
  });

  it("offers at least ten choices", () => {
    expect(COLOR_TOKENS.length).toBeGreaterThanOrEqual(10);
  });
});

describe("isValidColor", () => {
  it("accepts a known token", () => {
    expect(isValidColor("emerald")).toBe(true);
  });

  it("rejects an unknown token", () => {
    expect(isValidColor("chartreuse")).toBe(false);
    expect(isValidColor("")).toBe(false);
    expect(isValidColor(null)).toBe(false);
  });
});

describe("getColor", () => {
  it("returns the matching entry", () => {
    expect(getColor("sky").token).toBe("sky");
  });

  it("falls back to the default for junk", () => {
    expect(getColor("chartreuse").token).toBe(DEFAULT_COLOR);
    expect(getColor(undefined).token).toBe(DEFAULT_COLOR);
  });
});

describe("class helpers", () => {
  it("returns the pill classes", () => {
    expect(pillClass("rose")).toContain("bg-rose-100");
  });

  it("returns the block classes", () => {
    expect(blockClass("rose")).toContain("bg-rose-600");
  });

  it("returns the dot classes", () => {
    expect(dotClass("rose")).toBe("bg-rose-600");
  });

  it("never returns empty for an unknown token", () => {
    expect(pillClass("nope")).toBeTruthy();
  });
});

describe("nextUnusedColor", () => {
  it("returns the first color when nothing is used", () => {
    expect(nextUnusedColor([])).toBe("red");
  });

  it("skips used colors", () => {
    expect(nextUnusedColor(["red", "orange"])).toBe("amber");
  });

  it("never suggests the default", () => {
    expect(nextUnusedColor([])).not.toBe(DEFAULT_COLOR);
  });

  it("falls back to the default when everything is taken", () => {
    const all = COLOR_TOKENS.filter((t) => t !== DEFAULT_COLOR);
    expect(nextUnusedColor(all)).toBe(DEFAULT_COLOR);
  });
});
