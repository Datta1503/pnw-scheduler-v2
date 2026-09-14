import { NextResponse } from "next/server";
import { createNotification } from "@/lib/notifications";
import { sendToUser } from "@/lib/push";
import {
  findDueSlots,
  recordSent,
  buildDayMessage,
  buildHourMessage,
} from "@/lib/reminders";

export const dynamic = "force-dynamic";

function authorized(request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization") || "";
  if (header === "Bearer " + secret) return true;

  const param = request.nextUrl.searchParams.get("secret");
  return param === secret;
}

async function runKind(now, kind) {
  const due = await findDueSlots(now, kind);

  let sent = 0;
  let skipped = 0;

  for (const slot of due) {
    const claimed = await recordSent(slot.gameId, slot.assignedStudentId, kind);

    if (!claimed) {
      skipped += 1;
      continue;
    }

    const message =
      kind === "day" ? buildDayMessage(slot) : buildHourMessage(slot);

    try {
      await createNotification(
        slot.assignedStudentId,
        message.title,
        message.body,
        message.url
      );

      await sendToUser(slot.assignedStudentId, message);
      sent += 1;
    } catch {
      skipped += 1;
    }
  }

  return { due: due.length, sent: sent, skipped: skipped };
}

export async function GET(request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Not authorized" }, { status: 401 });
  }

  const now = new Date();

  try {
    const day = await runKind(now, "day");
    const hour = await runKind(now, "hour");

    return NextResponse.json({
      ranAt: now.toISOString(),
      day: day,
      hour: hour,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  return GET(request);
}
