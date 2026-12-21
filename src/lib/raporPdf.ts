import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { createSchoolPdf, drawOfficialLetterhead } from "./pdfHelper";

function getPredicateLabel(score: number): string {
  if (score >= 90) return "Sangat Baik";
  if (score >= 75) return "Baik";
  if (score >= 61) return "Cukup";
  return "Perlu Bimbingan";
}

function formatWaNumber(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) return "62" + digits.slice(1);
  if (digits.startsWith("62")) return digits;
  return "62" + digits;
}

export { formatWaNumber };

export function downloadRaporDigitalPdf(params: {
  student: any;
  classroomName: string;
  homeroomTeacherName?: string;
  settings?: any;
  subjectFinalGrades?: { subjectId: string; subjectName: string; finalScore: number | null }[];
}) {
  const { student, classroomName, homeroomTeacherName, settings, subjectFinalGrades } = params;
  const doc = createSchoolPdf("f4", "portrait");

  // Header Sekolah Resmi
  const headerBottom = drawOfficialLetterhead(doc, settings);

  doc.setFontSize(11.5);
  doc.setFont("helvetica", "bold");
  doc.text("REKAP NILAI & AKTIVITAS SISWA", 107.5, headerBottom + 2, { align: "center" });

  doc.setFontSize(9.5);
  doc.setFont("helvetica", "normal");
  doc.text(`Nama Peserta Didik : ${student.name}`, 14, headerBottom + 10);
  doc.text(`NIS / NISN                : ${student.nis} / ${student.nisn || "-"}`, 14, headerBottom + 16);
  doc.text(`Kelas                         : ${classroomName}`, 120, headerBottom + 10);
  doc.text(
    `Tahun Ajaran / Smt  : ${settings?.academicYear || "-"} / ${settings?.semester || "-"}`,
    120,
    headerBottom + 16
  );

  // Hitung nilai per mapel jika belum dikirim dari API
  let mapelRows: [number, string, string, string, string][] = [];
  const attitudeBySubjectId = new Map<string, string>();
  for (const att of student.attitudeScores || []) {
    const sid = att.teachingAssignment?.subject?.id;
    if (sid) attitudeBySubjectId.set(sid, att.predicate);
  }

  if (subjectFinalGrades && subjectFinalGrades.length > 0) {
    mapelRows = subjectFinalGrades.map((g, idx) => [
      idx + 1,
      g.subjectName,
      g.finalScore !== null ? String(g.finalScore) : "-",
      g.finalScore !== null ? getPredicateLabel(g.finalScore) : "-",
      attitudeBySubjectId.get(g.subjectId) || "Baik",
    ]);
  } else {
    const subjectMap = new Map<
      string,
      {
        subjectId: string;
        subjectName: string;
        useWeightedScore: boolean;
        formativeWeight: number;
        sumativeWeight: number;
        f: number[];
        s: number[];
      }
    >();
    for (const sc of student.scores || []) {
      const ta = sc.topic?.teachingAssignment;
      const subj = ta?.subject;
      if (!ta || !subj) continue;
      if (!subjectMap.has(ta.id)) {
        subjectMap.set(ta.id, {
          subjectId: subj.id,
          subjectName: subj.name,
          useWeightedScore: Boolean(ta.useWeightedScore),
          formativeWeight: ta.formativeWeight ?? 60,
          sumativeWeight: ta.sumativeWeight ?? 40,
          f: [],
          s: [],
        });
      }
      const entry = subjectMap.get(ta.id)!;
      if (sc.score != null && !sc.isMakeUp) {
        if (sc.topic.category === "FORMATIF") entry.f.push(sc.score);
        else entry.s.push(sc.score);
      }
    }

    mapelRows = Array.from(subjectMap.values()).map((entry, idx) => {
      const all = [...entry.f, ...entry.s];
      let finalScore: number | null = null;
      if (!entry.useWeightedScore) {
        if (all.length) finalScore = Math.round(all.reduce((a, b) => a + b, 0) / all.length);
      } else {
        const avgF = entry.f.length ? entry.f.reduce((a, b) => a + b, 0) / entry.f.length : null;
        const avgS = entry.s.length ? entry.s.reduce((a, b) => a + b, 0) / entry.s.length : null;
        if (avgF !== null && avgS !== null) {
          const tot = entry.formativeWeight + entry.sumativeWeight || 100;
          finalScore = Math.round((avgF * entry.formativeWeight + avgS * entry.sumativeWeight) / tot);
        } else if (avgS !== null) finalScore = Math.round(avgS);
        else if (avgF !== null) finalScore = Math.round(avgF);
      }
      return [
        idx + 1,
        entry.subjectName,
        finalScore !== null ? String(finalScore) : "-",
        finalScore !== null ? getPredicateLabel(finalScore) : "-",
        attitudeBySubjectId.get(entry.subjectId) || "Baik",
      ];
    });
  }

  autoTable(doc, {
    startY: 62,
    head: [["No", "Mata Pelajaran", "Nilai Akhir", "Capaian Kompetensi", "Sikap"]],
    body:
      mapelRows.length > 0
        ? mapelRows
        : [[1, "Belum ada nilai diterbitkan oleh guru", "-", "-", "-"]],
    styles: { fontSize: 9 },
  });

  let nextY = ((doc as any).lastAutoTable?.finalY || 100) + 6;

  // Ekstrakurikuler
  const ekskulRows = (student.ekskulMembers || []).map((m: any, idx: number) => [
    idx + 1,
    m.extracurricular?.name || "-",
    m.finalPredicate || "Belum dinilai",
  ]);
  autoTable(doc, {
    startY: nextY,
    head: [["No", "Kegiatan Ekstrakurikuler", "Predikat"]],
    body: ekskulRows.length > 0 ? ekskulRows : [[1, "Belum mengikuti ekstrakurikuler", "-"]],
    styles: { fontSize: 9 },
  });

  nextY = ((doc as any).lastAutoTable?.finalY || nextY + 25) + 6;

  // Ketidakhadiran & Catatan Wali Kelas
  const atts = student.attendances || [];
  const sakit = atts.filter((a: any) => a.status === "SAKIT").length;
  const izin = atts.filter((a: any) => a.status === "IZIN").length;
  const alpa = atts.filter((a: any) => a.status === "ALPA").length;

  autoTable(doc, {
    startY: nextY,
    head: [["Ketidakhadiran", "Jumlah Hari", "Catatan Perkembangan Siswa (Wali Kelas)"]],
    body: [
      [`Sakit: ${sakit} | Izin: ${izin} | Tanpa Keterangan (Alpa): ${alpa}`, `${sakit + izin + alpa} hari`, student.homeroomNote || "-"],
    ],
    styles: { fontSize: 9 },
  });

  nextY = ((doc as any).lastAutoTable?.finalY || nextY + 25) + 6;

  // Ringkasan Karakter 7 KAIH
  const hLogs = student.habit7Logs || [];
  const habitKeys = [
    "bangunPagi",
    "beribadah",
    "berolahraga",
    "makanSehat",
    "gemarBelajar",
    "bermasyarakat",
    "tidurCepat",
  ];
  const hChecks = hLogs.reduce(
    (acc: number, l: any) => acc + habitKeys.filter((k) => Boolean(l[k])).length,
    0
  );
  const hPct = hLogs.length > 0 ? Math.round((hChecks / (hLogs.length * 7)) * 100) : 0;
  const hPred = hPct >= 80 ? "Sangat Baik" : hPct >= 55 ? "Baik" : "Perlu Pembiasaan";
  const latestGwNote = student.habitWeeklyNotes?.[0]?.note || "-";

  autoTable(doc, {
    startY: nextY,
    head: [["Karakter 7 Kebiasaan (7 KAIH)", "Capaian", "Catatan Pembinaan Guru Wali"]],
    body: [
      [
        `${hLogs.length} hari tercatat (${hLogs.filter((l: any) => l.parentVerified).length} terverifikasi Ortu)`,
        `${hPct}% (${hPred})`,
        latestGwNote,
      ],
    ],
    styles: { fontSize: 9 },
  });

  nextY = ((doc as any).lastAutoTable?.finalY || nextY + 25) + 14;
  if (nextY > 255) {
    doc.addPage();
    nextY = 25;
  }

  doc.setFontSize(9.5);
  doc.text("Orang Tua / Wali,", 20, nextY);
  doc.text("Wali Kelas,", 90, nextY);
  doc.text("Kepala Sekolah,", 150, nextY);

  doc.text("___________________", 20, nextY + 20);
  doc.text(homeroomTeacherName || "___________________", 90, nextY + 20);
  doc.text(settings?.principalName || "___________________", 150, nextY + 20);

  doc.save(`Rekap_Siswa_${student.name.replace(/\s+/g, "_")}.pdf`);
}
