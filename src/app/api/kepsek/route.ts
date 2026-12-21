import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const [
    totalStudents,
    totalTeachers,
    journals,
    attendances,
    violations,
    cancelledViolations,
    skls,
    habitLogs,
    ekskuls,
    classrooms,
  ] = await Promise.all([
    prisma.student.count({ where: { status: "AKTIF" } }),
    prisma.teacher.count({ where: { isActive: true } }),
    prisma.kbmJournal4F.findMany({
      orderBy: { date: "desc" },
      include: { teacher: true },
    }),
    prisma.attendanceRecord.findMany({
      include: { student: { include: { classroom: true } } },
    }),
    prisma.violationRecord.findMany({
      where: { isCancelled: false },
      orderBy: { date: "desc" },
      include: { student: { include: { classroom: true } } },
    }),
    prisma.violationRecord.findMany({
      where: { isCancelled: true },
      orderBy: { createdAt: "desc" },
      include: { student: { include: { classroom: true } } },
    }),
    prisma.graduationSkl.findMany({
      include: { student: { include: { classroom: true } } },
    }),
    prisma.habit7Log.findMany(),
    prisma.extracurricular.findMany({
      where: { isActive: true },
      include: {
        coach: true,
        members: { where: { status: "AKTIF" } },
        sessions: { where: { isHoliday: false } },
        achievements: { where: { approvalStatus: "APPROVED" } },
      },
    }),
    prisma.classroom.findMany({
      include: { students: { where: { status: "AKTIF" } } },
    }),
  ]);

  const hadirCount = attendances.filter(
    (a) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA"
  ).length;
  const attendanceRate =
    attendances.length > 0 ? Math.round((hadirCount / attendances.length) * 100) : 100;

  const ekskulStats = ekskuls.map((e) => ({
    id: e.id,
    name: e.name,
    coachName: e.coach?.name || "-",
    memberCount: e.members.length,
    sessionCount: e.sessions.length,
    achievementCount: e.achievements.length,
  }));

  const classAttendance = classrooms.map((c) => {
    const sIds = new Set(c.students.map((s) => s.id));
    const clsAtt = attendances.filter((a) => sIds.has(a.studentId));
    const h = clsAtt.filter((a) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA").length;
    const avgPoints =
      c.students.length > 0
        ? Math.round(c.students.reduce((acc, s) => acc + s.creditPoints, 0) / c.students.length)
        : 100;
    const clsHabitCount = habitLogs.filter((hl) => sIds.has(hl.studentId)).length;
    return {
      name: c.name,
      rate: clsAtt.length > 0 ? Math.round((h / clsAtt.length) * 100) : 100,
      studentCount: c.students.length,
      avgPoints,
      habitCount: clsHabitCount,
    };
  });

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const activeTeacherIds = new Set(
    journals.filter((j) => j.date >= sevenDaysAgo).map((j) => j.teacherId)
  );
  const activeStudentIds = new Set(
    habitLogs.filter((h) => h.date >= sevenDaysAgo).map((h) => h.studentId)
  );

  return NextResponse.json({
    summary: {
      totalStudents,
      totalTeachers,
      totalJournals: journals.length,
      attendanceRate,
      totalViolations: violations.filter((v) => v.type === "PELANGGARAN").length,
      totalHabitLogs: habitLogs.length,
      totalSkl: skls.length,
    },
    appActivity: {
      activeTeachers7d: activeTeacherIds.size,
      totalTeachers,
      activeStudents7d: activeStudentIds.size,
      totalStudents,
    },
    journals,
    attendances,
    violations,
    cancelledViolations,
    skls,
    ekskulStats,
    classAttendance,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const body = await req.json();

  if (body.action === "NOTE_JOURNAL") {
    await prisma.kbmJournal4F.update({
      where: { id: body.journalId },
      data: { kepsekNote: body.kepsekNote },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "CREATE_ANNOUNCEMENT") {
    await prisma.announcement.create({
      data: {
        title: body.title,
        content: body.content,
        category: body.category || "UMUM",
        targetAudience: body.targetAudience || "SEMUA",
        authorName: session.user.fullName,
      },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
