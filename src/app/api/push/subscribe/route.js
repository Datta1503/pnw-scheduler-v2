import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  saveSubscription,
  removeSubscription,
  countSubscriptions,
  pushConfigured,
  sendToUser,
} from "@/lib/push";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function GET() {
  try {
    const user = await requireUser();
    const count = await countSubscriptions(user.id);

    return NextResponse.json({
      subscribed: count > 0,
      devices: count,
      configured: pushConfigured(),
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request) {
  try {
    const user = await requireUser();
    const body = await request.json();

    await saveSubscription(user.id, body?.subscription);

    if (body?.test) {
      await sendToUser(user.id, {
        title: "Notifications are on",
        body: "You will get alerts about games and assignments.",
        url: "/notifications",
      });
    }

    const count = await countSubscriptions(user.id);
    return NextResponse.json({ subscribed: true, devices: count });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request) {
  try {
    await requireUser();
    const body = await request.json();

    const result = await removeSubscription(body?.endpoint);
    return NextResponse.json({ subscribed: false, removed: result.deleted });
  } catch (error) {
    return fail(error);
  }
}
