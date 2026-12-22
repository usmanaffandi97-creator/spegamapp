import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { daysAgoWib, todayWib } from "@/lib/date";
import { promoteNextWaitingList, timesOverlap } from "@/lib/ekskul";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const [settings, ekskuls, students, achievements, dispensations, coaches] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.extracurricular.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        coach: true,
        members: {
          where: { status: { in: ["AKTIF", "WAITING_LIST", "SELEKSI"] } },
          include: { student: { include: { classroom: { include: { homeroomTeacher: true } } } } },
        },
        sessions: { where: { isHoliday: false }, orderBy: { date: "desc" } },
        attendances: { orderBy: { date: "desc" } },
      },
    }),
    prisma.student.findMany({
      where: { status: "AKTIF" },
      orderBy: { name: "asc" },
      include: {
        classroom: { include: { homeroomTeacher: true } },
        ekskulMembers: {
          where: { status: "AKTIF" },
          include: { extracurricular: true },
        },
      },
    }),
    prisma.extracurricularAchievement.findMany({
      orderBy: { date: "desc" },
      include: {
        extracurricular: true,
        students: { include: { student: { select: { name: true } } } },
      },
    }),
    prisma.dispensasiLomba.findMany({
      orderBy: { startDate: "desc" },
      include: { extracurricular: true },
    }),
    prisma.teacher.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, nip: true },
    }),
  ]);

  const studentsWithoutElective = students.filter(
    (s) => s.ekskulMembers.filter((m) => !m.extracurricular.isMandatory).length === 0
  );

  const studentById = new Map(students.map((s) => [s.id, s]));

  // Enrich dispensations with participant list
  const enrichedDispensations = dispensations.map((d) => {
    let ids: string[] = [];
    try {
      ids = JSON.parse(d.studentIds || "[]");
    } catch {
      ids = [];
    }
    const participants = ids.map((id) => {
      const st = studentById.get(id);
      return {
        id,
        name: st?.name || "Siswa",
        nis: st?.nis || "-",
        classroomName: st?.classroom?.name || "-",
      };
    });
    return { ...d, participants };
  });

  // Week start (last 7 days window in WIB)
  const weekAgo = daysAgoWib(7);

  const ekskulMissingWeeklyAttendance = ekskuls
    .filter((ex) => !ex.sessions.some((s) => s.date >= weekAgo))
    .map((ex) => ({
      id: ex.id,
      name: ex.name,
      coachName: ex.coach?.name || "-",
      scheduleDay: ex.scheduleDay,
      scheduleTime: ex.scheduleTime,
      lastSessionDate: ex.sessions[0]?.date || null,
    }));

  const coachAbsentSessions = ekskuls.flatMap((ex) =>
    ex.sessions
      .filter((s) => !s.coachPresent)
      .slice(0, 3)
      .map((s) => ({
        id: s.id,
        extracurricularId: ex.id,
        extracurricularName: ex.name,
        coachName: ex.coach?.name || "-",
        date: s.date,
        topic: s.topic,
        recordedByCoordinator: s.recordedByCoordinator,
      }))
  );

  // Frequent Alpa >= 3
  const frequentAlpaStudents: any[] = [];
  for (const ex of ekskuls) {
    const activeMembers = ex.members.filter((m) => m.status === "AKTIF");
    for (const m of activeMembers) {
      const alpaCount = ex.attendances.filter(
        (a) => a.studentId === m.studentId && a.status === "ALPA"
      ).length;
      if (alpaCount >= 3) {
        frequentAlpaStudents.push({
          memberId: m.id,
          studentId: m.studentId,
          studentName: m.student.name,
          nis: m.student.nis,
          classroomName: m.student.classroom?.name || "-",
          homeroomTeacherUserId: m.student.classroom?.homeroomTeacher?.userId || null,
          extracurricularId: ex.id,
          extracurricularName: ex.name,
          alpaCount,
        });
      }
    }
  }

  // Predicate progress per ekskul
  const predicateProgress = ekskuls.map((ex) => {
    const activeMembers = ex.members.filter((m) => m.status === "AKTIF");
    const filledCount = activeMembers.filter((m) => Boolean(m.finalPredicate)).length;
    return {
      id: ex.id,
      name: ex.name,
      coachName: ex.coach?.name || "-",
      activeCount: activeMembers.length,
      maxQuota: ex.maxQuota,
      sessionCount: ex.sessions.length,
      filledCount,
    };
  });

  return NextResponse.json({
    settings,
    ekskuls,
    studentsWithoutElective,
    allStudents: students,
    achievements,
    dispensations: enrichedDispensations,
    ekskulMissingWeeklyAttendance,
    coachAbsentSessions,
    frequentAlpaStudents,
    predicateProgress,
    coaches,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const body = await req.json();

  if (body.action === "UPDATE_EKSKUL_SCHEDULE") {
    const others = await prisma.extracurricular.findMany({
      where: {
        isActive: true,
        id: { not: body.extracurricularId },
      },
    });
    const conflicts = others.filter(
      (o) =>
        o.scheduleDay.trim().toLowerCase() === String(body.scheduleDay || "").trim().toLowerCase() &&
        o.location.trim().toLowerCase() === String(body.location || "").trim().toLowerCase() &&
        timesOverlap(o.scheduleTime, String(body.scheduleTime || ""))
    );

    if (conflicts.length > 0 && !body.force) {
      return NextResponse.json({
        conflict: true,
        conflictNames: conflicts.map((c) => `${c.name} (${c.scheduleTime})`),
      });
    }

    await prisma.extracurricular.update({
      where: { id: body.extracurricularId },
      data: {
        scheduleDay: body.scheduleDay,
        scheduleTime: body.scheduleTime,
        location: body.location,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_EKSKUL_QUOTA") {
    await prisma.extracurricular.update({
      where: { id: body.extracurricularId },
      data: { maxQuota: Math.max(1, Number(body.maxQuota || 30)) },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "MOVE_OR_ASSIGN_STUDENT") {
    const targetEx = await prisma.extracurricular.findUnique({
      where: { id: body.extracurricularId },
    });
    if (!targetEx) {
      return NextResponse.json({ error: "Ekskul tujuan tidak ditemukan." }, { status: 404 });
    }
    const existingActive = await prisma.extracurricularMember.findMany({
      where: {
        studentId: body.studentId,
        status: "AKTIF",
        extracurricularId: {
          notIn: [body.extracurricularId, ...(body.fromExtracurricularId ? [body.fromExtracurricularId] : [])],
        },
      },
      include: { extracurricular: true },
    });
    const conflict = existingActive.find(
      (m) =>
        m.extracurricular.scheduleDay.trim().toLowerCase() ===
          targetEx.scheduleDay.trim().toLowerCase() &&
        timesOverlap(m.extracurricular.scheduleTime, targetEx.scheduleTime)
    );
    if (conflict) {
      return NextResponse.json(
        {
          error: `Jadwal bentrok dengan ${conflict.extracurricular.name} (${conflict.extracurricular.scheduleDay}, ${conflict.extracurricular.scheduleTime}).`,
        },
        { status: 400 }
      );
    }

    if (body.fromExtracurricularId) {
      await prisma.extracurricularMember.updateMany({
        where: {
          extracurricularId: body.fromExtracurricularId,
          studentId: body.studentId,
        },
        data: { status: "KELUAR", removedReason: "Dipindahkan Koordinator" },
      });
      await promoteNextWaitingList(body.fromExtracurricularId, todayWib());
    }

    await prisma.extracurricularMember.upsert({
      where: {
        extracurricularId_studentId: {
          extracurricularId: body.extracurricularId,
          studentId: body.studentId,
        },
      },
      update: { status: "AKTIF", joinedAt: todayWib(), rejectionReason: null },
      create: {
        extracurricularId: body.extracurricularId,
        studentId: body.studentId,
        status: "AKTIF",
        joinedAt: todayWib(),
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "DEACTIVATE_MEMBER") {
    const updated = await prisma.extracurricularMember.update({
      where: { id: body.memberId },
      data: { status: "KELUAR", removedReason: body.reason || "Dinonaktifkan Koordinator" },
    });
    await promoteNextWaitingList(updated.extracurricularId, todayWib());
    return NextResponse.json({ ok: true });
  }

  if (body.action === "ASSIGN_COACH") {
    const updated = await prisma.extracurricular.update({
      where: { id: body.extracurricularId },
      data: { coachId: body.coachId || null },
    });
    if (body.coachId) {
      const t = await prisma.teacher.findUnique({ where: { id: body.coachId } });
      if (t) {
        await prisma.userRole.upsert({
          where: { userId_role: { userId: t.userId, role: "PELATIH_EKSKUL" } },
          update: {},
          create: { userId: t.userId, role: "PELATIH_EKSKUL" },
        });
      }
    }
    return NextResponse.json({ ok: true, ekskul: updated });
  }

  if (body.action === "CREATE_EXTERNAL_COACH") {
    const username = String(body.username || "").trim();
    const name = String(body.name || "").trim();
    if (!username || !name) {
      return NextResponse.json({ error: "Nama dan username pelatih wajib diisi." }, { status: 400 });
    }
    const dup = await prisma.user.findUnique({ where: { username } });
    if (dup) {
      return NextResponse.json({ error: "Username sudah dipakai akun lain." }, { status: 400 });
    }
    const hashed = await bcrypt.hash("123456", 10);
    const user = await prisma.user.create({
      data: {
        username,
        password: hashed,
        fullName: name,
        mustChangePassword: true,
        roles: { create: [{ role: "PELATIH_EKSKUL" }] },
      },
    });
    const coach = await prisma.teacher.create({
      data: {
        userId: user.id,
        nip: `EXT-${Date.now().toString().slice(-6)}`,
        name,
      },
    });
    if (body.extracurricularId) {
      await prisma.extracurricular.update({
        where: { id: body.extracurricularId },
        data: { coachId: coach.id },
      });
    }
    return NextResponse.json({ ok: true, coach });
  }

  if (body.action === "APPROVE_ACHIEVEMENT") {
    const ach = await prisma.extracurricularAchievement.update({
      where: { id: body.achievementId },
      data: { approvalStatus: body.approve ? "APPROVED" : "REJECTED" },
      include: { students: { include: { student: true } } },
    });
    if (body.approve && ach.students.length > 0) {
      for (const link of ach.students) {
        await prisma.violationRecord.create({
          data: {
            studentId: link.studentId,
            date: ach.date,
            type: "KEBAIKAN",
            category: "PRESTASI",
            title: `Prestasi Ekskul: ${ach.title} (${ach.rank} - ${ach.level})`,
            pointsDelta: 10,
            reportedBy: session.user.fullName,
            method: "SISTEM",
            status: "SELESAI",
          },
        });
        const updatedSt = await prisma.student.update({
          where: { id: link.studentId },
          data: { creditPoints: { increment: 10 } },
        });
        await prisma.notificationItem.create({
          data: {
            userId: updatedSt.userId,
            title: "Prestasi Ekskul Disetujui (+10 Poin)!",
            message: `${ach.title} (${ach.rank}) disetujui Koordinator Ekskul. Poin kebaikan +10.`,
          },
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "APPROVE_DISPENSASI") {
    const disp = await prisma.dispensasiLomba.update({
      where: { id: body.dispensasiId },
      data: { status: "APPROVED", rejectionReason: null },
    });

    const studentIds: string[] = JSON.parse(disp.studentIds || "[]");
    const start = new Date(disp.startDate + "T00:00:00Z");
    const end = new Date(disp.endDate + "T00:00:00Z");
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const dateStr = d.toISOString().slice(0, 10);
      for (const sid of studentIds) {
        await prisma.attendanceRecord.create({
          data: {
            studentId: sid,
            date: dateStr,
            sessionHours: "HARIAN",
            status: "DISPENSASI_LOMBA",
            type: "HARIAN",
            note: `Dispensasi Lomba: ${disp.eventName}`,
            validatedByHomeroom: true,
          },
        });
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "REJECT_DISPENSASI") {
    const disp = await prisma.dispensasiLomba.update({
      where: { id: body.dispensasiId },
      data: {
        status: "REJECTED",
        rejectionReason: body.reason || "Ditolak oleh Koordinator Ekstrakurikuler",
      },
      include: { extracurricular: { include: { coach: true } } },
    });

    if (disp.extracurricular.coach?.userId) {
      await prisma.notificationItem.create({
        data: {
          userId: disp.extracurricular.coach.userId,
          title: `Dispensasi Lomba Ditolak: ${disp.eventName}`,
          message: `Alasan: ${disp.rejectionReason}`,
        },
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "NOTIFY_ALPA_EKSKUL") {
    const { studentName, classroomName, extracurricularName, alpaCount, homeroomTeacherUserId } = body;
    const targetUserIds = new Set<string>();
    if (homeroomTeacherUserId) targetUserIds.add(homeroomTeacherUserId);

    const bkUsers = await prisma.user.findMany({
      where: { roles: { some: { role: "GURU_BK" } }, isActive: true },
      select: { id: true },
    });
    bkUsers.forEach((u) => targetUserIds.add(u.id));

    for (const uid of targetUserIds) {
      await prisma.notificationItem.create({
        data: {
          userId: uid,
          title: `Peringatan Alpa Ekskul (${alpaCount}x)`,
          message: `${studentName} (${classroomName}) tercatat Alpa ${alpaCount}x pada ekskul ${extracurricularName}. Mohon tindak lanjut pembinaan.`,
        },
      });
    }
    return NextResponse.json({ ok: true, notifiedCount: targetUserIds.size });
  }

  if (body.action === "RECORD_COORDINATOR_ATTENDANCE") {
    const { extracurricularId, date, topic, records } = body;
    await prisma.extracurricularSession.upsert({
      where: { extracurricularId_date: { extracurricularId, date } },
      update: { topic: topic || "Latihan Rutin", coachPresent: false, recordedByCoordinator: true },
      create: { extracurricularId, date, topic: topic || "Latihan Rutin", coachPresent: false, recordedByCoordinator: true },
    });
    await prisma.extracurricularAttendance.deleteMany({ where: { extracurricularId, date } });
    await prisma.extracurricularAttendance.createMany({
      data: records.map((r: any) => ({
        extracurricularId,
        studentId: r.studentId,
        date,
        status: r.status,
      })),
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "IMPORT_MEMBERS_BULK") {
    const rows = (body.rows || []) as { nis?: string; name?: string }[];
    const exId = body.extracurricularId;
    if (!exId) {
      return NextResponse.json({ error: "Pilih ekstrakurikuler terlebih dahulu." }, { status: 400 });
    }
    const allStudents = await prisma.student.findMany({ where: { status: "AKTIF" } });
    let count = 0;
    for (const r of rows) {
      const nis = String(r.nis || "").trim();
      const name = String(r.name || "").trim().toLowerCase();
      const st = allStudents.find(
        (s) => (nis && s.nis === nis) || (name && s.name.toLowerCase() === name)
      );
      if (!st) continue;
      await prisma.extracurricularMember.upsert({
        where: { extracurricularId_studentId: { extracurricularId: exId, studentId: st.id } },
        update: { status: "AKTIF", joinedAt: todayWib() },
        create: { extracurricularId: exId, studentId: st.id, status: "AKTIF", joinedAt: todayWib() },
      });
      count++;
    }
    return NextResponse.json({ ok: true, count });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
