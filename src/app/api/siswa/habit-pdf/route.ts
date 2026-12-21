import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { HABIT_7_ITEMS } from "@/lib/constants";
import { daysAgoWib, todayWib } from "@/lib/date";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { drawKedinasanPdfHeader, pdfDisposition } from "@/lib/kedinasanExport";

function getDateRange(fromStr: string, toStr: string): string[] {
  const start = new Date(`${fromStr}T00:00:00Z`);
  const end = new Date(`${toStr}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return [];
  }
  const dates: string[] = [];
  const cur = new Date(start);
  while (cur <= end && dates.length < 14) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

const DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.user.student) {
    return NextResponse.json({ error: "Akses khusus Siswa" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const to = searchParams.get("to") || todayWib();
  const from = searchParams.get("from") || daysAgoWib(6);
  const paper = searchParams.get("paper") === "a4" ? "a4" : ([215, 330] as [number, number]);
  const isPreview = searchParams.get("preview") === "1";

  const dates = getDateRange(from, to);
  if (dates.length === 0) {
    return NextResponse.json({ error: "Rentang tanggal tidak valid." }, { status: 400 });
  }

  const [student, settings] = await Promise.all([
    prisma.student.findUnique({
      where: { id: session.user.student.id },
      include: {
        classroom: true,
        guruWali: true,
        habit7Logs: {
          where: { date: { gte: dates[0], lte: dates[dates.length - 1] } },
          orderBy: { date: "asc" },
        },
        habitWeeklyNotes: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!student) {
    return NextResponse.json({ error: "Data siswa tidak ditemukan" }, { status: 404 });
  }

  const logByDate = new Map(student.habit7Logs.map((l) => [l.date, l]));

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: paper });
  const startY = drawKedinasanPdfHeader(doc, {
    settings,
    title: "LAPORAN MINGGUAN JURNAL 7 KEBIASAAN ANAK INDONESIA HEBAT",
    subtitle: `Periode: ${dates[0]} s.d. ${dates[dates.length - 1]} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
    metaLine: `Nama: ${student.name} (NIS: ${student.nis}) • Kelas: ${student.classroom?.name || "-"} • Guru Wali: ${student.guruWali?.name || "-"}`,
  });

  const rows = dates.map((d, idx) => {
    const dt = new Date(`${d}T00:00:00Z`);
    const dayName = DAY_NAMES[dt.getUTCDay()] || "";
    const log = logByDate.get(d);
    if (!log) {
      return [
        idx + 1,
        `${dayName}\n${d}`,
        "Belum diisi",
        "-",
        "Belum diisi",
        "\n\n",
      ];
    }
    const checkedItems = HABIT_7_ITEMS.filter((item) => Boolean((log as any)[item.key])).map(
      (item) => `✓ ${item.label.replace(/^\d+\.\s*/, "")}`
    );
    const habitSummary =
      checkedItems.length > 0
        ? `${checkedItems.length}/7 Kebiasaan:\n${checkedItems.join(", ")}`
        : "0/7 Kebiasaan";
    return [
      idx + 1,
      `${dayName}\n${d}`,
      habitSummary,
      log.notes || "-",
      log.teacherFeedback ? "Sudah Di-ACC ✓" : "Menunggu ACC",
      "\n\n",
    ];
  });

  autoTable(doc, {
    startY,
    theme: "grid",
    headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold", halign: "center" },
    head: [
      [
        "No",
        "Hari / Tanggal",
        "Kebiasaan Terlaksana (7 KAIH)",
        "Catatan Kegiatan",
        "ACC Guru Wali",
        "Paraf / TTD Orang Tua",
      ],
    ],
    body: rows,
    styles: { fontSize: 8, valign: "middle", cellPadding: 2.5 },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 24 },
      2: { cellWidth: 64 },
      3: { cellWidth: 34 },
      4: { cellWidth: 24, halign: "center" },
      5: { cellWidth: 32, halign: "center", minCellHeight: 14 },
    },
  });

  let y = ((doc as any).lastAutoTable?.finalY || 140) + 6;
  const pageH = doc.internal.pageSize.getHeight();
  const pageW = doc.internal.pageSize.getWidth();

  const latestNote = student.habitWeeklyNotes?.[0]?.note;
  if (latestNote) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Catatan Bimbingan Guru Wali:", 14, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    const noteLines = doc.splitTextToSize(latestNote, pageW - 28);
    doc.text(noteLines, 14, y);
    y += noteLines.length * 4 + 4;
  }

  if (y + 34 > pageH - 10) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Mengetahui,", 22, y);
  doc.text("Orang Tua / Wali Siswa,", 22, y + 5);
  doc.text(`Semarang, ${todayWib()}`, pageW - 76, y);
  doc.text("Guru Wali,", pageW - 76, y + 5);

  doc.setFont("helvetica", "bold");
  doc.text(student.parentName || "__________________________", 22, y + 25);
  doc.text(student.guruWali?.name || "__________________________", pageW - 76, y + 25);
  if (student.guruWali?.nip) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(`NIP. ${student.guruWali.nip}`, pageW - 76, y + 29.5);
  }

  const buf = Buffer.from(doc.output("arraybuffer"));
  const filename = `Jurnal_7KAIH_${student.nis}_${dates[0]}_sd_${dates[dates.length - 1]}.pdf`;
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": pdfDisposition(filename, isPreview),
    },
  });
}
