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
  const assignmentId = searchParams.get("assignmentId");
  const format = (searchParams.get("format") || "pdf").toLowerCase();
  const variant = (searchParams.get("variant") || "kosong").toLowerCase(); // kosong | lanjutan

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
        assessmentTopics: {
          orderBy: { date: "asc" },
          include: { scores: true },
        },
      },
    }),
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!assignment) {
    return NextResponse.json({ error: "Data pengajaran tidak ditemukan" }, { status: 404 });
  }

  if (assignment.classroom.students.length === 0) {
    return NextResponse.json(
      { error: "Kelas ini belum memiliki siswa, hubungi Admin untuk memasukkan siswa." },
      { status: 400 }
    );
  }

  const isLanjutan = variant === "lanjutan";
  const topics = assignment.assessmentTopics;
  const blankCols = isLanjutan ? ["K1", "K2", "K3"] : ["N1", "N2", "N3", "N4", "N5", "N6"];

  const rows = assignment.classroom.students.map((st, idx) => {
    const hasInclusion = topics.some((t) =>
      t.scores.some((s) => s.studentId === st.id && (s.specialKkm || s.inclusionNote))
    );
    const displayName = hasInclusion ? `${st.name} *` : st.name;
    const oldScores = isLanjutan
      ? topics.map((t) => {
          const sc = t.scores.find((s) => s.studentId === st.id);
          return sc ? String(sc.score) : "";
        })
      : [];

    return {
      no: idx + 1,
      nis: st.nis,
      nama: displayName,
      lp: st.gender || "L",
      oldScores,
      blanks: blankCols.map(() => ""),
      catatan: "",
    };
  });

  const headers = isLanjutan
    ? ["No", "NIS", "Nama Siswa", "L/P", ...topics.map((t) => t.title), ...blankCols, "Catatan"]
    : ["No", "NIS", "Nama Siswa", "L/P", ...blankCols, "Catatan"];

  const fileBase = `Daftar_Nilai_Fisik_${assignment.subject.code}_${assignment.classroom.name}`;

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Daftar Nilai Fisik");
    ws.addRow([settings?.schoolName || "SMP TERPADU"]);
    ws.addRow([`DAFTAR PENILAIAN FISIK - ${assignment.subject.name} (Kelas ${assignment.classroom.name})`]);
    ws.addRow([`Guru: ${assignment.teacher.name} | TA: ${settings?.academicYear} (${settings?.semester})`]);
    ws.addRow([]);
    const hdr = ws.addRow(headers);
    hdr.font = { bold: true };
    rows.forEach((r) => {
      ws.addRow([r.no, r.nis, r.nama, r.lp, ...r.oldScores, ...r.blanks, r.catatan]);
    });
    const buf = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
      },
    });
  }

  // A4 Portrait PDF untuk Papan Jalan (Clipboard)
  const doc = new jsPDF({ orientation: "portrait", format: "a4" });
  doc.setFontSize(12);
  doc.text((settings?.schoolName || "SMP NEGERI 1 TERPADU").toUpperCase(), 14, 14);
  doc.setFontSize(9);
  doc.text(`${settings?.address || ""} • NPSN: ${settings?.npsn || ""}`, 14, 19);
  doc.line(14, 22, 196, 22);

  doc.setFontSize(11);
  doc.text(
    `DAFTAR PENILAIAN FISIK (${isLanjutan ? "LANJUTAN" : "LEMBAR KOSONG"})`,
    14,
    29
  );
  doc.setFontSize(9);
  doc.text(
    `Mapel: ${assignment.subject.name} | Kelas: ${assignment.classroom.name} | TA: ${settings?.academicYear} (${settings?.semester})`,
    14,
    35
  );
  doc.text(`Guru Pengampu: ${assignment.teacher.name} | KKM: ${assignment.subject.kkm}`, 14, 40);

  autoTable(doc, {
    startY: 44,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2, lineColor: [180, 180, 180], lineWidth: 0.2 },
    headStyles: { fillColor: [240, 244, 248], textColor: [20, 20, 20], fontStyle: "bold" },
    head: [headers],
    body: rows.map((r) => [r.no, r.nis, r.nama, r.lp, ...r.oldScores, ...r.blanks, r.catatan]),
  });

  const finalY = (doc as any).lastAutoTable?.finalY ? (doc as any).lastAutoTable.finalY + 8 : 230;
  doc.setFontSize(8);
  doc.text("Keterangan: (*) Siswa dengan penyesuaian khusus / inklusi.", 14, finalY);

  doc.setFontSize(9);
  doc.text("Guru Mata Pelajaran,", 135, finalY + 10);
  doc.text(assignment.teacher.name, 135, finalY + 28);

  return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileBase}.pdf"`,
    },
  });
}
