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
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  const paper = (searchParams.get("paper") === "a4" ? "a4" : "f4") as PaperSize;
  const ttdMode = (searchParams.get("ttd") === "digital" ? "digital" : "basah") as SignatureMode;
  const customNomor = searchParams.get("nomor") || "";

  const [settings, leave, totalCount] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.earlyLeaveRecord.findUnique({
      where: { id },
      include: { student: { include: { classroom: true } } },
    }),
    prisma.earlyLeaveRecord.count(),
  ]);

  if (!leave) {
    return NextResponse.json({ error: "Data izin tidak ditemukan" }, { status: 404 });
  }

  const doc = createSchoolPdf(paper, "portrait");
  const startY = drawOfficialLetterhead(doc, settings);
  const pageW = doc.internal.pageSize.getWidth();
  const nomorSurat = customNomor.trim() || formatNomorSurat("IZIN", totalCount, leave.date);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("SURAT IZIN MENINGGALKAN SEKOLAH", pageW / 2, startY + 4, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`Nomor: ${nomorSurat}`, pageW / 2, startY + 10, { align: "center" });

  let y = startY + 20;
  doc.text("Diberikan izin meninggalkan lingkungan sekolah kepada peserta didik:", 18, y);
  y += 8;
  doc.text(`Nama Siswa   : ${leave.student.name}`, 24, y);
  y += 6;
  doc.text(`NIS / Kelas  : ${leave.student.nis} / ${leave.student.classroom?.name || "-"}`, 24, y);
  y += 6;
  doc.text(`Tanggal      : ${leave.date}`, 24, y);
  y += 6;
  doc.text(`Pukul Keluar : ${leave.timeLeft} WIB`, 24, y);
  y += 6;
  doc.text(`Keperluan    : ${leave.reason}`, 24, y);
  y += 12;

  doc.text(
    "Demikian surat izin ini dibuat untuk digunakan sebagaimana mestinya dan ditunjukkan kepada petugas gerbang.",
    18,
    y,
    { maxWidth: pageW - 36 }
  );

  drawSignatureBlock({
    doc,
    startY: y + 14,
    settings,
    leftTitle: "Petugas Piket / Tatib,",
    leftName: leave.recordedBy || session.user.fullName,
    rightTitle: "Mengetahui,\nKepala Sekolah,",
    ttdMode,
  });

  const buffer = Buffer.from(doc.output("arraybuffer"));
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Surat_Izin_${leave.student.nis}.pdf"`,
    },
  });
}
