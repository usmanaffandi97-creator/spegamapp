import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import { todayWib } from "@/lib/date";

export interface KedinasanSettings {
  governmentHeader?: string | null;
  departmentHeader?: string | null;
  schoolName?: string | null;
  npsn?: string | null;
  address?: string | null;
  schoolEmail?: string | null;
  schoolWebsite?: string | null;
  principalName?: string | null;
  principalNip?: string | null;
  academicYear?: string | null;
  semester?: string | null;
  pemkotLogoDataUrl?: string | null;
  schoolLogoDataUrl?: string | null;
  principalSignDataUrl?: string | null;
  schoolStampDataUrl?: string | null;
}

export function pdfDisposition(filename: string, isPreview: boolean) {
  return `${isPreview ? "inline" : "attachment"}; filename="${filename}"`;
}

function tryAddImage(doc: jsPDF, dataUrl: string | null | undefined, x: number, y: number, w: number, h: number) {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return;
  try {
    const format = dataUrl.includes("image/png") ? "PNG" : "JPEG";
    doc.addImage(dataUrl, format, x, y, w, h);
  } catch {
    // Abaikan jika format gambar tidak didukung jsPDF
  }
}

export function drawKedinasanPdfHeader(
  doc: jsPDF,
  params: {
    settings?: KedinasanSettings | null;
    title: string;
    subtitle?: string;
    metaLine?: string;
  }
): number {
  const { settings, title, subtitle, metaLine } = params;
  const pageW = doc.internal.pageSize.getWidth();
  const centerX = pageW / 2;

  tryAddImage(doc, settings?.pemkotLogoDataUrl, 14, 8.5, 19, 21);
  tryAddImage(doc, settings?.schoolLogoDataUrl, pageW - 34, 9, 20, 20);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.text((settings?.governmentHeader || "PEMERINTAH KOTA SEMARANG").toUpperCase(), centerX, 12.5, {
    align: "center",
  });
  doc.text((settings?.departmentHeader || "DINAS PENDIDIKAN").toUpperCase(), centerX, 17.5, {
    align: "center",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text((settings?.schoolName || "SMP NEGERI 35 SEMARANG").toUpperCase(), centerX, 23.5, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const rawAddr = (settings?.address || "Jl. Pendidikan No. 1").trim();
  const addrLine = /^alamat\s*:/i.test(rawAddr) ? rawAddr : `Alamat : ${rawAddr}`;
  doc.text(addrLine, centerX, 28, { align: "center" });

  const email = settings?.schoolEmail || "smpn35semarang@gmail.com";
  const website = settings?.schoolWebsite || "smpn35.semarangkota.go.id";
  doc.text(`Email : ${email}  Website: ${website}`, centerX, 31.8, { align: "center" });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.1);
  doc.line(14, 34.2, pageW - 14, 34.2);
  doc.setLineWidth(0.35);
  doc.line(14, 35.4, pageW - 14, 35.4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(title.toUpperCase(), centerX, 42, { align: "center" });

  let nextY = 47;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (subtitle) {
    doc.text(subtitle, centerX, nextY, { align: "center" });
    nextY += 5;
  }
  if (metaLine) {
    doc.text(metaLine, 14, nextY);
    nextY += 4.5;
  }

  return nextY + 1;
}

export function drawKedinasanPdfSignature(
  doc: jsPDF,
  params: {
    settings?: KedinasanSettings | null;
    signerRole: string;
    signerName: string;
    signerNip?: string | null;
    footnote?: string;
    ttdMode?: "digital" | "basah";
  }
) {
  const { settings, signerRole, signerName, signerNip, footnote, ttdMode = "digital" } = params;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = ((doc as any).lastAutoTable?.finalY || 120) + 8;

  if (footnote) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.text(footnote, 14, y);
    y += 7;
  }

  if (y + 38 > pageH - 10) {
    doc.addPage();
    y = 20;
  }

  const leftX = 20;
  const rightX = pageW - 76;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Mengetahui,", leftX, y);
  doc.text("Kepala Sekolah", leftX, y + 5);

  doc.text(`Tanggal: ${todayWib()}`, rightX, y);
  doc.text(signerRole, rightX, y + 5);

  if (ttdMode !== "basah") {
    tryAddImage(doc, settings?.schoolStampDataUrl, leftX - 4, y + 7, 18, 18);
    tryAddImage(doc, settings?.principalSignDataUrl, leftX + 6, y + 8, 26, 14);
  }

  doc.setFont("helvetica", "bold");
  doc.text(settings?.principalName || "__________________________", leftX, y + 27);
  doc.text(signerName || "__________________________", rightX, y + 27);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`NIP. ${settings?.principalNip || "-"}`, leftX, y + 32);
  doc.text(`NIP. ${signerNip || "-"}`, rightX, y + 32);
}

export async function buildKedinasanExcel(params: {
  settings?: KedinasanSettings | null;
  sheetName: string;
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  signerRole: string;
  signerName: string;
  signerNip?: string | null;
}) {
  const { settings, sheetName, title, subtitle, headers, rows, signerRole, signerName, signerNip } =
    params;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName.slice(0, 31));
  const colCount = Math.max(headers.length, 4);

  const r0 = ws.addRow([
    `${(settings?.governmentHeader || "PEMERINTAH KOTA SEMARANG").toUpperCase()} — ${(settings?.departmentHeader || "DINAS PENDIDIKAN").toUpperCase()}`,
  ]);
  ws.mergeCells(1, 1, 1, colCount);
  r0.font = { size: 10.5 };
  r0.alignment = { horizontal: "center" };

  const r1 = ws.addRow([(settings?.schoolName || "SMP NEGERI 35 SEMARANG").toUpperCase()]);
  ws.mergeCells(2, 1, 2, colCount);
  r1.font = { bold: true, size: 13.5 };
  r1.alignment = { horizontal: "center" };

  const r2 = ws.addRow([
    `Alamat : ${settings?.address || "-"} • Email : ${settings?.schoolEmail || "-"} • Website: ${settings?.schoolWebsite || "-"}`,
  ]);
  ws.mergeCells(3, 1, 3, colCount);
  r2.font = { size: 9 };
  r2.alignment = { horizontal: "center" };

  const r3 = ws.addRow([title.toUpperCase()]);
  ws.mergeCells(4, 1, 4, colCount);
  r3.font = { bold: true, size: 11 };
  r3.alignment = { horizontal: "center" };

  const r4 = ws.addRow([subtitle]);
  ws.mergeCells(5, 1, 5, colCount);
  r4.font = { italic: true, size: 9.5 };
  r4.alignment = { horizontal: "center" };

  ws.addRow([]);

  const headerRow = ws.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  rows.forEach((rowVals) => {
    const r = ws.addRow(rowVals);
    r.eachCell((cell) => {
      cell.font = { size: 9.5 };
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });
  });

  headers.forEach((h, i) => {
    let maxLen = h.length;
    rows.forEach((r) => {
      const val = String(r[i] ?? "");
      if (val.length > maxLen) maxLen = val.length;
    });
    ws.getColumn(i + 1).width = Math.min(Math.max(maxLen + 4, 8), 38);
  });

  ws.addRow([]);
  const leftCol = 2;
  const rightCol = Math.max(colCount - 1, 3);
  const sigTitle = ws.addRow([]);
  sigTitle.getCell(leftCol).value = "Mengetahui, Kepala Sekolah";
  sigTitle.getCell(rightCol).value = `${signerRole} (${todayWib()})`;
  sigTitle.font = { size: 9.5 };

  ws.addRow([]);
  ws.addRow([]);

  const sigName = ws.addRow([]);
  sigName.getCell(leftCol).value = settings?.principalName || "-";
  sigName.getCell(rightCol).value = signerName || "-";
  sigName.font = { bold: true, size: 9.5 };

  const sigNip = ws.addRow([]);
  sigNip.getCell(leftCol).value = `NIP. ${settings?.principalNip || "-"}`;
  sigNip.getCell(rightCol).value = `NIP. ${signerNip || "-"}`;
  sigNip.font = { size: 9 };

  return wb.xlsx.writeBuffer();
}
