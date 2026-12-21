import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import {
  createSchoolPdf,
  drawOfficialLetterhead,
  drawSignatureBlock,
  formatNomorSurat,
  PaperSize,
  SignatureMode,
} from "@/lib/pdfHelper";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Guru BK" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const sessionId = searchParams.get("sessionId") || "";
  const docType = searchParams.get("type") || "berita-acara"; // berita-acara | panggilan
  const paper = (searchParams.get("paper") === "a4" ? "a4" : "f4") as PaperSize;
  const ttdMode = (searchParams.get("ttd") === "digital" ? "digital" : "basah") as SignatureMode;
  const customNomor = searchParams.get("nomor") || "";

  const [settings, cs, totalBkCount] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.counselingSession.findUnique({
      where: { id: sessionId },
      include: {
        student: { include: { classroom: true } },
        counselor: true,
      },
    }),
    prisma.counselingSession.count(),
  ]);

  if (!cs) {
    return NextResponse.json({ error: "Data sesi konseling tidak ditemukan" }, { status: 404 });
  }

  const doc = createSchoolPdf(paper, "portrait");
  const startY = drawOfficialLetterhead(doc, settings);
  const pageW = doc.internal.pageSize.getWidth();
  const nomorSurat = customNomor.trim() || formatNomorSurat("BK", totalBkCount, cs.date);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(
    docType === "panggilan"
      ? "SURAT PANGGILAN ORANG TUA / WALI SISWA"
      : "BERITA ACARA LAYANAN KONSELING (BK)",
    pageW / 2,
    startY + 4,
    { align: "center" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Nomor: ${nomorSurat}`, pageW / 2, startY + 10, { align: "center" });

  let y = startY + 20;

  if (docType === "panggilan") {
    doc.text("Kepada Yth.", 18, y);
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.text(`Bapak/Ibu ${cs.student.parentName || "Orang Tua/Wali Siswa"}`, 18, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.text("Di Tempat", 18, y);
    y += 10;

    const intro = `Dengan hormat, mengharap kehadiran Bapak/Ibu Orang Tua/Wali dari peserta didik berikut untuk berkonsultasi bersama Guru Bimbingan dan Konseling (BK):`;
    const introLines = doc.splitTextToSize(intro, pageW - 36);
    doc.text(introLines, 18, y);
    y += introLines.length * 5 + 4;

    doc.text(`Nama Siswa   : ${cs.student.name}`, 24, y);
    y += 5.5;
    doc.text(`NIS / Kelas  : ${cs.student.nis} / ${cs.student.classroom?.name || "-"}`, 24, y);
    y += 5.5;
    doc.text(`Hari/Tanggal : ${cs.date}`, 24, y);
    y += 5.5;
    doc.text(`Pukul / Ruang: ${cs.scheduledTime || "09:00 WIB"} / ${cs.room || "Ruang BK"}`, 24, y);
    y += 5.5;
    doc.text(`Perihal      : ${cs.topic}`, 24, y);
    y += 10;

    const closing = `Mengingat pentingnya hal tersebut demi perkembangan belajar dan karakter ananda, kami sangat mengharapkan kehadiran Bapak/Ibu tepat pada waktunya. Atas perhatian dan kerja samanya kami ucapkan terima kasih.`;
    const closingLines = doc.splitTextToSize(closing, pageW - 36);
    doc.text(closingLines, 18, y);
    y += closingLines.length * 5 + 12;
  } else {
    doc.text(`Pada hari/tanggal ${cs.date}, telah dilaksanakan layanan konseling sekolah:`, 18, y);
    y += 8;
    doc.text(`Nama Siswa     : ${cs.student.name}`, 24, y);
    y += 5.5;
    doc.text(`NIS / Kelas    : ${cs.student.nis} / ${cs.student.classroom?.name || "-"}`, 24, y);
    y += 5.5;
    doc.text(`Topik Masalah  : ${cs.topic}`, 24, y);
    y += 5.5;
    doc.text(`Jenis / Status : ${cs.requestType} / ${cs.status}`, 24, y);
    y += 8;

    doc.setFont("helvetica", "bold");
    doc.text("Ringkasan & Catatan Konseling (RAHASIA BK):", 18, y);
    y += 5.5;
    doc.setFont("helvetica", "normal");
    const sumLines = doc.splitTextToSize(cs.summary || "-", pageW - 36);
    doc.text(sumLines, 18, y);
    y += sumLines.length * 5 + 6;

    doc.setFont("helvetica", "bold");
    doc.text("Rencana Tindak Lanjut:", 18, y);
    y += 5.5;
    doc.setFont("helvetica", "normal");
    const fuLines = doc.splitTextToSize(cs.followUp || "-", pageW - 36);
    doc.text(fuLines, 18, y);
    y += fuLines.length * 5 + 12;
  }

  drawSignatureBlock({
    doc,
    startY: y,
    settings,
    leftTitle: "Guru BK / Konselor,",
    leftName: cs.counselor?.name || session.user.teacher.name,
    leftNip: cs.counselor?.nip || session.user.teacher.nip,
    rightTitle: "Mengetahui,\nKepala Sekolah,",
    ttdMode,
  });

  const buffer = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${docType}_${cs.student.nis}.pdf"`,
    },
  });
}
