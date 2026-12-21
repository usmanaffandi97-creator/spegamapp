import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { todayWib } from "@/lib/date";

export async function GET() {
  const session = await getSession();
  if (
    !session ||
    (!session.roles.includes("ADMIN") && !session.roles.includes("KEPALA_SEKOLAH"))
  ) {
    return NextResponse.json(
      { error: "Akses khusus Admin / Kepala Sekolah" },
      { status: 403 }
    );
  }

  const [settings, attendances, journals, violations, habitLogs, achievements] =
    await Promise.all([
      prisma.schoolSettings.findUnique({ where: { id: "default" } }),
      prisma.attendanceRecord.findMany({
        orderBy: { date: "desc" },
        take: 1500,
        include: {
          student: { select: { nis: true, name: true, classroom: { select: { name: true } } } },
          teachingAssignment: { select: { subject: { select: { name: true } } } },
        },
      }),
      prisma.kbmJournal4F.findMany({
        orderBy: { date: "desc" },
        take: 500,
        include: { teacher: { select: { name: true, nip: true } } },
      }),
      prisma.violationRecord.findMany({
        where: { isCancelled: false },
        orderBy: { date: "desc" },
        take: 1000,
        include: {
          student: { select: { nis: true, name: true, classroom: { select: { name: true } } } },
        },
      }),
      prisma.habit7Log.findMany({
        orderBy: { date: "desc" },
        take: 1500,
        include: {
          student: { select: { nis: true, name: true, classroom: { select: { name: true } } } },
        },
      }),
      prisma.studentAchievement.findMany({
        orderBy: { date: "desc" },
        take: 500,
        include: {
          student: { select: { nis: true, name: true, classroom: { select: { name: true } } } },
        },
      }),
    ]);

  const wb = new ExcelJS.Workbook();

  const wsAtt = wb.addWorksheet("Presensi");
  wsAtt.addRow(["Tanggal", "NIS", "Nama Siswa", "Kelas", "Mapel", "Jam", "Status", "Catatan"]);
  attendances.forEach((a) =>
    wsAtt.addRow([
      a.date,
      a.student.nis,
      a.student.name,
      a.student.classroom?.name || "-",
      a.teachingAssignment?.subject?.name || "Harian",
      a.sessionHours,
      a.status,
      a.note || "-",
    ])
  );

  const wsJurnal = wb.addWorksheet("Jurnal_4F");
  wsJurnal.addRow(["Tanggal", "Guru", "NIP", "Status Sesi", "Kelas", "Facts", "Future"]);
  journals.forEach((j) =>
    wsJurnal.addRow([
      j.date,
      j.teacher.name,
      j.teacher.nip,
      j.sessionStatus,
      j.classesSummary,
      j.facts,
      j.future,
    ])
  );

  const wsTatib = wb.addWorksheet("Tatib");
  wsTatib.addRow(["Tanggal", "NIS", "Nama", "Kelas", "Jenis", "Judul", "Poin", "Pelapor"]);
  violations.forEach((v) =>
    wsTatib.addRow([
      v.date,
      v.student.nis,
      v.student.name,
      v.student.classroom?.name || "-",
      v.type,
      v.title,
      v.pointsDelta,
      v.reportedBy,
    ])
  );

  const wsHabit = wb.addWorksheet("Jurnal_7KAIH");
  wsHabit.addRow(["Tanggal", "NIS", "Nama", "Kelas", "Verifikasi Ortu", "ACC Guru Wali", "Catatan"]);
  habitLogs.forEach((h) =>
    wsHabit.addRow([
      h.date,
      h.student.nis,
      h.student.name,
      h.student.classroom?.name || "-",
      h.parentVerified ? "Ya" : "Belum",
      h.teacherFeedback ? "Ya" : "Belum",
      h.notes || "-",
    ])
  );

  const wsAch = wb.addWorksheet("Prestasi");
  wsAch.addRow(["Tanggal", "NIS", "Nama", "Kelas", "Prestasi", "Tingkat", "Peringkat", "Catatan"]);
  achievements.forEach((ac) =>
    wsAch.addRow([
      ac.date,
      ac.student.nis,
      ac.student.name,
      ac.student.classroom?.name || "-",
      ac.title,
      ac.level,
      ac.rank,
      ac.notes || "-",
    ])
  );

  const buf = await wb.xlsx.writeBuffer();
  const label = `${settings?.academicYear?.replace(/\//g, "-") || "TA"}_${settings?.semester || "SMT"}_${todayWib()}`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Arsip_Semester_${label}.xlsx"`,
    },
  });
}
