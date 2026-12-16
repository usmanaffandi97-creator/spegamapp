import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "xlsx").toLowerCase();

  const [settings, ekskuls] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.extracurricular.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      include: {
        coach: true,
        members: { where: { status: "AKTIF" } },
        sessions: { where: { isHoliday: false } },
      },
    }),
  ]);

  const rows = ekskuls.map((ex, i) => {
    const activeCount = ex.members.length;
    const filledCount = ex.members.filter((m) => Boolean(m.finalPredicate)).length;
    return {
      No: i + 1,
      Ekstrakurikuler: ex.name,
      Pembina: ex.coach?.name || "-",
      Jadwal: `${ex.scheduleDay}, ${ex.scheduleTime}`,
      Lokasi: ex.location,
      Peserta: activeCount,
      Kuota: ex.maxQuota,
      Sesi: ex.sessions.length,
      PredikatRapor: `${filledCount}/${activeCount}`,
    };
  });

  if (format === "pdf") {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(13);
    doc.text(settings?.schoolName || "SMP Negeri", 14, 15);
    doc.setFontSize(10);
    doc.text(
      `REKAP EKSTRAKURIKULER SEKOLAH — TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
      14,
      22
    );

    autoTable(doc, {
      startY: 28,
      head: [
        [
          "No",
          "Ekstrakurikuler",
          "Pembina / Pelatih",
          "Jadwal",
          "Lokasi",
          "Peserta",
          "Kuota",
          "Sesi",
          "Predikat",
        ],
      ],
      body: rows.map((r) => [
        r.No,
        r.Ekstrakurikuler,
        r.Pembina,
        r.Jadwal,
        r.Lokasi,
        r.Peserta,
        r.Kuota,
        r.Sesi,
        r.PredikatRapor,
      ]),
      styles: { fontSize: 8.5 },
    });

    const buf = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="Rekap_Ekskul_Sekolah.pdf"',
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rekap Ekskul");
  ws.addRow([
    "No",
    "Ekstrakurikuler",
    "Pembina / Pelatih",
    "Jadwal",
    "Lokasi",
    "Peserta",
    "Kuota",
    "Sesi",
    "Predikat Rapor",
  ]);
  rows.forEach((r) => {
    ws.addRow([
      r.No,
      r.Ekstrakurikuler,
      r.Pembina,
      r.Jadwal,
      r.Lokasi,
      r.Peserta,
      r.Kuota,
      r.Sesi,
      r.PredikatRapor,
    ]);
  });

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Rekap_Ekskul_Sekolah.xlsx"',
    },
  });
}
