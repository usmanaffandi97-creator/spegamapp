import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getPredicate } from "@/lib/constants";
import { todayWib } from "@/lib/date";
import { evaluateKktp } from "@/lib/kktp";
import { recordAuditLog } from "@/lib/audit";

function diffDays(dateStrA: string, dateStrB: string): number {
  const a = new Date(dateStrA + "T00:00:00Z").getTime();
  const b = new Date(dateStrB + "T00:00:00Z").getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus guru" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") || todayWib();

  const [
    assignments,
    substitutePool,
    dailyJournals,
    subjects,
    classrooms,
    gateLateViolations,
  ] = await Promise.all([
    prisma.teachingAssignment.findMany({
      where: { teacherId: session.user.teacher.id },
      include: {
        subject: true,
        classroom: {
          include: {
            students: {
              where: { status: "AKTIF" },
              orderBy: { name: "asc" },
            },
          },
        },
        attendances: { orderBy: { date: "desc" } },
        assessmentTopics: {
          orderBy: { date: "asc" },
          include: { scores: true },
        },
        attitudeScores: true,
        weeklySchedules: { orderBy: [{ dayOfWeek: "asc" }, { period: "asc" }] },
      },
    }),
    // Pool untuk Guru Pengganti / Piket (TIDAK menyertakan nilai/scores!)
    prisma.teachingAssignment.findMany({
      where: { NOT: { teacherId: session.user.teacher.id } },
      select: {
        id: true,
        teacher: { select: { name: true } },
        subject: { select: { id: true, name: true, code: true } },
        classroom: {
          select: {
            id: true,
            name: true,
            students: {
              where: { status: "AKTIF" },
              orderBy: { name: "asc" },
              select: { id: true, nis: true, name: true },
            },
          },
        },
      },
    }),
    prisma.kbmJournal4F.findMany({
      where: { teacherId: session.user.teacher.id },
      orderBy: { date: "desc" },
      take: 30,
    }),
    prisma.subject.findMany({ orderBy: { name: "asc" } }),
    prisma.classroom.findMany({ orderBy: { name: "asc" } }),
    prisma.violationRecord.findMany({
      where: {
        date,
        isCancelled: false,
        title: { contains: "Terlambat" },
      },
      select: { studentId: true },
    }),
  ]);

  const priorExcused = await prisma.attendanceRecord.findMany({
    where: { date, status: { in: ["SAKIT", "IZIN", "DISPENSASI_LOMBA"] } },
    select: { studentId: true, status: true },
  });
  const priorExcusedMap: Record<string, string> = {};
  priorExcused.forEach((p) => {
    priorExcusedMap[p.studentId] = p.status;
  });

  const announcements = await prisma.announcement.findMany({
    where: { targetAudience: { in: ["SEMUA", "GURU"] } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const settings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });
  let globalHolidays: string[] = [];
  try {
    const parsed = JSON.parse(settings?.globalHolidays || "[]");
    globalHolidays = Array.isArray(parsed)
      ? parsed.map((h: any) => (typeof h === "string" ? h : h?.date)).filter(Boolean)
      : [];
  } catch {
    globalHolidays = [];
  }

  const approvedDispensations = await prisma.dispensasiLomba.findMany({
    where: {
      status: "APPROVED",
      startDate: { lte: date },
      endDate: { gte: date },
    },
    include: { extracurricular: { select: { name: true } } },
  });
  const dispensasiMap: Record<string, string> = {};
  for (const d of approvedDispensations) {
    try {
      const ids: string[] = JSON.parse(d.studentIds || "[]");
      for (const sid of ids) {
        if (!dispensasiMap[sid]) {
          dispensasiMap[sid] = `${d.eventName} (${d.extracurricular.name})`;
        }
      }
    } catch {}
  }

  return NextResponse.json({
    assignments,
    substitutePool,
    dailyJournals,
    subjects,
    classrooms,
    gateLateStudentIds: gateLateViolations.map((v) => v.studentId),
    priorExcusedMap,
    dispensasiMap,
    globalHolidays,
    announcements,
    todayWib: todayWib(),
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus guru" }, { status: 403 });
  }

  const teacher = session.user.teacher;
  const body = await req.json();
  const today = todayWib();
  const settings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });

  if (body.action === "CLAIM_ASSIGNMENT") {
    const existing = await prisma.teachingAssignment.findFirst({
      where: {
        teacherId: teacher.id,
        subjectId: body.subjectId,
        classroomId: body.classroomId,
      },
    });
    if (existing) {
      return NextResponse.json({ error: "Kelas & mapel ini sudah Anda ampu." }, { status: 400 });
    }
    const created = await prisma.teachingAssignment.create({
      data: {
        teacherId: teacher.id,
        subjectId: body.subjectId,
        classroomId: body.classroomId,
      },
    });
    return NextResponse.json({ ok: true, assignment: created });
  }

  if (body.action === "SAVE_ATTENDANCE") {
    const targetDate = body.date || today;
    let holidayDates: string[] = [];
    try {
      const parsed = JSON.parse(settings?.globalHolidays || "[]");
      holidayDates = Array.isArray(parsed)
        ? parsed.map((h: any) => (typeof h === "string" ? h : h?.date)).filter(Boolean)
        : [];
    } catch {
      holidayDates = [];
    }
    if (holidayDates.includes(targetDate)) {
      return NextResponse.json(
        { error: "Tanggal ini tercatat sebagai Hari Libur Sekolah, presensi tidak perlu diisi." },
        { status: 400 }
      );
    }

    const d = diffDays(targetDate, today);
    if (d < 0 || d > 3) {
      return NextResponse.json(
        { error: "Presensi KBM hanya dapat diisi untuk hari ini hingga maksimal 3 hari ke belakang." },
        { status: 400 }
      );
    }

    const { teachingAssignmentId, sessionHours, isSubstitute, records } = body as {
      teachingAssignmentId: string;
      sessionHours: string;
      isSubstitute?: boolean;
      records: { studentId: string; status: string; note?: string; isLateFromGate?: boolean }[];
    };

    await prisma.attendanceRecord.deleteMany({
      where: {
        teachingAssignmentId,
        date: targetDate,
        sessionHours: sessionHours || "JP 1-2",
        type: "KBM",
      },
    });

    await prisma.attendanceRecord.createMany({
      data: records.map((r) => ({
        studentId: r.studentId,
        date: targetDate,
        sessionHours: sessionHours || "JP 1-2",
        status: r.status,
        type: "KBM",
        teachingAssignmentId,
        isLateFromGate: Boolean(r.isLateFromGate),
        isSubstitute: Boolean(isSubstitute),
        substituteTeacherName: isSubstitute ? teacher.name : null,
        note: r.note || null,
        semester: settings?.semester || "GANJIL",
        academicYear: settings?.academicYear || "2026/2027",
      })),
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === "SAVE_DAILY_JOURNAL") {
    const targetDate = body.date || today;
    const sessionStatus = body.sessionStatus || "NORMAL";
    const journal = await prisma.kbmJournal4F.upsert({
      where: { teacherId_date: { teacherId: teacher.id, date: targetDate } },
      update: {
        sessionStatus,
        classesSummary: body.classesSummary,
        facts: body.facts,
        feelings: body.feelings,
        findings: body.findings,
        future: body.future,
      },
      create: {
        teacherId: teacher.id,
        date: targetDate,
        sessionStatus,
        classesSummary: body.classesSummary,
        facts: body.facts,
        feelings: body.feelings,
        findings: body.findings,
        future: body.future,
      },
    });
    return NextResponse.json({ ok: true, journal });
  }

  if (body.action === "SAVE_SCHEDULE") {
    const ta = await prisma.teachingAssignment.findUnique({
      where: { id: body.teachingAssignmentId },
      include: { classroom: true, subject: true },
    });
    if (!ta || ta.teacherId !== teacher.id) {
      return NextResponse.json({ error: "Kelas/Mapel tidak ditemukan." }, { status: 404 });
    }
    const dayOfWeek = Number(body.dayOfWeek);
    const period = Number(body.period);
    if (dayOfWeek < 1 || dayOfWeek > 6 || period < 1 || period > 12) {
      return NextResponse.json({ error: "Hari (1-6) atau Jam ke- (1-12) tidak valid." }, { status: 400 });
    }
    const conflict = await prisma.weeklySchedule.findUnique({
      where: { classroomId_dayOfWeek_period: { classroomId: ta.classroomId, dayOfWeek, period } },
      include: { teachingAssignment: { include: { subject: true, teacher: true } } },
    });
    if (conflict) {
      return NextResponse.json(
        {
          error: `Jadwal bentrok! Kelas ${ta.classroom.name} pada jam ke-${period} sudah diisi ${conflict.teachingAssignment.subject.name} (${conflict.teachingAssignment.teacher.name}).`,
        },
        { status: 409 }
      );
    }
    const created = await prisma.weeklySchedule.create({
      data: {
        teachingAssignmentId: ta.id,
        classroomId: ta.classroomId,
        dayOfWeek,
        period,
      },
    });
    return NextResponse.json({ ok: true, schedule: created });
  }

  if (body.action === "DELETE_SCHEDULE") {
    const slot = await prisma.weeklySchedule.findUnique({
      where: { id: body.scheduleId },
      include: { teachingAssignment: true },
    });
    if (!slot || slot.teachingAssignment.teacherId !== teacher.id) {
      return NextResponse.json({ error: "Slot jadwal tidak ditemukan." }, { status: 404 });
    }
    await prisma.weeklySchedule.delete({ where: { id: slot.id } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "COPY_TOPIC_TO_CLASSES") {
    const source = await prisma.assessmentTopic.findUnique({
      where: { id: body.topicId },
      include: { teachingAssignment: true },
    });
    if (!source || source.teachingAssignment.teacherId !== teacher.id) {
      return NextResponse.json({ error: "Topik sumber tidak ditemukan." }, { status: 404 });
    }
    const targetIds: string[] = Array.isArray(body.targetAssignmentIds) ? body.targetAssignmentIds : [];
    const validTargets = await prisma.teachingAssignment.findMany({
      where: { id: { in: targetIds }, teacherId: teacher.id },
    });
    let count = 0;
    for (const ta of validTargets) {
      if (ta.id === source.teachingAssignmentId) continue;
      await prisma.assessmentTopic.create({
        data: {
          teachingAssignmentId: ta.id,
          title: source.title,
          category: source.category,
          approach: source.approach,
          kktpThreshold: source.kktpThreshold,
          thresholdC: source.thresholdC,
          thresholdB: source.thresholdB,
          thresholdA: source.thresholdA,
          maxScore: source.maxScore,
          date: source.date,
          isPublished: false,
        },
      });
      count++;
    }
    await recordAuditLog({
      actorId: session.user.id,
      actorName: teacher.name,
      action: "COPY_TOPIC",
      target: source.title,
      detail: `Disalin ke ${count} kelas paralel.`,
    });
    return NextResponse.json({ ok: true, count });
  }

  if (body.action === "CREATE_TOPIC") {
    const baseAssignment = await prisma.teachingAssignment.findUnique({
      where: { id: body.teachingAssignmentId },
    });
    if (!baseAssignment) {
      return NextResponse.json({ error: "Kelas/Mapel tidak ditemukan" }, { status: 404 });
    }

    const targetAssignments = body.applyToAllClasses
      ? await prisma.teachingAssignment.findMany({
          where: {
            teacherId: teacher.id,
            subjectId: baseAssignment.subjectId,
          },
        })
      : [baseAssignment];

    const createdTopics = [];
    for (const ta of targetAssignments) {
      const t = await prisma.assessmentTopic.create({
        data: {
          teachingAssignmentId: ta.id,
          title: body.title,
          category: body.category || "FORMATIF",
          approach: body.approach || "RUBRIK",
          kktpThreshold: Number(body.kktpThreshold ?? 75),
          thresholdC: Number(body.thresholdC ?? 65),
          thresholdB: Number(body.thresholdB ?? body.kktpThreshold ?? 75),
          thresholdA: Number(body.thresholdA ?? 88),
          maxScore: Number(body.maxScore || 100),
          date: body.date || today,
          isPublished: false,
        },
      });
      createdTopics.push(t);
    }

    return NextResponse.json({
      ok: true,
      topic: createdTopics[0],
      topics: createdTopics,
      appliedCount: createdTopics.length,
    });
  }

  if (body.action === "TOGGLE_PUBLISH_TOPIC") {
    const updated = await prisma.assessmentTopic.update({
      where: { id: body.topicId },
      data: { isPublished: Boolean(body.isPublished) },
    });
    return NextResponse.json({ ok: true, topic: updated });
  }

  if (body.action === "SAVE_SCORES_BULK") {
    const items = body.items as {
      topicId: string;
      studentId: string;
      score: number | null;
      isMakeUp?: boolean;
      rubricNote?: string;
      isRemedial?: boolean;
      specialKkm?: number | null;
      inclusionNote?: string;
    }[];

    const topicCache = new Map<string, any>();

    for (const item of items) {
      if (item.isMakeUp || item.score === null || item.score === undefined) continue;
      const numScore = Number(item.score);
      if (!Number.isFinite(numScore) || numScore < 0 || numScore > 100) {
        return NextResponse.json(
          { error: "Nilai harus berada di antara 0 sampai 100." },
          { status: 400 }
        );
      }
    }

    for (const item of items) {
      let topicCfg = topicCache.get(item.topicId);
      if (!topicCfg) {
        topicCfg = await prisma.assessmentTopic.findUnique({ where: { id: item.topicId } });
        topicCache.set(item.topicId, topicCfg);
      }

      const isSusulan = Boolean(item.isMakeUp) || item.score === null || item.score === undefined;
      const numScore = isSusulan ? null : Number(item.score);
      const evalRes = evaluateKktp(numScore, topicCfg, isSusulan);

      const existing = await prisma.studentScore.findUnique({
        where: { topicId_studentId: { topicId: item.topicId, studentId: item.studentId } },
      });

      let initialScore: number | null = existing?.initialScore ?? null;
      if (
        item.isRemedial &&
        existing &&
        existing.initialScore == null &&
        existing.score != null &&
        numScore !== null &&
        existing.score !== numScore
      ) {
        initialScore = existing.score;
      }

      await prisma.studentScore.upsert({
        where: { topicId_studentId: { topicId: item.topicId, studentId: item.studentId } },
        update: {
          score: numScore,
          initialScore,
          gradeLetter: evalRes.letter,
          isMakeUp: isSusulan,
          predicate: evalRes.levelLabel,
          rubricNote: item.rubricNote || evalRes.followUp,
          isRemedial: Boolean(item.isRemedial),
          specialKkm: item.specialKkm ? Number(item.specialKkm) : null,
          inclusionNote: item.inclusionNote || null,
        },
        create: {
          topicId: item.topicId,
          studentId: item.studentId,
          score: numScore,
          initialScore: null,
          gradeLetter: evalRes.letter,
          isMakeUp: isSusulan,
          predicate: evalRes.levelLabel,
          rubricNote: item.rubricNote || evalRes.followUp,
          isRemedial: Boolean(item.isRemedial),
          specialKkm: item.specialKkm ? Number(item.specialKkm) : null,
          inclusionNote: item.inclusionNote || null,
        },
      });
    }
    return NextResponse.json({ ok: true, count: items.length });
  }

  if (body.action === "UPDATE_WEIGHTS") {
    await prisma.teachingAssignment.update({
      where: { id: body.teachingAssignmentId },
      data: {
        useWeightedScore: Boolean(body.useWeightedScore),
        formativeWeight: Number(body.formativeWeight ?? 50),
        sumativeWeight: Number(body.sumativeWeight ?? 50),
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "SAVE_ATTITUDE_BULK") {
    const items = body.items as { studentId: string; predicate: string; note?: string }[];
    for (const item of items) {
      await prisma.attitudeScore.upsert({
        where: {
          teachingAssignmentId_studentId: {
            teachingAssignmentId: body.teachingAssignmentId,
            studentId: item.studentId,
          },
        },
        update: { predicate: item.predicate, note: item.note || null },
        create: {
          teachingAssignmentId: body.teachingAssignmentId,
          studentId: item.studentId,
          predicate: item.predicate,
          note: item.note || null,
        },
      });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "REPORT_TATIB_REFERRAL") {
    const ref = await prisma.tatibReferral.create({
      data: {
        studentId: body.studentId,
        reportedBy: teacher.name,
        description: body.description,
      },
    });
    return NextResponse.json({ ok: true, referral: ref });
  }

  if (body.action === "EDIT_TOPIC") {
    await prisma.assessmentTopic.update({
      where: { id: body.topicId },
      data: {
        title: body.title,
        category: body.category,
        approach: body.approach || undefined,
        kktpThreshold: body.kktpThreshold !== undefined ? Number(body.kktpThreshold) : undefined,
        thresholdC: body.thresholdC !== undefined ? Number(body.thresholdC) : undefined,
        thresholdB: body.thresholdB !== undefined ? Number(body.thresholdB) : undefined,
        thresholdA: body.thresholdA !== undefined ? Number(body.thresholdA) : undefined,
        date: body.date || undefined,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "DELETE_TOPIC") {
    await prisma.assessmentTopic.delete({ where: { id: body.topicId } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_SCHEDULE_INFO") {
    await prisma.teachingAssignment.update({
      where: { id: body.teachingAssignmentId },
      data: { scheduleInfo: body.scheduleInfo },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
