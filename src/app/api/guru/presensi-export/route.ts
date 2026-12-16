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
  const format = (searchParams.get("format") || "xlsx").toLowerCase();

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
    const doc = new jsPDF();
    doc.setFontSize(13);
    doc.text(settings?.schoolName || "SMP TERPADU", 14, 15);
    doc.setFontSize(11);
    doc.text(
      `REKAP PRESENSI KBM — ${assignment.subject.name} (Kelas ${assignment.classroom.name})`,
      14,
      22
    );
    doc.setFontSize(9);
    doc.text(`Guru: ${assignment.teacher.name} | TA ${settings?.academicYear}`, 14, 28);
    autoTable(doc, {
      startY: 34,
      head: [["No", "NIS", "Nama Siswa", "Hadir", "Sakit", "Izin", "Alpa", "Total", "% Hadir"]],
      body: rows.map((r) => [r.no, r.nis, r.nama, r.hadir, r.sakit, r.izin, r.alpa, r.total, r.pct]),
    });
    return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileBase}.pdf"`,
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rekap Presensi KBM");
  ws.addRow([settings?.schoolName || "SMP TERPADU"]);
  ws.addRow([`REKAP PRESENSI KBM - ${assignment.subject.name} (${assignment.classroom.name})`]);
  ws.addRow([`Guru: ${assignment.teacher.name}`]);
  ws.addRow([]);
  const hdr = ws.addRow(["No", "NIS", "Nama Siswa", "Hadir", "Sakit", "Izin", "Alpa", "Total", "% Hadir"]);
  hdr.font = { bold: true };
  rows.forEach((r) => ws.addRow([r.no, r.nis, r.nama, r.hadir, r.sakit, r.izin, r.alpa, r.total, r.pct]));

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
    },
  });
}
