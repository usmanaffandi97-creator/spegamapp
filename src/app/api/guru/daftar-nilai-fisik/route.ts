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
  const format = (searchParams.get("format") || "pdf").toLowerCase();
  const variant = (searchParams.get("variant") || "kosong").toLowerCase(); // kosong | lanjutan | topik
  const topicId = searchParams.get("topicId");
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
  const singleTopic =
    (variant === "topik" || topicId) && topicId
      ? assignment.assessmentTopics.find((t) => t.id === topicId)
      : null;
  const topics = assignment.assessmentTopics;
  const blankCols = singleTopic
    ? [singleTopic.title]
    : isLanjutan
      ? ["K1", "K2", "K3"]
      : ["N1", "N2", "N3", "N4", "N5", "N6"];

  const rows = assignment.classroom.students.map((st, idx) => {
    const hasInclusion = topics.some((t) =>
      t.scores.some((s) => s.studentId === st.id && (s.specialKkm || s.inclusionNote))
    );
    const displayName = hasInclusion ? `${st.name} *` : st.name;
    const oldScores = singleTopic
      ? (() => {
          const sc = singleTopic.scores.find((s) => s.studentId === st.id);
          return [sc && sc.score != null ? String(sc.score) : sc?.isMakeUp ? "Susulan" : ""];
        })()
      : isLanjutan
        ? topics.map((t) => {
            const sc = t.scores.find((s) => s.studentId === st.id);
            return sc && sc.score != null ? String(sc.score) : sc?.isMakeUp ? "Susulan" : "";
          })
        : [];

    const singleNote = singleTopic
      ? singleTopic.scores.find((s) => s.studentId === st.id)?.rubricNote || ""
      : "";

    return {
      no: idx + 1,
      nis: st.nis,
      nama: displayName,
      lp: st.gender || "L",
      oldScores,
      blanks: singleTopic ? [] : blankCols.map(() => ""),
      catatan: singleNote,
    };
  });

  const headers = singleTopic
    ? ["No", "NIS", "Nama Siswa", "L/P", singleTopic.title, "Predikat / Catatan"]
    : isLanjutan
      ? ["No", "NIS", "Nama Siswa", "L/P", ...topics.map((t) => t.title), ...blankCols, "Catatan"]
      : ["No", "NIS", "Nama Siswa", "L/P", ...blankCols, "Catatan"];

  const fileBase = `Daftar_Nilai_Fisik_${assignment.subject.code}_${assignment.classroom.name}`;

  if (format === "xlsx") {
    const buf = await buildKedinasanExcel({
      settings,
      sheetName: "Daftar Nilai Fisik",
      title: `DAFTAR PENILAIAN FISIK - ${assignment.subject.name} (${assignment.classroom.name})`,
      subtitle: `Guru: ${assignment.teacher.name} • KKM: ${assignment.subject.kkm} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
      headers,
      rows: rows.map((r) => [r.no, r.nis, r.nama, r.lp, ...r.oldScores, ...r.blanks, r.catatan]),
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

  // A4 Portrait PDF untuk Papan Jalan (Clipboard)
  const doc = new jsPDF({ orientation: "portrait", format: "a4" });
  const startY = drawKedinasanPdfHeader(doc, {
    settings,
    title: singleTopic
      ? `DAFTAR NILAI TOPIK: ${singleTopic.title}`
      : `DAFTAR PENILAIAN FISIK (${isLanjutan ? "LANJUTAN" : "LEMBAR KOSONG"})`,
    subtitle: `Mapel: ${assignment.subject.name} • Kelas: ${assignment.classroom.name} • TA: ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
    metaLine: `Guru Pengampu: ${assignment.teacher.name} • KKM: ${assignment.subject.kkm}`,
  });

  autoTable(doc, {
    startY,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2, lineColor: [180, 180, 180], lineWidth: 0.2 },
    headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
    head: [headers],
    body: rows.map((r) => [r.no, r.nis, r.nama, r.lp, ...r.oldScores, ...r.blanks, r.catatan]),
  });

  drawKedinasanPdfSignature(doc, {
    settings,
    signerRole: "Guru Mata Pelajaran",
    signerName: assignment.teacher.name,
    signerNip: assignment.teacher.nip,
    footnote: "Keterangan: (*) Siswa dengan penyesuaian khusus / inklusi.",
  });

  return new NextResponse(Buffer.from(doc.output("arraybuffer")), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": pdfDisposition(`${fileBase}.pdf`, isPreview),
    },
  });
}
