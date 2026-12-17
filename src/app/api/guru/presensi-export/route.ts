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
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const isPreview = searchParams.get("preview") === "1";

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
