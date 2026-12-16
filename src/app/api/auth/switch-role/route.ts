import { NextResponse } from "next/server";
import { getSession, SESSION_COOKIE_NAME, signSession } from "@/lib/auth";
import { ROLE_HOME_PATH } from "@/lib/constants";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi habis, silakan login ulang." }, { status: 401 });
  }

  const { role } = await req.json();
  if (!session.roles.includes(role)) {
    return NextResponse.json({ error: "Peran tidak dimiliki akun ini" }, { status: 403 });
  }

  const token = signSession({
    userId: session.user.id,
    activeRole: role,
    lastActive: Date.now(),
  });

  const res = NextResponse.json({
    ok: true,
    token,
    activeRole: role,
    redirectTo: ROLE_HOME_PATH[role] ?? "/siswa",
  });

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });

  return res;
}
