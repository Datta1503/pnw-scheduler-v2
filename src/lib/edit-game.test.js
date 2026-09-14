import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => {
  const prisma = {
    game: { findUnique: vi.fn(), update: vi.fn() },
    sport: { findUnique: vi.fn() },
    location: { findUnique: vi.fn() },
  };
  return { prisma, default: prisma };
});

import { prisma } from "@/lib/db";
import { getGameForEdit, updateGame } from "@/lib/edit-game";
import { toUtcInstant } from "@/lib/games";
import { formatTime } from "@/lib/report-time";

const admin = { id: 1, role: "admin", sportId: null };
const coach = { id: 2, role: "coach", sportId: 1 };
const otherCoach = { id: 3, role: "coach", sportId: 2 };
const student = { id: 4, role: "student", sportId: null };

const start = toUtcInstant("2026-11-14", "14:00");

function gameRow(overrides) {
  return {
    id: 1,
    opponent: "Parkside",
    startsAt: start,
    isHome: true,
    sportId: 1,
    locationId: 10,
    venueText: null,
    sport: { id: 1, name: "MBB", color: "blue" },
    location: { id: 10, name: "The Kube" },
    positions: [],
    availability: [],
    ...(overrides || {}),
  };
}

function input(overrides) {
  return {
    opponent: "Parkside",
    date: "2026-11-14",
    time: "14:00",
    isHome: true,
    locationId: 10,
    venueText: null,
    ...(overrides || {}),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prisma.game.findUnique.mockResolvedValue(gameRow());
  prisma.sport.findUnique.mockResolvedValue({ id: 2, name: "WBB" });
  prisma.location.findUnique.mockResolvedValue({ id: 10, name: "The Kube" });
  prisma.game.update.mockImplementation(async (args) => ({
    id: 1,
    ...args.data,
  }));
});

describe("getGameForEdit", () => {
  it("returns Central date and time strings", async () => {
    const result = await getGameForEdit(1, admin);
    expect(result.date).toBe("2026-11-14");
    expect(result.time).toBe("14:00");
  });

  it("lets an admin edit and change the sport", async () => {
    const result = await getGameForEdit(1, admin);
    expect(result.canEdit).toBe(true);
    expect(result.canChangeSport).toBe(true);
  });

  it("lets the owning coach edit but not change the sport", async () => {
    const result = await getGameForEdit(1, coach);
    expect(result.canEdit).toBe(true);
    expect(result.canChangeSport).toBe(false);
  });

  it("blocks a coach from another sport", async () => {
    const result = await getGameForEdit(1, otherCoach);
    expect(result.canEdit).toBe(false);
  });

  it("counts responses and assignments", async () => {
    prisma.game.findUnique.mockResolvedValue(
      gameRow({
        availability: [{ available: true }, { available: false }, { available: true }],
        positions: [{ assignedStudentId: 5 }, { assignedStudentId: null }],
      })
    );

    const result = await getGameForEdit(1, admin);
    expect(result.respondedCount).toBe(3);
    expect(result.availableCount).toBe(2);
    expect(result.assignedCount).toBe(1);
  });

  it("returns null for an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    expect(await getGameForEdit(99, admin)).toBeNull();
  });

  it("returns null for a bad id", async () => {
    expect(await getGameForEdit("abc", admin)).toBeNull();
  });
});

describe("updateGame", () => {
  it("updates the opponent", async () => {
    const result = await updateGame(1, input({ opponent: "Calumet" }), admin);
    expect(result.game.opponent).toBe("Calumet");
    expect(result.timeChanged).toBe(false);
  });

  it("reports when the time moved", async () => {
    const result = await updateGame(1, input({ time: "19:00" }), admin);
    expect(result.timeChanged).toBe(true);
    expect(formatTime(result.game.startsAt)).toBe("7:00 PM");
  });

  it("reports when the date moved", async () => {
    const result = await updateGame(1, input({ date: "2026-11-15" }), admin);
    expect(result.timeChanged).toBe(true);
  });

  it("switches a home game to away with free text", async () => {
    const result = await updateGame(
      1,
      input({ isHome: false, locationId: null, venueText: "Parkside Arena" }),
      admin
    );

    expect(result.game.isHome).toBe(false);
    expect(result.game.locationId).toBeNull();
    expect(result.game.venueText).toBe("Parkside Arena");
  });

  it("requires a venue when switching to away", async () => {
    await expect(
      updateGame(1, input({ isHome: false, venueText: null }), admin)
    ).rejects.toThrow("Enter the venue");
  });

  it("lets an admin change the sport when nobody is assigned", async () => {
    const result = await updateGame(1, { ...input(), sportId: 2 }, admin);
    expect(result.game.sportId).toBe(2);
  });

  it("blocks a sport change when someone is assigned", async () => {
    prisma.game.findUnique.mockResolvedValue(
      gameRow({ positions: [{ assignedStudentId: 5 }] })
    );

    await expect(
      updateGame(1, { ...input(), sportId: 2 }, admin)
    ).rejects.toThrow("Unassign everyone");
  });

  it("ignores a sport change from a coach", async () => {
    const result = await updateGame(1, { ...input(), sportId: 2 }, coach);
    expect(result.game.sportId).toBe(1);
  });

  it("blocks a coach from another sport", async () => {
    await expect(updateGame(1, input(), otherCoach)).rejects.toThrow(
      "your own sport"
    );
  });

  it("blocks a student", async () => {
    await expect(updateGame(1, input(), student)).rejects.toThrow(
      "cannot edit games"
    );
  });

  it("rejects an unknown game", async () => {
    prisma.game.findUnique.mockResolvedValue(null);
    await expect(updateGame(99, input(), admin)).rejects.toThrow("not found");
  });

  it("rejects an empty opponent", async () => {
    await expect(
      updateGame(1, input({ opponent: "  " }), admin)
    ).rejects.toThrow("Opponent is required");
  });

  it("rejects a bad time", async () => {
    await expect(updateGame(1, input({ time: "2pm" }), admin)).rejects.toThrow(
      "valid time"
    );
  });

  it("rejects an unknown location", async () => {
    prisma.location.findUnique.mockResolvedValue(null);
    await expect(updateGame(1, input(), admin)).rejects.toThrow(
      "location does not exist"
    );
  });

  it("rejects an unknown sport", async () => {
    prisma.sport.findUnique.mockResolvedValue(null);
    await expect(
      updateGame(1, { ...input(), sportId: 99 }, admin)
    ).rejects.toThrow("sport does not exist");
  });
});
