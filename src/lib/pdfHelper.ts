import { jsPDF } from "jspdf";

export type PaperSize = "f4" | "a4";
export type SignatureMode = "digital" | "basah";

/**
 * Mengembalikan format ukuran kertas jsPDF.
 * Default sekolah Indonesia: F4/Folio (215 x 330 mm), dengan opsi A4.
 */
export function createSchoolPdf(
  paper: PaperSize = "f4",
  orientation: "portrait" | "landscape" = "portrait"
) {
  const format = paper === "a4" ? "a4" : ([215, 330] as [number, number]);
  return new jsPDF({ orientation, unit: "mm", format });
}

export function formatNomorSurat(prefix: string, seqNumber: number, dateStr?: string): string {
  const d = dateStr ? new Date(dateStr + "T00:00:00Z") : new Date();
  const monthsRoman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const m = monthsRoman[d.getUTCMonth()] || "XII";
  const y = d.getUTCFullYear() || 2026;
  const padded = String(seqNumber).padStart(3, "0");
  return `${padded}/${prefix}/SMPN35/${m}/${y}`;
}

function drawSafeImage(doc: jsPDF, dataUrl: string | null | undefined, x: number, y: number, w: number, h: number) {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return;
  try {
    const fmt = dataUrl.includes("image/png") ? "PNG" : "JPEG";
    doc.addImage(dataUrl, fmt, x, y, w, h);
  } catch {
    // Abaikan jika gambar tidak valid
  }
}

export function drawOfficialLetterhead(
  doc: jsPDF,
  settings: any,
  pageWidth?: number
): number {
  const width = pageWidth || doc.internal.pageSize.getWidth();
  const centerX = width / 2;

  drawSafeImage(doc, settings?.pemkotLogoDataUrl, 14, 10, 16, 18);
  drawSafeImage(doc, settings?.schoolLogoDataUrl, width - 30, 10, 16, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(settings?.governmentHeader || "PEMERINTAH KOTA SEMARANG", centerX, 13, {
    align: "center",
  });
  doc.text(settings?.departmentHeader || "DINAS PENDIDIKAN", centerX, 18, {
    align: "center",
  });
  doc.setFontSize(13);
  doc.text((settings?.schoolName || "SMP NEGERI 35 SEMARANG").toUpperCase(), centerX, 23.5, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const infoLine = `${settings?.address || "Jl. R. Soebagiyono"} • Telp/Web: ${
    settings?.schoolWebsite || "smpn35.semarangkota.go.id"
  } • Email: ${settings?.schoolEmail || "smpn35semarang@gmail.com"}`;
  doc.text(infoLine, centerX, 28.5, { align: "center" });

  doc.setLineWidth(0.8);
  doc.line(14, 31, width - 14, 31);
  doc.setLineWidth(0.25);
  doc.line(14, 32.2, width - 14, 32.2);

  return 38;
}

export function drawSignatureBlock(params: {
  doc: jsPDF;
  startY: number;
  settings: any;
  rightTitle?: string;
  rightName?: string;
  rightNip?: string;
  leftTitle?: string;
  leftName?: string;
  leftNip?: string;
  ttdMode?: SignatureMode;
  city?: string;
  dateLabel?: string;
}) {
  const {
    doc,
    settings,
    ttdMode = "basah",
    city = "Semarang",
    dateLabel,
  } = params;
  const pageH = doc.internal.pageSize.getHeight();
  const pageW = doc.internal.pageSize.getWidth();
  let y = params.startY;
  if (y > pageH - 48) {
    doc.addPage();
    y = 22;
  }

  const leftX = 22;
  const rightX = pageW - 72;
  const todayText =
    dateLabel ||
    new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(`${city}, ${todayText}`, rightX, y);

  y += 5;
  if (params.leftTitle) {
    doc.text(params.leftTitle, leftX, y);
  }
  doc.text(params.rightTitle || "Kepala Sekolah,", rightX, y);

  if (ttdMode === "digital") {
    drawSafeImage(doc, settings?.schoolStampDataUrl, rightX - 6, y + 2, 20, 20);
    drawSafeImage(doc, settings?.principalSignDataUrl, rightX + 4, y + 3, 28, 16);
  }

  y += 22;
  doc.setFont("helvetica", "bold");
  if (params.leftName) {
    doc.text(params.leftName, leftX, y);
    if (params.leftNip) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(`NIP. ${params.leftNip}`, leftX, y + 4.5);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
    }
  }
  doc.text(params.rightName || settings?.principalName || "Kepala Sekolah", rightX, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    `NIP. ${params.rightNip || settings?.principalNip || "-"}`,
    rightX,
    y + 4.5
  );
}
