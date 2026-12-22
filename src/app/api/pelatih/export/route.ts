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
  const extracurricularId = searchParams.get("extracurricularId");
  const format = (searchParams.get("format") || "pdf").toLowerCase();
  const isPreview = searchParams.get("preview") === "1";
  const paper = searchParams.get("paper") === "a4" ? "a4" : ([215, 330] as [number, number]);
  const ttdMode = searchParams.get("ttd") === "basah" ? "basah" : "digital";

  if (!extracurricularId) {
    return NextResponse.json({ error: "extracurricularId wajib diisi" }, { status: 400 });
  }

  const [ex, settings] = await Promise.all([
    prisma.extracurricular.findUnique({
      where: { id: extracurricularId },
      include: {
        coach: true,
        members: {
          where: { status: "AKTIF" },
          include: { student: { include: { classroom: true } } },
          orderBy: { student: { name: "asc" } },
        },
        sessions: { where: { isHoliday: false }, orderBy: { date: "asc" } },
        attendances: true,
      },
    }),
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!ex) return NextResponse.json({ error: "Ekskul tidak ditemukan" }, { status: 404 });

  const dates = ex.sessions.map((s) => s.date);
  const rows = ex.members.map((m, idx) => {
    const statuses = dates.map((d) => {
      const a = ex.attendances.find((x) => x.studentId === m.studentId && x.date === d);
      if (!a) return "-";
      if (a.status === "HADIR") return "H";
      if (a.status === "SAKIT") return "S";
      if (a.status === "IZIN") return "I";
      if (a.status === "DISPENSASI_LOMBA") return "D";
      return "A";
    });
    return {
      no: idx + 1,
      nis: m.student.nis,
      nama: m.student.name,
      kelas: m.student.classroom?.name || "-",
      statuses,
      predikat: m.finalPredicate || "-",
    };
  });

  const fileBase = `Presensi_Ekskul_${ex.name.replace(/\s+/g, "_")}`;

  if (format === "xlsx") {
    const buf = await buildKedinasanExcel({
      settings,
      sheetName: "Presensi Ekskul",
      title: `DAFTAR HADIR & PREDIKAT EKSKUL ${ex.name.toUpperCase()}`,
      subtitle: `Pelatih: ${ex.coach?.name || "-"} • Jadwal: ${ex.scheduleDay} ${ex.scheduleTime}`,
      headers: ["No", "NIS", "Nama Siswa", "Kelas", ...dates, "Predikat Rapor"],
      rows: rows.map((r) => [r.no, r.nis, r.nama, r.kelas, ...r.statuses, r.predikat]),
      signerRole: "Pelatih Ekstrakurikuler",
      signerName: ex.coach?.name || "-",
      signerNip: ex.coach?.nip,
    });
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
      },
    });
  }

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: paper });
  const startY = drawKedinasanPdfHeader(doc, {
    settings,
    title: `DAFTAR HADIR & JURNAL LATIHAN EKSKUL ${ex.name.toUpperCase()}`,
    subtitle: `Tahun Ajaran ${settings?.academicYear || "-"} • Semester ${settings?.semester || "-"}`,
    metaLine: `Pelatih: ${ex.coach?.name || "-"} • Jadwal: ${ex.scheduleDay}, ${ex.scheduleTime}`,
  });

  autoTable(doc, {
    startY,
    theme: "grid",
    headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
    head: [["No", "Nama Siswa", "Kelas", ...dates.map((d) => d.slice(5)), "Predikat", "Paraf / TTD Siswa"]],
    body: rows.map((r) => [
      r.no,
      r.nama,
      r.kelas,
      ...r.statuses,
      r.predikat,
      `${r.no}. ........................`,
    ]),
    styles: { fontSize: 8.5, minCellHeight: 10, valign: "middle" },
  });

  if (ex.sessions.length > 0) {
    const nextY = ((doc as any).lastAutoTable?.finalY || 120) + 6;
    autoTable(doc, {
      startY: nextY,
      theme: "grid",
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: "bold" },
      head: [["No", "Tanggal Latihan", "Materi / Jurnal Latihan", "Jenis Sesi", "Status Pelatih"]],
      body: ex.sessions.map((s, idx) => [
        idx + 1,
        s.date,
        s.topic || "-",
        s.isAdditional ? "Tambahan" : "Rutin",
        s.coachPresent ? "Hadir" : "Berhalangan",
      ]),
      styles: { fontSize: 8 },
    });
  }

  drawKedinasanPdfSignature(doc, {
    settings,
    signerRole: "Pelatih Ekstrakurikuler",
    signerName: ex.coach?.name || "-",
    signerNip: ex.coach?.nip,
    ttdMode,
  });

  return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": pdfDisposition(`${fileBase}.pdf`, isPreview),
    },
  });
}
