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
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const assignmentId = searchParams.get("assignmentId");
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const mode = (searchParams.get("mode") || "lengkap").toLowerCase();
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
        attitudeScores: true,
      },
    }),
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
  ]);

  if (!assignment) {
    return NextResponse.json({ error: "Data pengajaran tidak ditemukan" }, { status: 404 });
  }

  const topics = assignment.assessmentTopics;
  const rows = assignment.classroom.students.map((student, idx) => {
    const topicScores = topics.map((t) => {
      const sc = t.scores.find((s) => s.studentId === student.id);
      return {
        score: sc && sc.score != null && !sc.isMakeUp ? sc.score : null,
        isMakeUp: Boolean(sc?.isMakeUp),
        category: t.category,
        specialKkm: sc?.specialKkm,
      };
    });

    const isSumatif = (cat: string) =>
      ["SUMATIF", "SUMATIF_MATERI", "STS", "SAS"].includes(cat);

    let avg = 0;
    if (assignment.useWeightedScore) {
      const formVals = topicScores
        .filter((x) => !isSumatif(x.category) && x.score !== null)
        .map((x) => x.score as number);
      const sumVals = topicScores
        .filter((x) => isSumatif(x.category) && x.score !== null)
        .map((x) => x.score as number);
      const fAvg = formVals.length ? formVals.reduce((a, b) => a + b, 0) / formVals.length : 0;
      const sAvg = sumVals.length ? sumVals.reduce((a, b) => a + b, 0) / sumVals.length : 0;
      if (formVals.length && sumVals.length) {
        avg = (fAvg * assignment.formativeWeight + sAvg * assignment.sumativeWeight) / 100;
      } else {
        avg = fAvg || sAvg;
      }
    } else {
      const validScores = topicScores.map((x) => x.score).filter((v): v is number => v !== null);
      avg = validScores.length > 0 ? validScores.reduce((a, b) => a + b, 0) / validScores.length : 0;
    }
    avg = Math.round(avg);

    const formValsAll = topicScores
      .filter((x) => !isSumatif(x.category) && x.score !== null)
      .map((x) => x.score as number);
    const sumValsAll = topicScores
      .filter((x) => isSumatif(x.category) && x.score !== null)
      .map((x) => x.score as number);
    const formativeAvg = formValsAll.length
      ? Math.round(formValsAll.reduce((a, b) => a + b, 0) / formValsAll.length)
      : 0;
    const sumativeAvg = sumValsAll.length
      ? Math.round(sumValsAll.reduce((a, b) => a + b, 0) / sumValsAll.length)
      : 0;

    const kkm = topicScores.find((x) => x.specialKkm)?.specialKkm ?? assignment.subject.kkm;
    const hasMissing = topicScores.some((x) => x.score === null);
    const att = assignment.attitudeScores.find((a) => a.studentId === student.id);

    return {
      no: idx + 1,
      nis: student.nis,
      nama: student.name,
      topicScores: topicScores.map((x) => (x.score !== null ? x.score : 0)),
      formativeAvg,
      sumativeAvg,
      rataRata: avg,
      statusKkm: hasMissing ? "Belum Lengkap (Susulan)" : avg >= kkm ? "Tuntas" : "Belum Tuntas",
      sikap: att?.predicate || "Baik",
      catatanSikap: att?.note || "-",
    };
  });

  const isRingkas = mode === "ringkas";
  const fileBase = `${isRingkas ? "Leger_Ringkas_Rapor" : "Leger"}_${assignment.subject.code}_${assignment.classroom.name}`;

  if (format === "csv") {
    const headers = isRingkas
      ? ["No", "NIS", "Nama Siswa", "Rata-rata Formatif", "Rata-rata Sumatif", "Nilai Akhir", "Status KKM", "Sikap"]
      : [
          "No",
          "NIS",
          "Nama Siswa",
          ...topics.map((t) => `${t.title} (${t.category})`),
          "Nilai Akhir",
          "Status KKM",
          "Sikap",
          "Catatan Sikap",
        ];
    const lines = [
      headers.join(","),
      ...rows.map((r) =>
        isRingkas
          ? [r.no, `"${r.nis}"`, `"${r.nama}"`, r.formativeAvg, r.sumativeAvg, r.rataRata, `"${r.statusKkm}"`, `"${r.sikap}"`].join(",")
          : [
              r.no,
              `"${r.nis}"`,
              `"${r.nama}"`,
              ...r.topicScores,
              r.rataRata,
              `"${r.statusKkm}"`,
              `"${r.sikap}"`,
              `"${r.catatanSikap}"`,
            ].join(",")
      ),
    ];
    return new NextResponse("\uFEFF" + lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileBase}.csv"`,
      },
    });
  }

  if (format === "pdf") {
    const doc = new jsPDF({ orientation: "landscape" });
    const startY = drawKedinasanPdfHeader(doc, {
      settings,
      title: `${isRingkas ? "LEGER RINGKAS RAPOR" : "LEGER NILAI & SIKAP"} — ${assignment.subject.name}`,
      subtitle: `Kelas ${assignment.classroom.name} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
      metaLine: `Guru Pengampu: ${assignment.teacher.name} (NIP. ${assignment.teacher.nip || "-"}) • KKM: ${assignment.subject.kkm}`,
    });

    autoTable(doc, {
      startY,
      theme: "grid",
      headStyles: { fillColor: [6, 95, 70], textColor: 255, fontStyle: "bold" },
      head: [
        isRingkas
          ? ["No", "NIS", "Nama Siswa", "Formatif", "Sumatif", "Nilai Akhir", "Status", "Sikap"]
          : [
              "No",
              "NIS",
              "Nama Siswa",
              ...topics.map((t) => t.title),
              "Akhir",
              "Status",
              "Sikap",
            ],
      ],
      body: rows.map((r) =>
        isRingkas
          ? [r.no, r.nis, r.nama, r.formativeAvg, r.sumativeAvg, r.rataRata, r.statusKkm, r.sikap]
          : [
              r.no,
              r.nis,
              r.nama,
              ...r.topicScores.map((s) => (s > 0 ? String(s) : "-")),
              r.rataRata,
              r.statusKkm,
              r.sikap,
            ]
      ),
      styles: { fontSize: 8 },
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

  const excelHeaders = isRingkas
    ? ["No", "NIS", "Nama Siswa", "Rata-rata Formatif", "Rata-rata Sumatif", "Nilai Akhir", "Status KKM", "Predikat Sikap"]
    : [
        "No",
        "NIS",
        "Nama Siswa",
        ...topics.map((t) => `${t.title} (${t.category})`),
        "Nilai Akhir",
        "Status KKM",
        "Predikat Sikap",
        "Catatan Sikap",
      ];

  const excelRows = rows.map((r) =>
    isRingkas
      ? [r.no, r.nis, r.nama, r.formativeAvg, r.sumativeAvg, r.rataRata, r.statusKkm, r.sikap]
      : [
          r.no,
          r.nis,
          r.nama,
          ...r.topicScores,
          r.rataRata,
          r.statusKkm,
          r.sikap,
          r.catatanSikap,
        ]
  );

  const buffer = await buildKedinasanExcel({
    settings,
    sheetName: isRingkas ? "Leger Ringkas Rapor" : "Leger Nilai & Sikap",
    title: `${isRingkas ? "LEGER RINGKAS RAPOR" : "LEGER NILAI & SIKAP"} - ${assignment.subject.name} (${assignment.classroom.name})`,
    subtitle: `Guru: ${assignment.teacher.name} • KKM: ${assignment.subject.kkm} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
    headers: excelHeaders,
    rows: excelRows,
    signerRole: "Guru Mata Pelajaran",
    signerName: assignment.teacher.name,
    signerNip: assignment.teacher.nip,
  });

  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileBase}.xlsx"`,
    },
  });
}
