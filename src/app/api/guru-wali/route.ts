import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { HABIT_7_ITEMS } from "@/lib/constants";
import { todayWib } from "@/lib/date";

export async function GET() {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Guru Wali" }, { status: 403 });
  }

  const [settings, mentees, announcements] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.student.findMany({
      where: { guruWaliId: session.user.teacher.id, status: "AKTIF" },
      orderBy: { name: "asc" },
      include: {
        classroom: { include: { homeroomTeacher: true } },
        habit7Logs: { orderBy: { date: "desc" }, take: 30 },
        habitWeeklyNotes: { orderBy: { createdAt: "desc" }, take: 10 },
        scores: {
          where: { topic: { isPublished: true } },
          include: {
            topic: {
              include: { teachingAssignment: { include: { subject: true } } },
            },
          },
        },
      },
    }),
    prisma.announcement.findMany({
      where: { targetAudience: { in: ["SEMUA", "GURU"] } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const enriched = mentees.map((st) => {
    const totalLogs = st.habit7Logs.length;
    const totalChecks = st.habit7Logs.reduce((acc, log) => {
      return acc + HABIT_7_ITEMS.filter((i) => (log as any)[i.key]).length;
    }, 0);
    const pct = totalLogs > 0 ? Math.round((totalChecks / (totalLogs * 7)) * 100) : 0;
    const predicate =
      pct >= 80 ? "Sangat Baik" : pct >= 55 ? "Baik" : "Perlu Pembiasaan";
    const isLowPriority = totalLogs < 3 || pct < 55;
    const belowKkmCount = st.scores.filter(
      (sc) =>
        sc.score != null &&
        !sc.isMakeUp &&
        sc.score < (sc.topic?.teachingAssignment?.subject?.kkm ?? 75)
    ).length;
    const unverifiedLogsCount = st.habit7Logs.filter((l) => !l.parentVerified).length;
    const accLogsCount = st.habit7Logs.filter((l) => Boolean(l.teacherFeedback)).length;

    return {
      ...st,
      habitPct: pct,
      habitPredicate: predicate,
      isLowPriority,
      belowKkmCount,
      unverifiedLogsCount,
      accLogsCount,
    };
  });

  // Urutkan yang jarang mengisi di atas (prioritas)
  enriched.sort((a, b) => Number(b.isLowPriority) - Number(a.isLowPriority));

  return NextResponse.json({
    mentees: enriched,
    announcements,
    settings,
    teacherName: session.user.teacher.name,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "FEEDBACK_DAILY") {
    const existing = await prisma.habit7Log.findUnique({
      where: { id: body.logId },
      include: { student: { select: { guruWaliId: true } } },
    });
    if (!existing || existing.student.guruWaliId !== session.user.teacher.id) {
      return NextResponse.json({ error: "Jurnal siswa binaan tidak ditemukan." }, { status: 404 });
    }
    if (!existing.parentVerified) {
      return NextResponse.json(
        { error: "Jurnal hanya dapat di-ACC setelah diverifikasi Orang Tua terlebih dahulu." },
        { status: 400 }
      );
    }
    const updated = await prisma.habit7Log.update({
      where: { id: body.logId },
      data: {
        teacherFeedback:
          body.teacherFeedback || `Diperiksa & diapresiasi (${session.user.teacher.name})`,
      },
    });
    return NextResponse.json({ ok: true, log: updated });
  }

  if (body.action === "FEEDBACK_ALL_BULK") {
    const studentWhere = body.studentId
      ? { id: body.studentId, guruWaliId: session.user.teacher.id }
      : { guruWaliId: session.user.teacher.id, status: "AKTIF" };
    const mentees = await prisma.student.findMany({
      where: studentWhere,
      select: { id: true },
    });
    const ids = mentees.map((m) => m.id);
    if (ids.length === 0) {
      return NextResponse.json({ ok: true, count: 0 });
    }
    const res = await prisma.habit7Log.updateMany({
      where: {
        studentId: { in: ids },
        parentVerified: true,
        teacherFeedback: null,
      },
      data: {
        teacherFeedback:
          body.teacherFeedback || `Diperiksa & diapresiasi (${session.user.teacher.name})`,
      },
    });
    return NextResponse.json({ ok: true, count: res.count });
  }

  if (body.action === "WEEKLY_NOTE") {
    const created = await prisma.habit7WeeklyNote.create({
      data: {
        studentId: body.studentId,
        teacherId: session.user.teacher.id,
        weekLabel: body.weekLabel || `Minggu ${todayWib()}`,
        note: body.note,
      },
    });
    return NextResponse.json({ ok: true, note: created });
  }

  if (body.action === "REFER_TO_BK_OR_HOMEROOM") {
    const student = await prisma.student.findUnique({
      where: { id: body.studentId },
      include: { classroom: { include: { homeroomTeacher: true } } },
    });
    if (!student) {
      return NextResponse.json({ error: "Siswa tidak ditemukan" }, { status: 404 });
    }

    const targetUserIds = new Set<string>();
    if (student.classroom?.homeroomTeacher?.userId) {
      targetUserIds.add(student.classroom.homeroomTeacher.userId);
    }
    const bkUsers = await prisma.user.findMany({
      where: { roles: { some: { role: "GURU_BK" } }, isActive: true },
      select: { id: true },
    });
    bkUsers.forEach((u) => targetUserIds.add(u.id));

    for (const uid of targetUserIds) {
      await prisma.notificationItem.create({
        data: {
          userId: uid,
          title: `Rujukan Guru Wali: ${student.name}`,
          message: `Dari ${session.user.teacher.name} (Kelas ${student.classroom?.name || "-"}): ${body.reason || "Membutuhkan pendampingan lanjutan."}`,
        },
      });
    }

    return NextResponse.json({ ok: true, notifiedCount: targetUserIds.size });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
