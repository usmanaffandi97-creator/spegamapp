import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { todayWib } from "@/lib/date";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const achievements = await prisma.studentAchievement.findMany({
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      student: { select: { id: true, name: true, nis: true, classroom: { select: { name: true } } } },
    },
  });
  return NextResponse.json({ achievements });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.roles.every((r) => r === "SISWA")) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await req.json();
  if (!body.studentId || !body.title) {
    return NextResponse.json({ error: "Siswa dan judul prestasi wajib diisi." }, { status: 400 });
  }

  const created = await prisma.studentAchievement.create({
    data: {
      studentId: body.studentId,
      title: String(body.title).trim(),
      level: body.level || "Sekolah",
      rank: body.rank || "Juara 1",
      date: body.date || todayWib(),
      notes: body.notes || null,
      recordedById: session.user.id,
    },
    include: {
      student: { select: { id: true, name: true, nis: true, classroom: { select: { name: true } } } },
    },
  });

  return NextResponse.json({ ok: true, achievement: created });
}
