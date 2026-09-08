import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getGameStaffing, assignStudent } from "@/lib/assignments";

export async function GET(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;

    const staffing = await getGameStaffing(id);
    if (!staffing) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    return NextResponse.json(staffing);
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}

export async function POST(request, { params }) {
  try {
    await requireAdmin();
    await params;

    const body = await request.json();
    const result = await assignStudent(
      body?.gamePositionId,
      body?.studentId === null || body?.studentId === "" ? null : body?.studentId
    );

    return NextResponse.json({
      slot: {
        id: result.slot.id,
        assignedStudentId: result.slot.assignedStudentId,
      },
      warnings: result.warnings,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status ?? 400 }
    );
  }
}
