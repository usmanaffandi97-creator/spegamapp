import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getEkskulPredicateSuggestion } from "@/lib/constants";
import { todayWib } from "@/lib/date";
import { promoteNextWaitingList } from "@/lib/ekskul";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Pelatih Ekskul" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") || todayWib();

  // Cari nomor WA Koordinator Ekskul untuk kontak darurat
  const koordinatorRole = await prisma.userRole.findFirst({
    where: { role: "KOORDINATOR_EKSKUL" },
    include: { user: { include: { teacher: { select: { name: true, phone: true } } } } },
  });

  const extracurriculars = await prisma.extracurricular.findMany({
    where: { coachId: session.user.teacher.id, isActive: true },
    include: {
      members: {
        where: { status: { in: ["AKTIF", "WAITING_LIST", "SELEKSI"] } },
        include: {
          student: {
            select: {
              id: true,
              nis: true,
              name: true,
              qrToken: true,
              classroom: {
                select: {
                  name: true,
                  homeroomTeacher: { select: { name: true, phone: true } },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      sessions: { orderBy: { date: "desc" } },
      attendances: { orderBy: { date: "desc" } },
      infoBoards: { orderBy: { createdAt: "desc" }, take: 5 },
      achievements: {
        orderBy: { date: "desc" },
        include: { students: { include: { student: { select: { name: true } } } } },
      },
    },
  });

  // Cek siswa yang Sakit/Izin di KBM pada tanggal terpilih untuk sinkron otomatis
  const kbmExcused = await prisma.attendanceRecord.findMany({
    where: { date, status: { in: ["SAKIT", "IZIN"] } },
    select: { studentId: true, status: true },
  });
  const kbmExcusedMap: Record<string, string> = {};
  kbmExcused.forEach((k) => {
    kbmExcusedMap[k.studentId] = k.status;
  });

  // Hitung statistik per anggota (persentase sejak joinedAt, Alpa 3x berturut-turut)
  const enriched = extracurriculars.map((ex) => {
    const activeSessions = ex.sessions.filter((s) => !s.isHoliday);
    const enrichedMembers = ex.members.map((m) => {
      const memberSessions = activeSessions.filter((s) => s.date >= m.joinedAt);
      const memberAtts = ex.attendances.filter(
        (a) => a.studentId === m.studentId && a.date >= m.joinedAt
      );
      const hadirCount = memberAtts.filter(
        (a) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA"
      ).length;
      const totalSess = memberSessions.length || memberAtts.length;
      const pct = totalSess > 0 ? Math.round((hadirCount / totalSess) * 100) : 100;

      // Cek Alpa 3x berturut-turut
      const last3 = memberAtts.slice(0, 3);
      const consecutiveAlpa3 = last3.length === 3 && last3.every((a) => a.status === "ALPA");

      return {
        ...m,
        attendancePct: pct,
        suggestedPredicate: getEkskulPredicateSuggestion(pct),
        consecutiveAlpa3,
      };
    });

    return {
      ...ex,
      members: enrichedMembers,
      kbmExcusedMap,
      koordinatorContact: koordinatorRole?.user?.teacher || null,
    };
  });

  return NextResponse.json({ extracurriculars: enriched });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses ditolak" }, { status: 403 });
  }

  const body = await req.json();
  const today = todayWib();

  if (body.extracurricularId) {
    const owned = await prisma.extracurricular.findFirst({
      where: { id: body.extracurricularId, coachId: session.user.teacher.id },
      select: { id: true },
    });
    if (!owned) {
      return NextResponse.json(
        { error: "Anda hanya dapat mengelola ekstrakurikuler yang Anda latih." },
        { status: 403 }
      );
    }
  }

  if (body.action === "SAVE_ATTENDANCE") {
    const { extracurricularId, date, topic, isAdditional, isHoliday, records } = body as {
      extracurricularId: string;
      date: string;
      topic: string;
      isAdditional?: boolean;
      isHoliday?: boolean;
      records: { studentId: string; status: string; note?: string }[];
    };

    const ownedEkskul = await prisma.extracurricular.findUnique({
      where: { id: extracurricularId },
    });
    if (!ownedEkskul || ownedEkskul.coachId !== session.user.teacher.id) {
      return NextResponse.json({ error: "Anda bukan pelatih ekskul ini." }, { status: 403 });
    }

    const settings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });
    try {
      const parsed = JSON.parse(settings?.globalHolidays || "[]");
      if (Array.isArray(parsed)) {
        const hit = parsed.find((h: any) => (typeof h === "string" ? h === date : h?.date === date));
        if (hit) {
          const label = typeof hit === "string" ? "Hari Libur" : hit?.label || "Hari Libur";
          return NextResponse.json(
            { error: `Tanggal ${date} tercatat sebagai ${label}. Presensi latihan ditutup.` },
            { status: 400 }
          );
        }
      }
    } catch {}

    const diffMs =
      new Date(`${today}T00:00:00Z`).getTime() - new Date(`${date}T00:00:00Z`).getTime();
    const diffD = Math.round(diffMs / 86400000);
    if (Number.isNaN(diffD) || diffD < 0 || diffD > 3) {
      return NextResponse.json(
        { error: "Revisi/input absensi oleh Pelatih maksimal H-3. Hubungi Koordinator/Admin." },
        { status: 400 }
      );
    }

    await prisma.extracurricularSession.upsert({
      where: { extracurricularId_date: { extracurricularId, date } },
      update: {
        topic: topic || "Latihan Rutin",
        isAdditional: Boolean(isAdditional),
        isHoliday: Boolean(isHoliday),
        coachPresent: !isHoliday,
      },
      create: {
        extracurricularId,
        date,
        topic: topic || "Latihan Rutin",
        isAdditional: Boolean(isAdditional),
        isHoliday: Boolean(isHoliday),
        coachPresent: !isHoliday,
      },
    });

    if (!isHoliday && Array.isArray(records)) {
      await prisma.extracurricularAttendance.deleteMany({
        where: { extracurricularId, date },
      });
      await prisma.extracurricularAttendance.createMany({
        data: records.map((r) => ({
          extracurricularId,
          studentId: r.studentId,
          date,
          status: r.status,
          note: r.note || null,
        })),
      });
    }

    return NextResponse.json({ ok: true });
  }

  if (body.action === "PROCESS_QUEUE") {
    const existingMember = await prisma.extracurricularMember.findUnique({
      where: { id: body.memberId },
      include: {
        student: true,
        extracurricular: { include: { members: { where: { status: "AKTIF" } } } },
      },
    });
    if (!existingMember || existingMember.extracurricular.coachId !== session.user.teacher.id) {
      return NextResponse.json({ error: "Anda bukan pelatih ekskul ini." }, { status: 403 });
    }

    if (body.approve) {
      if (existingMember.extracurricular.members.length >= existingMember.extracurricular.maxQuota) {
        return NextResponse.json(
          { error: `Kuota ${existingMember.extracurricular.name} (${existingMember.extracurricular.maxQuota}) sudah penuh.` },
          { status: 400 }
        );
      }
      if (!existingMember.extracurricular.isMandatory) {
        const settings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });
        const maxChoice = settings?.maxEkskulChoice ?? 2;
        const activeElectives = await prisma.extracurricularMember.count({
          where: {
            studentId: existingMember.studentId,
            status: "AKTIF",
            extracurricular: { isMandatory: false },
          },
        });
        if (activeElectives >= maxChoice) {
          return NextResponse.json(
            { error: `${existingMember.student.name} sudah mencapai batas ${maxChoice} ekskul pilihan aktif.` },
            { status: 400 }
          );
        }
      }
    }

    const member = await prisma.extracurricularMember.update({
      where: { id: body.memberId },
      data: {
        status: body.approve ? "AKTIF" : "DITOLAK",
        rejectionReason: body.approve ? null : body.reason || "Tidak memenuhi kuota/seleksi.",
        joinedAt: body.approve ? today : undefined,
      },
      include: { student: true, extracurricular: true },
    });

    await prisma.notificationItem.create({
      data: {
        userId: member.student.userId,
        title: body.approve
          ? `Diterima di Ekskul ${member.extracurricular.name}`
          : `Status Pendaftaran ${member.extracurricular.name}`,
        message: body.approve
          ? `Selamat! Anda resmi diterima sebagai anggota ${member.extracurricular.name}.`
          : `Pendaftaran belum dapat diterima: ${member.rejectionReason}`,
      },
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === "REMOVE_MEMBER") {
    const target = await prisma.extracurricularMember.findUnique({
      where: { id: body.memberId },
      include: { extracurricular: true },
    });
    if (!target || target.extracurricular.coachId !== session.user.teacher.id) {
      return NextResponse.json({ error: "Anda bukan pelatih ekskul ini." }, { status: 403 });
    }
    await prisma.extracurricularMember.update({
      where: { id: body.memberId },
      data: { status: "KELUAR", removedReason: body.reason || "Tidak aktif latihan" },
    });
    await promoteNextWaitingList(target.extracurricularId, today);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "POST_INFO") {
    const owned = await prisma.extracurricular.findUnique({ where: { id: body.extracurricularId } });
    if (!owned || owned.coachId !== session.user.teacher.id) {
      return NextResponse.json({ error: "Anda bukan pelatih ekskul ini." }, { status: 403 });
    }
    const info = await prisma.extracurricularInfoBoard.create({
      data: {
        extracurricularId: body.extracurricularId,
        title: body.title,
        content: body.content,
      },
    });

    const members = await prisma.extracurricularMember.findMany({
      where: { extracurricularId: body.extracurricularId, status: "AKTIF" },
      include: { student: true, extracurricular: true },
    });

    if (members.length > 0) {
      await prisma.notificationItem.createMany({
        data: members.map((m) => ({
          userId: m.student.userId,
          title: `Info Ekskul ${m.extracurricular.name}: ${body.title}`,
          message: body.content,
        })),
      });
    }

    return NextResponse.json({ ok: true, info });
  }

  if (body.action === "ADD_ACHIEVEMENT") {
    const studentIds: string[] = Array.isArray(body.studentIds) ? body.studentIds : [];
    const ach = await prisma.extracurricularAchievement.create({
      data: {
        extracurricularId: body.extracurricularId,
        title: body.title,
        level: body.level,
        rank: body.rank,
        date: body.date || today,
        approvalStatus: "PENDING", // Menunggu persetujuan Koordinator Ekskul
        students: { create: studentIds.map((sid) => ({ studentId: sid })) },
      },
    });
    return NextResponse.json({ ok: true, achievement: ach });
  }

  if (body.action === "REQUEST_DISPENSASI") {
    const disp = await prisma.dispensasiLomba.create({
      data: {
        extracurricularId: body.extracurricularId,
        eventName: body.eventName,
        startDate: body.startDate,
        endDate: body.endDate,
        studentIds: JSON.stringify(body.studentIds || []),
        status: "PENDING",
      },
    });
    return NextResponse.json({ ok: true, dispensasi: disp });
  }

  if (body.action === "SAVE_PREDICATES_BULK") {
    const items = body.items as { memberId: string; finalPredicate: string }[];
    for (const item of items) {
      await prisma.extracurricularMember.update({
        where: { id: item.memberId },
        data: { finalPredicate: item.finalPredicate },
      });
    }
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
        update: { status: "AKTIF", joinedAt: today },
        create: { extracurricularId: exId, studentId: st.id, status: "AKTIF", joinedAt: today },
      });
      count++;
    }
    return NextResponse.json({ ok: true, count });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
