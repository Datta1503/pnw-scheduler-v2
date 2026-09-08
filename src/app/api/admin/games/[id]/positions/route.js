import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listActivePositions } from "@/lib/positions";
import {
  addPositionSlots,
  removeOnePositionSlot,
  removeAllPositionSlots,
  summarizeGamePositions,
} from "@/lib/game-positions";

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

    const [catalog, summary] = await Promise.all([
      listActivePositions(),
      summarizeGamePositions(id),
    ]);

    return NextResponse.json({ catalog: catalog, summary: summary });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;
    const body = await request.json();

    const result = await addPositionSlots(
      id,
      body?.positionId,
      body?.count === undefined ? 1 : body.count
    );

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    await requireAdmin();
    const { id } = await params;

    const positionId = request.nextUrl.searchParams.get("positionId");
    const all = request.nextUrl.searchParams.get("all") === "true";

    const result = all
      ? await removeAllPositionSlots(id, positionId)
      : await removeOnePositionSlot(id, positionId);

    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
