import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { todayWib } from "@/lib/date";

export async function GET() {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Guru BK" }, { status: 403 });
  }

  const [settings, sessions, students, catalog, ekskuls] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.counselingSession.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        student: { include: { classroom: true } },
        counselor: true,
      },
    }),
    prisma.student.findMany({
      where: { status: "AKTIF" },
      orderBy: { creditPoints: "asc" },
      include: {
        classroom: true,
        ekskulMembers: { where: { status: "AKTIF" } },
        violations: { where: { isCancelled: false }, orderBy: { date: "desc" }, take: 3 },
      },
    }),
    prisma.violationCatalog.findMany({ orderBy: { title: "asc" } }),
    prisma.extracurricular.findMany({ where: { isActive: true }, select: { id: true, name: true, isMandatory: true } }),
  ]);

  return NextResponse.json({ settings, sessions, students, catalog, ekskuls });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "SCHEDULE_REQUEST") {
    const updated = await prisma.counselingSession.update({
      where: { id: body.sessionId },
      data: {
        counselorId: session.user.teacher.id,
        date: body.date,
        scheduledTime: body.scheduledTime,
        room: body.room || "Ruang BK",
        status: body.status || "DIJADWALKAN",
        summary: body.summary || undefined,
        followUp: body.followUp || undefined,
      },
      include: { student: true },
    });

    await prisma.notificationItem.create({
      data: {
        userId: updated.student.userId,
        title: "Jadwal Konsultasi BK Disetujui",
        message: `Konseling "${updated.topic}" dijadwalkan pada ${updated.date} pukul ${updated.scheduledTime} di ${updated.room}.`,
      },
    });

    return NextResponse.json({ ok: true, session: updated });
  }

  if (body.action === "CREATE_SESSION") {
    const created = await prisma.counselingSession.create({
      data: {
        studentId: body.studentId,
        counselorId: session.user.teacher.id,
        date: body.date || todayWib(),
        scheduledTime: body.scheduledTime || null,
        room: body.room || "Ruang BK",
        topic: body.topic,
        summary: body.summary,
        followUp: body.followUp || null,
        requestType: "RUJUKAN",
        status: body.status || "SELESAI",
        isConfidential: true,
      },
    });
    return NextResponse.json({ ok: true, session: created });
  }

  if (body.action === "ADD_CATALOG") {
    const item = await prisma.violationCatalog.create({
      data: {
        type: body.type,
        title: body.title,
        points: Number(body.points),
        category: body.category || (body.type === "KEBAIKAN" ? "PRESTASI" : "RINGAN"),
      },
    });
    return NextResponse.json({ ok: true, item });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
