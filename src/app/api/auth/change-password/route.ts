import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const body = await req.json();

  if (body.action === "CHANGE_PASSWORD") {
    const { oldPassword, newPassword } = body;
    const valid = await bcrypt.compare(String(oldPassword || ""), session.user.password);
    if (!valid) {
      return NextResponse.json({ error: "Kata sandi lama tidak sesuai." }, { status: 400 });
    }
    if (!newPassword || String(newPassword).length < 6) {
      return NextResponse.json({ error: "Kata sandi baru minimal 6 karakter." }, { status: 400 });
    }
    const hashed = await bcrypt.hash(String(newPassword), 10);
    await prisma.user.update({
      where: { id: session.user.id },
      data: { password: hashed, mustChangePassword: false },
    });
    return NextResponse.json({ ok: true, message: "Kata sandi berhasil diperbarui!" });
  }

  if (body.action === "UPDATE_PARENT_INFO" && session.user.student) {
    const { currentPin, newPin, parentName, parentPhone } = body;
    if (currentPin !== session.user.student.parentPin) {
      return NextResponse.json({ error: "PIN Orang Tua saat ini salah." }, { status: 400 });
    }
    await prisma.student.update({
      where: { id: session.user.student.id },
      data: {
        parentPin: newPin && String(newPin).length >= 4 ? String(newPin) : undefined,
        parentName: parentName || undefined,
        parentPhone: parentPhone !== undefined ? String(parentPhone) : undefined,
      },
    });
    return NextResponse.json({ ok: true, message: "Data & PIN Orang Tua diperbarui!" });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
