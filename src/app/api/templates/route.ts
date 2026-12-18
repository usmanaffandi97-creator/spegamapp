import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSession } from "@/lib/auth";

const TEMPLATES: Record<
  string,
  {
    filename: string;
    sheetName: string;
    headers: string[];
    samples: (string | number)[][];
  }
> = {
  siswa: {
    filename: "Template_Import_Siswa",
    sheetName: "Data Siswa",
    headers: ["NIS", "NISN", "Nama Lengkap", "Kelas", "Nama Orang Tua"],
    samples: [
      ["26091", "0101234501", "Ahmad Pratama", "7A", "Budi Santoso"],
      ["26092", "0101234502", "Siti Nurhaliza", "7A", "Aminah"],
    ],
  },
  pegawai: {
    filename: "Template_Import_Pegawai_GTK",
    sheetName: "Data Pegawai",
    headers: ["NIP", "Nama Lengkap & Gelar", "Jabatan", "No HP", "Email", "Alamat", "Peran"],
    samples: [
      [
        "198501012010011001",
        "Drs. Hendra Wijaya, M.Pd.",
        "Guru Mapel",
        "081234567890",
        "hendra@sekolah.sch.id",
        "Semarang",
        "GURU_MAPEL",
      ],
      [
        "199002022015022002",
        "Rina Kartika, S.Pd.",
        "TU / Admin",
        "081298765432",
        "rina@sekolah.sch.id",
        "Semarang",
        "ADMIN",
      ],
    ],
  },
  ekskul: {
    filename: "Template_Import_Anggota_Ekskul",
    sheetName: "Anggota Ekskul",
    headers: ["NIS", "Nama Siswa (Opsional)", "Kelas (Opsional)"],
    samples: [
      ["26001", "Citra Lestari", "7A"],
      ["26002", "Dimas Anggara", "7A"],
    ],
  },
  nilai: {
    filename: "Template_Import_Nilai_Topik",
    sheetName: "Nilai Topik",
    headers: ["NIS", "Nama Siswa (Opsional)", "Nilai (0-100)"],
    samples: [
      ["26001", "Citra Lestari", 85],
      ["26002", "Dimas Anggara", 90],
    ],
  },
};

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const type = (searchParams.get("type") || "siswa").toLowerCase();
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const tpl = TEMPLATES[type] || TEMPLATES.siswa;

  if (format === "csv") {
    const lines = [
      tpl.headers.join(","),
      ...tpl.samples.map((row) =>
        row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
      ),
    ];
    return new NextResponse("\uFEFF" + lines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${tpl.filename}.csv"`,
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(tpl.sheetName);

  const hdr = ws.addRow(tpl.headers);
  hdr.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF065F46" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  tpl.samples.forEach((row) => {
    const r = ws.addRow(row);
    r.eachCell((cell) => {
      cell.font = { size: 10 };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });
  });

  tpl.headers.forEach((h, i) => {
    let maxLen = h.length;
    tpl.samples.forEach((s) => {
      const len = String(s[i] ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    ws.getColumn(i + 1).width = Math.min(Math.max(maxLen + 5, 14), 36);
  });

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${tpl.filename}.xlsx"`,
    },
  });
}
