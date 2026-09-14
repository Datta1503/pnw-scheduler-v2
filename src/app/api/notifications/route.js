import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  listForUser,
  unreadCount,
  markRead,
  markAllRead,
} from "@/lib/notifications";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET(request) {
  try {
    const user = await requireUser();
    const params = request.nextUrl.searchParams;

    if (params.get("countOnly") === "true") {
      const count = await unreadCount(user.id);
      return NextResponse.json({ unread: count });
    }

    const result = await listForUser(user.id, {
      page: Number(params.get("page")) || 1,
      unreadOnly: params.get("unreadOnly") === "true",
    });

    const count = await unreadCount(user.id);

    return NextResponse.json({
      notifications: result.notifications,
      unread: count,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    const user = await requireUser();
    const body = await request.json();

    if (body?.action === "readAll") {
      const result = await markAllRead(user.id);
      return NextResponse.json(result);
    }

    const notification = await markRead(body?.id, user.id);
    return NextResponse.json({ notification: notification });
  } catch (error) {
    return fail(error);
  }
}
