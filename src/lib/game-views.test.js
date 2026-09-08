import { describe, it, expect } from "vitest";
import {
  TABS,
  PER_PAGE,
  localDayKey,
  tabFor,
  countByTab,
  filterAndPage,
} from "@/lib/game-views";
import { toUtcInstant } from "@/lib/games";

const now = toUtcInstant("2026-11-14", "12:00");

function game(id, date, time, extra) {
  return {
    id: id,
    opponent: "Team " + id,
    startsAt: toUtcInstant(date, time),
    sportId: 1,
    sport: { name: "MBB", color: "blue" },
    location: { name: "The Kube" },
    ...(extra || {}),
  };
}

describe("localDayKey", () => {
  it("uses the Central calendar day", () => {
    expect(localDayKey(toUtcInstant("2026-11-14", "22:00"))).toBe("2026-11-14");
  });

  it("does not roll over at UTC midnight", () => {
    expect(localDayKey(toUtcInstant("2026-11-14", "20:00"))).toBe("2026-11-14");
  });

  it("returns empty for junk", () => {
    expect(localDayKey("nope")).toBe("");
  });
});

describe("tabFor", () => {
  it("calls a game later today today", () => {
    expect(tabFor(game(1, "2026-11-14", "19:00"), now)).toBe("today");
  });

  it("calls a game earlier today today", () => {
    expect(tabFor(game(1, "2026-11-14", "09:00"), now)).toBe("today");
  });

  it("calls a future game upcoming", () => {
    expect(tabFor(game(1, "2026-11-20", "19:00"), now)).toBe("upcoming");
  });

  it("calls a past game history", () => {
    expect(tabFor(game(1, "2026-11-01", "19:00"), now)).toBe("history");
  });
});

describe("countByTab", () => {
  it("counts each bucket", () => {
    const counts = countByTab(
      [
        game(1, "2026-11-14", "19:00"),
        game(2, "2026-11-20", "19:00"),
        game(3, "2026-11-21", "19:00"),
        game(4, "2026-10-01", "19:00"),
      ],
      now
    );
    expect(counts).toEqual({ today: 1, upcoming: 2, history: 1 });
  });

  it("handles an empty list", () => {
    expect(countByTab([], now)).toEqual({
      upcoming: 0,
      today: 0,
      history: 0,
    });
  });
});

describe("filterAndPage", () => {
  const games = [
    game(1, "2026-11-20", "19:00"),
    game(2, "2026-11-16", "19:00"),
    game(3, "2026-11-18", "19:00"),
    game(4, "2026-11-14", "19:00"),
    game(5, "2026-11-01", "19:00"),
    game(6, "2026-10-15", "19:00"),
  ];

  it("defaults to upcoming", () => {
    const result = filterAndPage(games, { now: now });
    expect(result.tab).toBe("upcoming");
    expect(result.total).toBe(3);
  });

  it("sorts upcoming soonest first", () => {
    const result = filterAndPage(games, { tab: "upcoming", now: now });
    expect(result.games.map((g) => g.id)).toEqual([2, 3, 1]);
  });

  it("sorts history latest first", () => {
    const result = filterAndPage(games, { tab: "history", now: now });
    expect(result.games.map((g) => g.id)).toEqual([5, 6]);
  });

  it("returns only today's games", () => {
    const result = filterAndPage(games, { tab: "today", now: now });
    expect(result.games.map((g) => g.id)).toEqual([4]);
  });

  it("falls back to upcoming for an unknown tab", () => {
    expect(filterAndPage(games, { tab: "nonsense", now: now }).tab).toBe(
      "upcoming"
    );
  });

  it("filters by sport", () => {
    const mixed = games.concat([
      game(7, "2026-11-19", "19:00", {
        sportId: 2,
        sport: { name: "WBB", color: "rose" },
      }),
    ]);
    const result = filterAndPage(mixed, { now: now, sportId: 2 });
    expect(result.games.map((g) => g.id)).toEqual([7]);
  });

  it("searches by opponent", () => {
    const result = filterAndPage(games, { now: now, search: "team 3" });
    expect(result.games.map((g) => g.id)).toEqual([3]);
  });

  it("searches by venue", () => {
    const result = filterAndPage(games, { now: now, search: "kube" });
    expect(result.total).toBe(3);
  });

  it("searches free-text venue when there is no catalog location", () => {
    const away = [
      game(9, "2026-11-19", "19:00", {
        location: null,
        venueText: "Parkside Arena",
      }),
    ];
    expect(filterAndPage(away, { now: now, search: "parkside" }).total).toBe(1);
  });

  it("pages", () => {
    const many = [];
    for (let i = 0; i < 25; i += 1) {
      many.push(game(100 + i, "2026-12-01", "19:00"));
    }
    const result = filterAndPage(many, { now: now, page: 2 });
    expect(result.games).toHaveLength(10);
    expect(result.totalPages).toBe(3);
    expect(result.page).toBe(2);
  });

  it("clamps a page past the end", () => {
    expect(filterAndPage(games, { now: now, page: 99 }).page).toBe(1);
  });

  it("handles an empty list", () => {
    const result = filterAndPage([], { now: now });
    expect(result.games).toEqual([]);
    expect(result.totalPages).toBe(1);
  });

  it("handles a non-array", () => {
    expect(filterAndPage(null, { now: now }).total).toBe(0);
  });
});

describe("constants", () => {
  it("exposes three tabs", () => {
    expect(TABS).toEqual(["upcoming", "today", "history"]);
  });

  it("pages ten at a time", () => {
    expect(PER_PAGE).toBe(10);
  });
});
