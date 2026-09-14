import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listActiveStaffRoles } from "@/lib/staff-roles";
import {
  addStaffSlots,
  removeOneStaffSlot,
  removeAllStaffSlots,
  summarizeGameStaff,
} from "@/lib/game-staff-slots";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const gameId = Number(id);

    const slots = await prisma.gameStaff.findMany({
      where: { gameId: gameId },
      select: { staffRoleId: true },
    });

    const roleIds = Array.from(
      new Set(
        slots.map(function (slot) {
          return slot.staffRoleId;
        })
      )
    );

    const [members, catalog, summary] = await Promise.all([
      prisma.staffMember.findMany({
        where: { staffRoleId: { in: roleIds }, active: true },
        orderBy: { name: "asc" },
      }),
      listActiveStaffRoles(),
      summarizeGameStaff(gameId),
    ]);

    return NextResponse.json({
      members: members,
      catalog: catalog,
      summary: summary,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await request.json();

    if (body?.action === "addRole") {
      const result = await addStaffSlots(
        id,
        body?.staffRoleId,
        body?.count === undefined ? 1 : body.count
      );
      return NextResponse.json(result, { status: 201 });
    }

    const slotId = Number(body?.gameStaffId);

    const slot = await prisma.gameStaff.findUnique({
      where: { id: slotId },
      include: { staffRole: true },
    });
    if (!slot) throw new Error("That staff slot no longer exists");

    if (!body?.memberId) {
      const cleared = await prisma.gameStaff.update({
        where: { id: slotId },
        data: { assignedMemberId: null },
      });
      return NextResponse.json({ slot: cleared });
    }

    const memberId = Number(body.memberId);
    const member = await prisma.staffMember.findUnique({
      where: { id: memberId },
    });
    if (!member) throw new Error("Staff member not found");
    if (!member.active) throw new Error("That staff member is inactive");

    if (member.staffRoleId !== slot.staffRoleId) {
      throw new Error(
        member.name + " is not listed under " + slot.staffRole.name
      );
    }

    const duplicate = await prisma.gameStaff.findFirst({
      where: {
        gameId: slot.gameId,
        assignedMemberId: memberId,
        id: { not: slotId },
      },
    });
    if (duplicate) throw new Error(member.name + " is already on this game");

    const updated = await prisma.gameStaff.update({
      where: { id: slotId },
      data: { assignedMemberId: memberId },
    });

    return NextResponse.json({ slot: updated });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;

    const staffRoleId = request.nextUrl.searchParams.get("staffRoleId");
    const all = request.nextUrl.searchParams.get("all") === "true";

    const result = all
      ? await removeAllStaffSlots(id, staffRoleId)
      : await removeOneStaffSlot(id, staffRoleId);

    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
