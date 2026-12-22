import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { HABIT_7_ITEMS } from "@/lib/constants";
import { nowIsoWib, todayWib } from "@/lib/date";
import { promoteNextWaitingList, timesOverlap } from "@/lib/ekskul";

function diffDays(dateStrA: string, dateStrB: string): number {
  const a = new Date(dateStrA + "T00:00:00Z").getTime();
  const b = new Date(dateStrB + "T00:00:00Z").getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export async function GET() {
  const session = await getSession();
  if (!session || !session.user.student) {
    return NextResponse.json({ error: "Akses khusus Siswa & Orang Tua" }, { status: 403 });
  }

  const settings =
    session.settings ||
    (await prisma.schoolSettings.findUnique({ where: { id: "default" } }));

  const student = await prisma.student.findUnique({
    where: { id: session.user.student.id },
    include: {
      classroom: { include: { homeroomTeacher: true } },
      guruWali: true,
      habit7Logs: { orderBy: { date: "desc" } },
      habitWeeklyNotes: {
        orderBy: { createdAt: "desc" },
        include: { teacher: true },
      },
      attendances: {
        orderBy: { date: "desc" },
        include: { teachingAssignment: { include: { subject: true } } },
      },
      earlyLeaves: { orderBy: { date: "desc" } },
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
      violations: {
        where: { isCancelled: false },
        orderBy: { date: "desc" },
      },
      counselings: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          date: true,
          scheduledTime: true,
          room: true,
          topic: true,
          requestType: true,
          status: true,
          counselor: { select: { name: true } },
        },
      },
      ekskulMembers: {
        include: {
          extracurricular: {
            include: {
              coach: { select: { name: true } },
              infoBoards: { orderBy: { createdAt: "desc" }, take: 3 },
              sessions: { orderBy: { date: "desc" } },
            },
          },
        },
      },
      ekskulAttendance: {
        orderBy: { date: "desc" },
        include: { extracurricular: true },
      },
      achievementLinks: {
        include: {
          achievement: {
            include: { extracurricular: true },
          },
        },
      },
      graduationSkl: true,
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Data siswa tidak ditemukan" }, { status: 404 });
  }

  // Filter announcements
  const grade = student.classroom?.gradeLevel || "";
  const clsName = student.classroom?.name || "";
  const announcements = await prisma.announcement.findMany({
    where: {
      OR: [
        { targetAudience: "SEMUA" },
        { targetAudience: `KELAS_${grade}` },
        { targetAudience: clsName },
      ],
    },
    include: {
      reads: { where: { userId: session.user.id } },
    },
    orderBy: { createdAt: "desc" },
    take: 15,
  });

  // All active extracurriculars sorted alphabetically
  const allEkskul = await prisma.extracurricular.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    include: {
      coach: { select: { name: true } },
      members: { where: { status: { in: ["AKTIF", "WAITING_LIST", "SELEKSI"] } } },
    },
  });

  // Check SKL open window
  const nowIso = nowIsoWib();
  const sklOpen =
    Boolean(settings?.sklOpenFrom && settings?.sklOpenUntil) &&
    nowIso >= (settings?.sklOpenFrom || "") &&
    nowIso <= (settings?.sklOpenUntil || "");

  // Check Grades (Nilai Akhir Mapel) open window
  const gradesOpen =
    Boolean(settings?.gradesOpenFrom && settings?.gradesOpenUntil) &&
    nowIso >= (settings?.gradesOpenFrom || "") &&
    nowIso <= (settings?.gradesOpenUntil || "");

  // Group published scores by subject & compute final grade when gradesOpen
  const subjectMap = new Map<
    string,
    {
      subjectId: string;
      subjectName: string;
      useWeightedScore: boolean;
      formativeWeight: number;
      sumativeWeight: number;
      formatifScores: number[];
      sumatifScores: number[];
    }
  >();

  for (const sc of student.scores) {
    const ta = sc.topic.teachingAssignment;
    const subj = ta.subject;
    if (!subjectMap.has(ta.id)) {
      subjectMap.set(ta.id, {
        subjectId: subj.id,
        subjectName: subj.name,
        useWeightedScore: Boolean(ta.useWeightedScore),
        formativeWeight: ta.formativeWeight ?? 60,
        sumativeWeight: ta.sumativeWeight ?? 40,
        formatifScores: [],
        sumatifScores: [],
      });
    }
    const entry = subjectMap.get(ta.id)!;
    if (sc.score != null && !sc.isMakeUp) {
      if (sc.topic.category === "FORMATIF") {
        entry.formatifScores.push(sc.score);
      } else {
        entry.sumatifScores.push(sc.score);
      }
    }
  }

  const subjectFinalGrades = Array.from(subjectMap.values()).map((entry) => {
    const allScores = [...entry.formatifScores, ...entry.sumatifScores];
    let finalScore: number | null = null;

    if (!entry.useWeightedScore) {
      if (allScores.length > 0) {
        finalScore = Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length);
      }
    } else {
      const avgF =
        entry.formatifScores.length > 0
          ? entry.formatifScores.reduce((a, b) => a + b, 0) / entry.formatifScores.length
          : null;
      const avgS =
        entry.sumatifScores.length > 0
          ? entry.sumatifScores.reduce((a, b) => a + b, 0) / entry.sumatifScores.length
          : null;
      if (avgF !== null && avgS !== null) {
        const totalW = entry.formativeWeight + entry.sumativeWeight || 100;
        finalScore = Math.round((avgF * entry.formativeWeight + avgS * entry.sumativeWeight) / totalW);
      } else if (avgS !== null) {
        finalScore = Math.round(avgS);
      } else if (avgF !== null) {
        finalScore = Math.round(avgF);
      }
    }
    return {
      subjectId: entry.subjectId,
      subjectName: entry.subjectName,
      finalScore,
    };
  });

  // Habit stats
  const totalLogs = student.habit7Logs.length;
  const totalChecks = student.habit7Logs.reduce((acc, log) => {
    const c = HABIT_7_ITEMS.filter((i) => (log as any)[i.key]).length;
    return acc + c;
  }, 0);
  const habitPct = totalLogs > 0 ? Math.round((totalChecks / (totalLogs * 7)) * 100) : 0;

  // Attendance stats
  const totalAtt = student.attendances.length;
  const hadirAtt = student.attendances.filter(
    (a) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA"
  ).length;
  const attPct = totalAtt > 0 ? Math.round((hadirAtt / totalAtt) * 100) : 100;

  const [ekskulAchievements, allDispensations] = await Promise.all([
    prisma.extracurricularAchievement.findMany({
      where: {
        approvalStatus: "APPROVED",
        students: { some: { studentId: student.id } },
      },
      orderBy: { date: "desc" },
      include: { extracurricular: { select: { name: true } } },
    }),
    prisma.dispensasiLomba.findMany({
      orderBy: { startDate: "desc" },
      take: 40,
      include: { extracurricular: { select: { name: true } } },
    }),
  ]);
  const ekskulDispensations = allDispensations.filter((d) => {
    try {
      const ids: string[] = JSON.parse(d.studentIds || "[]");
      return ids.includes(student.id);
    } catch {
      return false;
    }
  });

  return NextResponse.json({
    student: {
      ...student,
      parentPin: undefined, // Never expose PIN to client
      isDefaultPin: student.parentPin === "1234",
      graduationSkl: sklOpen ? student.graduationSkl : null,
    },
    ekskulAchievements,
    ekskulDispensations,
    sklOpen,
    gradesOpen,
    subjectFinalGrades: gradesOpen ? subjectFinalGrades : [],
    settings,
    announcements: announcements.map((a) => ({
      ...a,
      isReadByMe: a.reads.length > 0,
    })),
    allEkskul: allEkskul.map((e) => ({
      id: e.id,
      name: e.name,
      scheduleDay: e.scheduleDay,
      scheduleTime: e.scheduleTime,
      location: e.location,
      description: e.description,
      requirements: e.requirements,
      maxQuota: e.maxQuota,
      registrationType: e.registrationType,
      isMandatory: e.isMandatory,
      mandatoryGrade: e.mandatoryGrade,
      disabledGrades: e.disabledGrades,
      regOpenFrom: e.regOpenFrom,
      regOpenUntil: e.regOpenUntil,
      coachName: e.coach?.name || "-",
      activeCount: e.members.filter((m) => m.status === "AKTIF").length,
      waitingCount: e.members.filter((m) => m.status === "WAITING_LIST").length,
    })),
    quickStats: {
      attPct,
      habitPct,
      creditPoints: student.creditPoints,
    },
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.user.student) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await req.json();
  const student = session.user.student;
  const today = todayWib();
  const settings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });

  if (body.action === "SAVE_HABIT") {
    const targetDate = String(body.date || today).trim();
    const d = /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? diffDays(targetDate, today) : NaN;
    if (Number.isNaN(d) || d < 0 || d > 3) {
      return NextResponse.json(
        { error: "Jurnal 7 Kebiasaan hanya dapat diisi untuk hari ini hingga maksimal 3 hari ke belakang." },
        { status: 400 }
      );
    }

    const existing = await prisma.habit7Log.findUnique({
      where: { studentId_date: { studentId: student.id, date: targetDate } },
      select: { parentVerified: true, teacherFeedback: true },
    });
    if (existing && existing.teacherFeedback) {
      return NextResponse.json(
        {
          error:
            "Jurnal tanggal ini sudah di-ACC Guru Wali sehingga terkunci dan tidak dapat diubah.",
        },
        { status: 400 }
      );
    }

    const log = await prisma.habit7Log.upsert({
      where: { studentId_date: { studentId: student.id, date: targetDate } },
      update: {
        bangunPagi: Boolean(body.bangunPagi),
        beribadah: Boolean(body.beribadah),
        berolahraga: Boolean(body.berolahraga),
        makanSehat: Boolean(body.makanSehat),
        gemarBelajar: Boolean(body.gemarBelajar),
        bermasyarakat: Boolean(body.bermasyarakat),
        tidurCepat: Boolean(body.tidurCepat),
        notes: body.notes || null,
        semester: settings?.semester || "GANJIL",
        academicYear: settings?.academicYear || "2026/2027",
      },
      create: {
        studentId: student.id,
        date: targetDate,
        bangunPagi: Boolean(body.bangunPagi),
        beribadah: Boolean(body.beribadah),
        berolahraga: Boolean(body.berolahraga),
        makanSehat: Boolean(body.makanSehat),
        gemarBelajar: Boolean(body.gemarBelajar),
        bermasyarakat: Boolean(body.bermasyarakat),
        tidurCepat: Boolean(body.tidurCepat),
        notes: body.notes || null,
        semester: settings?.semester || "GANJIL",
        academicYear: settings?.academicYear || "2026/2027",
      },
    });
    return NextResponse.json({ ok: true, log });
  }

  if (body.action === "VERIFY_PARENT_BULK") {
    if (String(body.pin || "") !== student.parentPin) {
      return NextResponse.json(
        { error: "PIN Orang Tua salah! Verifikasi dibatalkan." },
        { status: 403 }
      );
    }
    const logIds: string[] = Array.isArray(body.logIds) ? body.logIds : [];
    if (logIds.length === 0) {
      return NextResponse.json({ error: "Pilih minimal 1 tanggal jurnal." }, { status: 400 });
    }
    let pinChanged = false;
    if (student.parentPin === "1234") {
      const newPin = String(body.newPin || "").trim();
      if (!/^\d{4,8}$/.test(newPin) || newPin === "1234") {
        return NextResponse.json(
          {
            requirePinChange: true,
            error:
              "PIN masih bawaan (1234). Wajib buat PIN baru Orang Tua (4-8 digit angka, bukan 1234) saat verifikasi pertama.",
          },
          { status: 400 }
        );
      }
      await prisma.student.update({
        where: { id: student.id },
        data: { parentPin: newPin },
      });
      pinChanged = true;
    }
    await prisma.habit7Log.updateMany({
      where: { id: { in: logIds }, studentId: student.id },
      data: { parentVerified: true },
    });
    return NextResponse.json({ ok: true, count: logIds.length, pinChanged });
  }

  if (body.action === "CHANGE_PARENT_PIN") {
    if (String(body.oldPin || "") !== student.parentPin) {
      return NextResponse.json({ error: "PIN Orang Tua saat ini salah." }, { status: 403 });
    }
    const newPin = String(body.newPin || "").trim();
    if (!/^\d{4,8}$/.test(newPin) || newPin === "1234") {
      return NextResponse.json(
        { error: "PIN baru harus 4-8 digit angka dan tidak boleh 1234." },
        { status: 400 }
      );
    }
    await prisma.student.update({
      where: { id: student.id },
      data: { parentPin: newPin },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "REQUEST_BK") {
    const created = await prisma.counselingSession.create({
      data: {
        studentId: student.id,
        date: body.preferredDate || today,
        topic: body.topic,
        summary: body.notes || "Pengajuan konsultasi mandiri siswa.",
        requestType: "MANDIRI",
        status: "DIAJUKAN",
        isConfidential: true,
      },
    });
    return NextResponse.json({ ok: true, session: created });
  }

  if (body.action === "MARK_ANN_READ") {
    await prisma.announcementRead.upsert({
      where: {
        announcementId_userId: {
          announcementId: body.announcementId,
          userId: session.user.id,
        },
      },
      update: {},
      create: {
        announcementId: body.announcementId,
        userId: session.user.id,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "REGISTER_EKSKUL") {
    const ekskul = await prisma.extracurricular.findUnique({
      where: { id: body.extracurricularId },
      include: {
        members: { where: { status: { in: ["AKTIF", "WAITING_LIST", "SELEKSI"] } } },
      },
    });
    if (!ekskul || !ekskul.isActive) {
      return NextResponse.json({ error: "Ekskul tidak tersedia." }, { status: 404 });
    }

    // Check open schedule
    const openFrom = ekskul.regOpenFrom || settings?.ekskulOpenFrom || "2000-01-01";
    const openUntil = ekskul.regOpenUntil || settings?.ekskulOpenUntil || "2099-12-31";
    if (today < openFrom || today > openUntil) {
      return NextResponse.json(
        { error: "Masa pendaftaran untuk ekskul ini sedang ditutup." },
        { status: 400 }
      );
    }

    // Check existing memberships
    const myMemberships = await prisma.extracurricularMember.findMany({
      where: {
        studentId: student.id,
        status: { in: ["AKTIF", "WAITING_LIST", "SELEKSI"] },
      },
      include: { extracurricular: true },
    });

    // Check schedule conflict (using time overlap)
    const conflict = myMemberships.find(
      (m) =>
        m.extracurricular.scheduleDay.trim().toLowerCase() ===
          ekskul.scheduleDay.trim().toLowerCase() &&
        timesOverlap(m.extracurricular.scheduleTime, ekskul.scheduleTime) &&
        m.extracurricularId !== ekskul.id
    );
    if (conflict) {
      return NextResponse.json(
        {
          error: `Jadwal bentrok dengan ${conflict.extracurricular.name} (${conflict.extracurricular.scheduleDay}, ${conflict.extracurricular.scheduleTime}).`,
        },
        { status: 400 }
      );
    }

    // Check max elective quota (AKTIF + SELEKSI count toward choice limit)
    const electiveCount = myMemberships.filter(
      (m) =>
        !m.extracurricular.isMandatory &&
        (m.status === "AKTIF" || m.status === "SELEKSI")
    ).length;
    const maxChoice = settings?.maxEkskulChoice ?? 2;
    if (!ekskul.isMandatory && electiveCount >= maxChoice) {
      return NextResponse.json(
        { error: `Anda sudah mencapai batas maksimal ${maxChoice} ekskul pilihan.` },
        { status: 400 }
      );
    }

    const activeCount = ekskul.members.filter((m) => m.status === "AKTIF").length;
    let targetStatus = "AKTIF";
    if (ekskul.registrationType === "SELEKSI") {
      targetStatus = "SELEKSI";
    } else if (activeCount >= ekskul.maxQuota) {
      const myWaiting = myMemberships.filter((m) => m.status === "WAITING_LIST").length;
      if (myWaiting >= 1) {
        return NextResponse.json(
          { error: "Maksimal hanya boleh masuk 1 Daftar Tunggu (Waiting List)." },
          { status: 400 }
        );
      }
      targetStatus = "WAITING_LIST";
    }

    const member = await prisma.extracurricularMember.upsert({
      where: {
        extracurricularId_studentId: {
          extracurricularId: ekskul.id,
          studentId: student.id,
        },
      },
      update: { status: targetStatus, joinedAt: today, rejectionReason: null },
      create: {
        extracurricularId: ekskul.id,
        studentId: student.id,
        status: targetStatus,
        joinedAt: today,
      },
    });

    return NextResponse.json({ ok: true, member, status: targetStatus });
  }

  if (body.action === "LEAVE_EKSKUL") {
    const ekskul = await prisma.extracurricular.findUnique({
      where: { id: body.extracurricularId },
    });
    if (ekskul?.isMandatory) {
      return NextResponse.json(
        { error: "Ekskul wajib tidak dapat ditinggalkan secara mandiri." },
        { status: 400 }
      );
    }
    const openUntil = ekskul?.regOpenUntil || settings?.ekskulOpenUntil || "2099-12-31";
    if (today > openUntil) {
      return NextResponse.json(
        {
          error:
            "Masa pendaftaran/perubahan ekskul sudah ditutup. Hubungi Pelatih atau Koordinator untuk pindah/keluar.",
        },
        { status: 400 }
      );
    }
    await prisma.extracurricularMember.updateMany({
      where: {
        extracurricularId: body.extracurricularId,
        studentId: student.id,
      },
      data: { status: "KELUAR" },
    });
    await promoteNextWaitingList(body.extracurricularId, today);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
