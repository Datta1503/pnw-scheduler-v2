import { NextResponse } from "next/server";
import { login } from "@/lib/auth";

const HOME_BY_ROLE = {
  admin: "/admin",
  coach: "/coach",
  student: "/student",
};

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { username, password } = body ?? {};

  try {
    const user = await login(username, password);
    return NextResponse.json({
      user,
      redirectTo: HOME_BY_ROLE[user.role] ?? "/",
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
}
