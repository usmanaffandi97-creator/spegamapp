import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  buildKedinasanExcel,
  drawKedinasanPdfHeader,
  drawKedinasanPdfSignature,
  pdfDisposition,
} from "@/lib/kedinasanExport";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const assignmentId = searchParams.get("assignmentId");
  const exportType = searchParams.get("type") || "presensi"; // presensi | jurnal
  const monthFilter = searchParams.get("month") || ""; // YYYY-MM opsional
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const isPreview = searchParams.get("preview") === "1";
  const paper = searchParams.get("paper") === "a4" ? "a4" : ([215, 330] as [number, number]);
  const ttdMode = searchParams.get("ttd") === "basah" ? "basah" : "digital";

  if (exportType === "jurnal") {
    if (!session.user.teacher) {
      return NextResponse.json({ error: "Akses khusus guru" }, { status: 403 });
    }
    const [journals, settings] = await Promise.all([
      prisma.kbmJournal4F.findMany({
        where: {
          teacherId: session.user.teacher.id,
          ...(monthFilter ? { date: { startsWith: monthFilter } } : {}),
        },
        orderBy: { date: "asc" },
      }),
      prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    ]);

    const jRows = journals.map((j, idx) => ({
      no: idx + 1,
      date: j.date,
      status: j.sessionStatus || "NORMAL",
      classes: j.classesSummary,
      facts: j.facts,
      future: j.future,
      note: j.kepsekNote || "-",
    }));
    const jBase = `Jurnal_Mengajar_${monthFilter || "Semua"}_${session.user.teacher.nip}`;

    if (format === "pdf") {
      const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: paper });
      const startY = drawKedinasanPdfHeader(doc, {
        settings,
        title: "REKAP JURNAL MENGAJAR HARIAN (4F)",
        subtitle: `Periode: ${monthFilter || "Semester Berjalan"} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
        metaLine: `Guru Mata Pelajaran: ${session.user.teacher.name} (NIP. ${session.user.teacher.nip || "-"})`,
      });
      autoTable(doc, {
        startY,
        theme: "grid",
        headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
        head: [["No", "Tanggal", "Status", "Kelas", "Ringkasan Materi (Facts)", "Tindak Lanjut (Future)"]],
        body: jRows.map((r) => [r.no, r.date, r.status, r.classes, r.facts, r.future]),
        styles: { fontSize: 8 },
      });
      drawKedinasanPdfSignature(doc, {
        settings,
        signerRole: "Guru Mata Pelajaran",
        signerName: session.user.teacher.name,
        signerNip: session.user.teacher.nip,
        ttdMode,
      });
      const buf = Buffer.from(doc.output("arraybuffer"));
      return new NextResponse(buf, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": pdfDisposition(`${jBase}.pdf`, isPreview),
        },
      });
    }

    const buf = await buildKedinasanExcel({
      settings,
      sheetName: "Jurnal Mengajar",
      title: "REKAP JURNAL MENGAJAR HARIAN (4F)",
      subtitle: `Guru: ${session.user.teacher.name} • Periode: ${monthFilter || "Semua"}`,
      headers: ["No", "Tanggal", "Status", "Kelas", "Facts", "Tindak Lanjut", "Catatan Kepsek"],
      rows: jRows.map((r) => [r.no, r.date, r.status, r.classes, r.facts, r.future, r.note]),
      signerRole: "Guru Mata Pelajaran",
      signerName: session.user.teacher.name,
      signerNip: session.user.teacher.nip,
    });
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${jBase}.xlsx"`,
      },
    });
  }

  if (!assignmentId) {
    return NextResponse.json({ error: "assignmentId wajib diisi" }, { status: 400 });
  }

  const [assignment, settings] = await Promise.all([
    prisma.teachingAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        subject: true,
        teacher: true,
        classroom: {
          include: {
            students: { where: { status: "AKTIF" }, orderBy: { name: "asc" } },
          },
        },
        attendances: { where: { type: "KBM" }, orderBy: { date: "asc" } },
      },
    }),
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!assignment) {
    return NextResponse.json({ error: "Data tidak ditemukan" }, { status: 404 });
  }

  const rows = assignment.classroom.students.map((st, idx) => {
    const stAtt = assignment.attendances.filter((a) => a.studentId === st.id);
    const hadir = stAtt.filter((a) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA").length;
    const sakit = stAtt.filter((a) => a.status === "SAKIT").length;
    const izin = stAtt.filter((a) => a.status === "IZIN").length;
    const alpa = stAtt.filter((a) => a.status === "ALPA").length;
    const total = stAtt.length;
    const pct = total > 0 ? Math.round((hadir / total) * 100) : 100;
    return { no: idx + 1, nis: st.nis, nama: st.name, hadir, sakit, izin, alpa, total, pct: `${pct}%` };
  });

  const fileBase = `Rekap_Presensi_${assignment.subject.code}_${assignment.classroom.name}`;

  if (format === "pdf") {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: paper });
    const startY = drawKedinasanPdfHeader(doc, {
      settings,
      title: `REKAP PRESENSI KBM — ${assignment.subject.name}`,
      subtitle: `Kelas ${assignment.classroom.name} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
      metaLine: `Guru Pengampu: ${assignment.teacher.name} (NIP. ${assignment.teacher.nip || "-"})`,
    });
    autoTable(doc, {
      startY,
      theme: "grid",
      headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
      head: [["No", "NIS", "Nama Siswa", "Hadir", "Sakit", "Izin", "Alpa", "Total", "% Hadir"]],
      body: rows.map((r) => [r.no, r.nis, r.nama, r.hadir, r.sakit, r.izin, r.alpa, r.total, r.pct]),
      styles: { fontSize: 8.5 },
    });
    drawKedinasanPdfSignature(doc, {
      settings,
      signerRole: "Guru Mata Pelajaran",
      signerName: assignment.teacher.name,
      signerNip: assignment.teacher.nip,
      ttdMode,
    });
    return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": pdfDisposition(`${fileBase}.pdf`, isPreview),
      },
    });
  }

  const buf = await buildKedinasanExcel({
    settings,
    sheetName: "Rekap Presensi KBM",
    title: `REKAP PRESENSI KBM - ${assignment.subject.name} (${assignment.classroom.name})`,
    subtitle: `Guru: ${assignment.teacher.name} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
    headers: ["No", "NIS", "Nama Siswa", "Hadir", "Sakit", "Izin", "Alpa", "Total", "% Hadir"],
    rows: rows.map((r) => [r.no, r.nis, r.nama, r.hadir, r.sakit, r.izin, r.alpa, r.total, r.pct]),
    signerRole: "Guru Mata Pelajaran",
    signerName: assignment.teacher.name,
    signerNip: assignment.teacher.nip,
  });

  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
    },
  });
}
