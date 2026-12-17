import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { HABIT_7_ITEMS } from "@/lib/constants";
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
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Guru Wali" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "pdf").toLowerCase();
  const isPreview = searchParams.get("preview") === "1";

  const [mentees, settings] = await Promise.all([
    prisma.student.findMany({
      where: { guruWaliId: session.user.teacher.id, status: "AKTIF" },
      orderBy: { name: "asc" },
      include: {
        classroom: true,
        habit7Logs: { orderBy: { date: "desc" } },
        habitWeeklyNotes: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
  ]);

  const rows = mentees.map((st, idx) => {
    const totalLogs = st.habit7Logs.length;
    const totalChecks = st.habit7Logs.reduce(
      (acc, log) => acc + HABIT_7_ITEMS.filter((i) => (log as any)[i.key]).length,
      0
    );
    const pct = totalLogs > 0 ? Math.round((totalChecks / (totalLogs * 7)) * 100) : 0;
    const predicate = pct >= 80 ? "Sangat Baik" : pct >= 55 ? "Baik" : "Perlu Pembiasaan";
    return {
      no: idx + 1,
      nis: st.nis,
      nama: st.name,
      kelas: st.classroom?.name || "-",
      hariTerisi: totalLogs,
      persentase: `${pct}%`,
      predikat: predicate,
      catatan: st.habitWeeklyNotes[0]?.note || "-",
    };
  });

  if (format === "xlsx") {
    const buf = await buildKedinasanExcel({
      settings,
      sheetName: "Laporan 7 Kebiasaan",
      title: "LAPORAN BIMBINGAN 7 KEBIASAAN ANAK HEBAT",
      subtitle: `Guru Wali: ${session.user.teacher.name} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
      headers: [
        "No",
        "NIS",
        "Nama Siswa",
        "Kelas",
        "Jurnal Terisi",
        "Keaktifan",
        "Predikat",
        "Catatan Terakhir",
      ],
      rows: rows.map((r) => [
        r.no,
        r.nis,
        r.nama,
        r.kelas,
        r.hariTerisi,
        r.persentase,
        r.predikat,
        r.catatan,
      ]),
      signerRole: "Guru Wali",
      signerName: session.user.teacher.name,
      signerNip: session.user.teacher.nip,
    });
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Laporan_7_Kebiasaan_GuruWali.xlsx"`,
      },
    });
  }

  const doc = new jsPDF();
  const startY = drawKedinasanPdfHeader(doc, {
    settings,
    title: "LAPORAN BIMBINGAN 7 KEBIASAAN ANAK HEBAT",
    subtitle: `Tahun Ajaran ${settings?.academicYear || "-"} • Semester ${settings?.semester || "-"}`,
    metaLine: `Guru Wali: ${session.user.teacher.name} (NIP. ${session.user.teacher.nip || "-"})`,
  });
  autoTable(doc, {
    startY,
    theme: "grid",
    headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
    head: [["No", "Nama Siswa", "Kelas", "Terisi", "Keaktifan", "Predikat", "Catatan"]],
    body: rows.map((r) => [
      r.no,
      r.nama,
      r.kelas,
      `${r.hariTerisi} hari`,
      r.persentase,
      r.predikat,
      r.catatan,
    ]),
    styles: { fontSize: 8.5 },
  });
  drawKedinasanPdfSignature(doc, {
    settings,
    signerRole: "Guru Wali",
    signerName: session.user.teacher.name,
    signerNip: session.user.teacher.nip,
  });
  return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": pdfDisposition("Laporan_7_Kebiasaan_GuruWali.pdf", isPreview),
    },
  });
}
