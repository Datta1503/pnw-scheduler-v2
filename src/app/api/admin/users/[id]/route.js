import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resetPassword, deleteUser, publicUser } from "@/lib/users";

function fail(error) {
  return NextResponse.json(
    { error: error.message },
    { status: error.status ?? 400 }
  );
}

export async function PATCH(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const body = await request.json();

    if (typeof body?.password === "string") {
      const user = await resetPassword(id, body.password);
      return NextResponse.json({ user });
    }

    if ("phone" in (body ?? {})) {
      const userId = Number(id);
      const existing = await prisma.user.findUnique({ where: { id: userId } });
      if (!existing) throw new Error("User not found");

      const phone = body.phone ? String(body.phone).trim() : null;
      if (phone && phone.length > 20) {
        throw new Error("Phone number is too long");
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: { phone },
      });
      return NextResponse.json({ user: publicUser(updated) });
    }

    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request, { params }) {
  try {
    const admin = await requireAdmin();
    const { id } = await params;
    const result = await deleteUser(id, admin.id);
    return NextResponse.json(result);
  } catch (error) {
    return fail(error);
  }
}
