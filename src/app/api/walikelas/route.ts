import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

function todayWib(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

export async function GET() {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Wali Kelas" }, { status: 403 });
  }

  const settings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });
  const classrooms = await prisma.classroom.findMany({
    where: { homeroomTeacherId: session.user.teacher.id },
    include: {
      students: {
        where: { status: "AKTIF" },
        orderBy: { name: "asc" },
        include: {
          attendances: true,
          earlyLeaves: { orderBy: { date: "desc" }, take: 10 },
          ekskulMembers: {
            where: { status: "AKTIF" },
            include: { extracurricular: true },
          },
          ekskulAttendance: {
            include: { extracurricular: { select: { id: true, name: true } } },
          },
          violations: { where: { isCancelled: false }, orderBy: { date: "desc" } },
          counselings: { select: { status: true } },
          scores: {
            where: { topic: { isPublished: true } },
            include: {
              topic: {
                include: { teachingAssignment: { include: { subject: true } } },
              },
            },
          },
          attitudeScores: {
            include: { teachingAssignment: { include: { subject: true } } },
          },
        },
      },
    },
  });

  const [ekskuls, announcements] = await Promise.all([
    prisma.extracurricular.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, isMandatory: true },
    }),
    prisma.announcement.findMany({
      where: { targetAudience: { in: ["SEMUA", "GURU"] } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  return NextResponse.json({ classrooms, settings, ekskuls, announcements, todayWib: todayWib() });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "VALIDATE_RAPOR") {
    await prisma.attendanceRecord.updateMany({
      where: { studentId: body.studentId },
      data: { validatedByHomeroom: true },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "VALIDATE_ALL_RAPOR") {
    const cls = await prisma.classroom.findFirst({
      where: { id: body.classroomId, homeroomTeacherId: session.user.teacher.id },
      include: { students: { where: { status: "AKTIF" }, select: { id: true } } },
    });
    if (!cls) {
      return NextResponse.json({ error: "Kelas tidak ditemukan" }, { status: 404 });
    }
    const ids = cls.students.map((s) => s.id);
    if (ids.length > 0) {
      await prisma.attendanceRecord.updateMany({
        where: { studentId: { in: ids } },
        data: { validatedByHomeroom: true },
      });
    }
    return NextResponse.json({ ok: true, count: ids.length });
  }

  if (body.action === "RECORD_WA_ABSENCE") {
    const targetDate = body.date || todayWib();
    await prisma.attendanceRecord.create({
      data: {
        studentId: body.studentId,
        date: targetDate,
        sessionHours: "HARIAN",
        status: body.status, // SAKIT or IZIN
        type: "HARIAN",
        note: `Izin via WA Orang Tua: ${body.note || "-"}`,
        validatedByHomeroom: true,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "RECORD_EARLY_LEAVE") {
    const today = body.date || todayWib();
    await prisma.earlyLeaveRecord.create({
      data: {
        studentId: body.studentId,
        date: today,
        timeLeft: body.timeLeft || new Date().toTimeString().slice(0, 5),
        reason: body.reason,
        recordedBy: session.user.teacher.name,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "RESET_STUDENT_ACCESS") {
    const student = await prisma.student.findUnique({ where: { id: body.studentId } });
    if (!student) return NextResponse.json({ error: "Siswa tidak ditemukan" }, { status: 404 });

    const hashed = await bcrypt.hash("123456", 10);
    await prisma.user.update({
      where: { id: student.userId },
      data: { password: hashed, mustChangePassword: true },
    });
    await prisma.student.update({
      where: { id: student.id },
      data: { parentPin: "1234" },
    });
    return NextResponse.json({ ok: true, message: "Password direset ke 123456 & PIN Ortu ke 1234." });
  }

  if (body.action === "ADD_ACHIEVEMENT") {
    const ach = await prisma.extracurricularAchievement.create({
      data: {
        extracurricularId: body.extracurricularId,
        title: body.title,
        level: body.level,
        rank: body.rank,
        date: body.date || todayWib(),
        approvalStatus: "APPROVED",
        students: { create: [{ studentId: body.studentId }] },
      },
    });
    return NextResponse.json({ ok: true, achievement: ach });
  }

  if (body.action === "SAVE_HOMEROOM_NOTE") {
    await prisma.student.update({
      where: { id: body.studentId },
      data: { homeroomNote: body.homeroomNote || "" },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_ATTENDANCE_STATUS") {
    await prisma.attendanceRecord.update({
      where: { id: body.attendanceId },
      data: {
        status: body.status,
        note: body.note || "Diperbarui oleh Wali Kelas",
        validatedByHomeroom: true,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_STUDENT_SPECIAL") {
    await prisma.student.update({
      where: { id: body.studentId },
      data: {
        isAbk: Boolean(body.isAbk),
        specialSupportNote: body.specialSupportNote ? String(body.specialSupportNote).trim() : null,
      },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
