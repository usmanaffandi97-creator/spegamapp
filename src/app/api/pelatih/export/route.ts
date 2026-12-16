import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Belum login" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const extracurricularId = searchParams.get("extracurricularId");
  const format = (searchParams.get("format") || "pdf").toLowerCase();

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
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Presensi Ekskul");
    ws.addRow([settings?.schoolName || "SMP TERPADU"]);
    ws.addRow([`DAFTAR HADIR & PREDIKAT EKSKUL ${ex.name.toUpperCase()}`]);
    ws.addRow([`Pelatih: ${ex.coach?.name || "-"} | Jadwal: ${ex.scheduleDay} ${ex.scheduleTime}`]);
    ws.addRow([]);
    const hdr = ws.addRow(["No", "NIS", "Nama Siswa", "Kelas", ...dates, "Predikat Rapor"]);
    hdr.font = { bold: true };
    rows.forEach((r) => ws.addRow([r.no, r.nis, r.nama, r.kelas, ...r.statuses, r.predikat]));

    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
      },
    });
  }

  // PDF Matriks dengan TTD masing-masing siswa, TTD Pelatih, & Mengetahui Koordinator Ekskul
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(13);
  doc.text(settings?.schoolName || "SMP TERPADU", 14, 14);
  doc.setFontSize(11);
  doc.text(`DAFTAR HADIR EKSTRAKURIKULER: ${ex.name.toUpperCase()}`, 14, 21);
  doc.setFontSize(9);
  doc.text(
    `Pelatih: ${ex.coach?.name || "-"} | Jadwal: ${ex.scheduleDay}, ${ex.scheduleTime} | TA: ${settings?.academicYear}`,
    14,
    27
  );

  autoTable(doc, {
    startY: 32,
    head: [["No", "Nama Siswa", "Kelas", ...dates.map((d) => d.slice(5)), "Predikat", "TTD Siswa"]],
    body: rows.map((r) => [
      r.no,
      r.nama,
      r.kelas,
      ...r.statuses,
      r.predikat,
      `${r.no}. ............`,
    ]),
  });

  const finalY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 14 : 150;
  doc.setFontSize(10);
  doc.text("Mengetahui,", 25, finalY);
  doc.text("Koordinator Ekskul", 25, finalY + 6);
  doc.text("______________________", 25, finalY + 26);

  doc.text("Pelatih Ekstrakurikuler,", 210, finalY + 6);
  doc.text(ex.coach?.name || "______________________", 210, finalY + 26);

  return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileBase}.pdf"`,
    },
  });
}
