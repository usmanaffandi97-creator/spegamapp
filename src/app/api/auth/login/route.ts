import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME, signSession } from "@/lib/auth";
import { ROLE_HOME_PATH } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    const { username, password } = await req.json();
    const ident = String(username || "").trim();
    let user = await prisma.user.findUnique({
      where: { username: ident },
      include: { roles: true },
    });
    if (!user && ident) {
      const teacher = await prisma.teacher.findUnique({
        where: { nip: ident },
        include: { user: { include: { roles: true } } },
      });
      if (teacher?.user) user = teacher.user;
    }
    if (!user && ident) {
      const student = await prisma.student.findFirst({
        where: { OR: [{ nis: ident }, { nisn: ident }] },
        include: { user: { include: { roles: true } } },
      });
      if (student?.user) user = student.user;
    }

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Akun tidak ditemukan atau sedang dinonaktifkan." },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(String(password || ""), user.password);
    if (!valid) {
      return NextResponse.json(
        { error: "Username atau kata sandi salah." },
        { status: 401 }
      );
    }

    const activeRole = user.roles[0]?.role ?? "SISWA";
    const token = signSession({
      userId: user.id,
      activeRole,
      lastActive: Date.now(),
    });

    const res = NextResponse.json({
      ok: true,
      token,
      activeRole,
      mustChangePassword: user.mustChangePassword,
      redirectTo: ROLE_HOME_PATH[activeRole] ?? "/siswa",
    });

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Gagal memproses login." }, { status: 500 });
  }
}
