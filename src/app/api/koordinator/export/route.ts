import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  buildKedinasanExcel,
  drawKedinasanPdfHeader,
  drawKedinasanPdfSignature,
  pdfDisposition,
} from "@/lib/kedinasanExport";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const isPreview = searchParams.get("preview") === "1";
  const paper = searchParams.get("paper") === "a4" ? "a4" : ([215, 330] as [number, number]);
  const ttdMode = searchParams.get("ttd") === "basah" ? "basah" : "digital";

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
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: paper });
    const startY = drawKedinasanPdfHeader(doc, {
      settings,
      title: "REKAPITULASI EKSTRAKURIKULER SEKOLAH",
      subtitle: `Tahun Ajaran ${settings?.academicYear || "-"} • Semester ${settings?.semester || "-"}`,
      metaLine: `Koordinator Ekstrakurikuler: ${session.user.fullName}`,
    });

    autoTable(doc, {
      startY,
      theme: "grid",
      headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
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

    drawKedinasanPdfSignature(doc, {
      settings,
      signerRole: "Koordinator Ekstrakurikuler",
      signerName: session.user.fullName,
      signerNip: session.user.teacher?.nip,
      ttdMode,
    });

    const buf = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": pdfDisposition("Rekap_Ekskul_Sekolah.pdf", isPreview),
      },
    });
  }

  const buf = await buildKedinasanExcel({
    settings,
    sheetName: "Rekap Ekskul",
    title: "REKAPITULASI EKSTRAKURIKULER SEKOLAH",
    subtitle: `TA ${settings?.academicYear || "-"} (${settings?.semester || "-"}) • Koordinator: ${session.user.fullName}`,
    headers: [
      "No",
      "Ekstrakurikuler",
      "Pembina / Pelatih",
      "Jadwal",
      "Lokasi",
      "Peserta",
      "Kuota",
      "Sesi",
      "Predikat Rapor",
    ],
    rows: rows.map((r) => [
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
    signerRole: "Koordinator Ekstrakurikuler",
    signerName: session.user.fullName,
    signerNip: session.user.teacher?.nip,
  });

  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Rekap_Ekskul_Sekolah.xlsx"',
    },
  });
}
