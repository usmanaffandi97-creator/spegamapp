import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { HABIT_7_ITEMS } from "@/lib/constants";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Guru Wali" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "pdf").toLowerCase();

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
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Laporan 7 Kebiasaan");
    ws.addRow([settings?.schoolName || "SMP TERPADU"]);
    ws.addRow([`LAPORAN BIMBINGAN 7 KEBIASAAN ANAK HEBAT`]);
    ws.addRow([`Guru Wali: ${session.user.teacher.name}`]);
    ws.addRow([]);
    const hdr = ws.addRow([
      "No",
      "NIS",
      "Nama Siswa",
      "Kelas",
      "Jurnal Terisi",
      "Keaktifan",
      "Predikat",
      "Catatan Terakhir",
    ]);
    hdr.font = { bold: true };
    rows.forEach((r) =>
      ws.addRow([r.no, r.nis, r.nama, r.kelas, r.hariTerisi, r.persentase, r.predikat, r.catatan])
    );
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Laporan_7_Kebiasaan_GuruWali.xlsx"`,
      },
    });
  }

  const doc = new jsPDF();
  doc.setFontSize(13);
  doc.text(settings?.schoolName || "SMP TERPADU", 14, 15);
  doc.setFontSize(11);
  doc.text("LAPORAN BIMBINGAN 7 KEBIASAAN ANAK HEBAT", 14, 22);
  doc.setFontSize(9);
  doc.text(`Guru Wali: ${session.user.teacher.name} | TA ${settings?.academicYear}`, 14, 28);
  autoTable(doc, {
    startY: 34,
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
  });
  return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Laporan_7_Kebiasaan_GuruWali.pdf"`,
    },
  });
}
