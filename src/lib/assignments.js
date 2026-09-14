import { prisma } from "@/lib/db";
import { computeReportTime, formatTime, formatDate } from "@/lib/report-time";
import { venueLabel } from "@/lib/games";

export const GAME_LENGTH_MINUTES = 180;

export function overlaps(gameA, gameB) {
  const startA = new Date(gameA.startsAt).getTime();
  const startB = new Date(gameB.startsAt).getTime();
  const span = GAME_LENGTH_MINUTES * 60 * 1000;
  return startA < startB + span && startB < startA + span;
}

export async function findConflicts(userId, game) {
  const uid = Number(userId);
  const start = new Date(game.startsAt);
  const span = GAME_LENGTH_MINUTES * 60 * 1000;

  const slots = await prisma.gamePosition.findMany({
    where: {
      assignedStudentId: uid,
      gameId: { not: game.id },
      game: {
        startsAt: {
          gte: new Date(start.getTime() - span),
          lte: new Date(start.getTime() + span),
        },
      },
    },
    include: {
      position: true,
      game: { include: { sport: true, location: true } },
    },
  });

  return slots
    .filter(function (slot) {
      return overlaps(slot.game, game);
    })
    .map(function (slot) {
      return {
        gameId: slot.game.id,
        opponent: slot.game.opponent,
        position: slot.position.name,
        time: formatTime(slot.game.startsAt),
        venue: venueLabel(slot.game),
      };
    });
}

export async function assignStudent(gamePositionId, studentId) {
  const slotId = Number(gamePositionId);
  if (!Number.isInteger(slotId) || slotId <= 0) {
    throw new Error("Invalid slot");
  }

  const slot = await prisma.gamePosition.findUnique({
    where: { id: slotId },
    include: { game: true, position: true },
  });
  if (!slot) throw new Error("That position slot no longer exists");

  if (studentId === null || studentId === undefined || studentId === "") {
    const cleared = await prisma.gamePosition.update({
      where: { id: slotId },
      data: { assignedStudentId: null },
    });
    return { slot: cleared, warnings: [] };
  }

  const uid = Number(studentId);
  if (!Number.isInteger(uid) || uid <= 0) throw new Error("Invalid student");

  const student = await prisma.user.findUnique({ where: { id: uid } });
  if (!student) throw new Error("Student not found");
  if (student.role !== "student") throw new Error("Only students can be assigned to positions");
  if (!student.active) throw new Error("That account is deactivated");

  const availability = await prisma.availability.findUnique({
    where: { gameId_userId: { gameId: slot.gameId, userId: uid } },
    include: { positions: true },
  });

  if (!availability || !availability.available) {
    throw new Error(student.name + " has not said they can work this game");
  }

  const picked = availability.positions.some(function (entry) {
    return entry.positionId === slot.positionId;
  });

  if (!picked) {
    throw new Error(student.name + " did not choose " + slot.position.name + " for this game");
  }

  const otherSlot = await prisma.gamePosition.findFirst({
    where: {
      gameId: slot.gameId,
      assignedStudentId: uid,
      id: { not: slotId },
    },
    include: { position: true },
  });

  if (otherSlot) {
    throw new Error(
      student.name + " is already working " + otherSlot.position.name + " at this game"
    );
  }

  const warnings = [];
  const conflicts = await findConflicts(uid, slot.game);

  for (const conflict of conflicts) {
    warnings.push(
      student.name +
        " is also working " +
        conflict.position +
        " at the " +
        conflict.time +
        " game vs " +
        conflict.opponent
    );
  }

  const updated = await prisma.gamePosition.update({
    where: { id: slotId },
    data: { assignedStudentId: uid },
    include: { assignedStudent: true, position: true },
  });

  return { slot: updated, warnings: warnings };
}

export async function unassignStudent(gamePositionId) {
  return assignStudent(gamePositionId, null);
}

export async function getGameStaffing(gameId) {
  const gid = Number(gameId);
  if (!Number.isInteger(gid) || gid <= 0) return null;

  const game = await prisma.game.findUnique({
    where: { id: gid },
    include: {
      sport: true,
      location: true,
      positions: {
        include: { position: true, assignedStudent: true },
        orderBy: [{ positionId: "asc" }, { slotIndex: "asc" }],
      },
      staff: {
        include: { staffRole: true, assignedMember: true },
        orderBy: [{ staffRoleId: "asc" }, { slotIndex: "asc" }],
      },
    },
  });

  if (!game) return null;

  const responses = await prisma.availability.findMany({
    where: {
      gameId: gid,
      available: true,
      user: { role: "student", active: true },
    },
    include: { user: true, positions: true },
    orderBy: { user: { name: "asc" } },
  });

  const takenHere = new Set(
    game.positions
      .filter(function (slot) {
        return slot.assignedStudentId;
      })
      .map(function (slot) {
        return slot.assignedStudentId;
      })
  );

  const conflictIds = new Set();
  const start = new Date(game.startsAt);
  const span = GAME_LENGTH_MINUTES * 60 * 1000;

  const elsewhere = await prisma.gamePosition.findMany({
    where: {
      assignedStudentId: { not: null },
      gameId: { not: gid },
      game: {
        startsAt: {
          gte: new Date(start.getTime() - span),
          lte: new Date(start.getTime() + span),
        },
      },
    },
    include: { game: true },
  });

  for (const slot of elsewhere) {
    if (overlaps(slot.game, game)) conflictIds.add(slot.assignedStudentId);
  }

  const positionSlots = game.positions.map(function (slot) {
    const pool = responses
      .filter(function (response) {
        return response.positions.some(function (entry) {
          return entry.positionId === slot.positionId;
        });
      })
      .map(function (response) {
        return {
          id: response.user.id,
          name: response.user.name,
          assignedElsewhereHere:
            takenHere.has(response.user.id) &&
            response.user.id !== slot.assignedStudentId,
          conflict: conflictIds.has(response.user.id),
        };
      });

    return {
      id: slot.id,
      positionId: slot.positionId,
      positionName: slot.position.name,
      slotIndex: slot.slotIndex,
      reportTime: formatTime(
        computeReportTime(game.startsAt, slot.position.reportOffsetMinutes)
      ),
      assignedStudentId: slot.assignedStudentId,
      assignedStudentName: slot.assignedStudent ? slot.assignedStudent.name : null,
      pool: pool,
    };
  });

  const staffSlots = game.staff.map(function (slot) {
    return {
      id: slot.id,
      staffRoleId: slot.staffRoleId,
      staffRoleName: slot.staffRole.name,
      slotIndex: slot.slotIndex,
      assignedMemberId: slot.assignedMemberId,
      assignedMemberName: slot.assignedMember ? slot.assignedMember.name : null,
    };
  });

  return {
    game: {
      id: game.id,
      opponent: game.opponent,
      date: formatDate(game.startsAt),
      time: formatTime(game.startsAt),
      isHome: game.isHome,
      venue: venueLabel(game),
      sport: game.sport ? game.sport.name : "",
      color: game.sport ? game.sport.color : "slate",
      staffingCompleteAt: game.staffingCompleteAt,
    },
    positions: positionSlots,
    staff: staffSlots,
    respondedCount: responses.length,
  };
}
