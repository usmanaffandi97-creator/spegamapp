import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getSession } from "@/lib/auth";

interface TemplateGuideRow {
  column: string;
  required: string;
  format: string;
  note: string;
}

const TEMPLATES: Record<
  string,
  {
    filename: string;
    sheetName: string;
    headers: string[];
    samples: (string | number)[][];
    guides: TemplateGuideRow[];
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
    guides: [
      { column: "NIS", required: "WAJIB", format: "Angka / Teks unik", note: "Digunakan sebagai username login siswa (password awal: 123456)." },
      { column: "NISN", required: "Opsional", format: "10 digit angka", note: "Jika kosong akan disamakan dengan NIS." },
      { column: "Nama Lengkap", required: "WAJIB", format: "Teks nama siswa", note: "Contoh: Ahmad Pratama" },
      { column: "Kelas", required: "Opsional", format: "Nama kelas persis di sistem", note: "Contoh: 7A, 8B, 9C (harus sudah dibuat di menu Kelas)." },
      { column: "Nama Orang Tua", required: "Opsional", format: "Teks nama wali/ortu", note: "PIN Orang Tua bawaan adalah 1234." },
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
    guides: [
      { column: "NIP", required: "WAJIB", format: "Angka / NIK unik", note: "Digunakan sebagai username login pegawai (password awal: 123456)." },
      { column: "Nama Lengkap & Gelar", required: "WAJIB", format: "Teks nama & gelar", note: "Contoh: Drs. Hendra Wijaya, M.Pd." },
      { column: "Jabatan", required: "Opsional", format: "Pilih jenis PTK", note: "Guru Mapel, TU / Admin, Pustakawan, Laboran, Operator, Satpam, Kebersihan, Pelatih Ekskul." },
      { column: "No HP", required: "Opsional", format: "08xxxxxxxxxx", note: "Nomor WhatsApp aktif pegawai." },
      { column: "Email", required: "Opsional", format: "Email aktif", note: "Contoh: nama@sekolah.sch.id" },
      { column: "Alamat", required: "Opsional", format: "Teks alamat", note: "Domisili pegawai." },
      { column: "Peran", required: "Opsional", format: "Kode peran huruf kapital", note: "GURU_MAPEL, WALI_KELAS, GURU_WALI, GURU_BK, PELATIH_EKSKUL, PETUGAS_TATIB, KOORDINATOR_EKSKUL, KEPALA_SEKOLAH, ADMIN." },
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
    guides: [
      { column: "NIS", required: "WAJIB (atau Nama)", format: "NIS siswa terdaftar", note: "Sistem mencocokkan NIS lebih dulu, lalu Nama Siswa jika NIS kosong." },
      { column: "Nama Siswa (Opsional)", required: "Opsional", format: "Nama lengkap siswa", note: "Membantu verifikasi saat mengisi data di Excel." },
      { column: "Kelas (Opsional)", required: "Opsional", format: "Contoh: 7A", note: "Hanya keterangan bantu; status keanggotaan otomatis menjadi AKTIF." },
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
    guides: [
      { column: "NIS", required: "WAJIB", format: "NIS siswa di kelas ini", note: "Pastikan NIS sesuai dengan siswa pada kelas yang dipilih." },
      { column: "Nama Siswa (Opsional)", required: "Opsional", format: "Teks nama siswa", note: "Hanya sebagai catatan bantu di Excel." },
      { column: "Nilai (0-100)", required: "WAJIB", format: "Angka 0 sampai 100", note: "Gunakan angka bulat/desimal (misal: 85). Kosongkan jika Susulan." },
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
      cell.font = { size: 10, italic: true, color: { argb: "FF475569" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF9C3" } };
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
    ws.getColumn(i + 1).width = Math.min(Math.max(maxLen + 5, 16), 36);
  });

  // Sheet ke-2: Petunjuk Pengisian
  const guideWs = wb.addWorksheet("Petunjuk Pengisian");
  const gTitle = guideWs.addRow([`PETUNJUK PENGISIAN — ${tpl.sheetName.toUpperCase()}`]);
  guideWs.mergeCells(1, 1, 1, 4);
  gTitle.font = { bold: true, size: 12, color: { argb: "FF065F46" } };

  guideWs.addRow(["1. Jangan mengubah urutan atau menghapus baris header (baris 1) di Sheet pertama."]);
  guideWs.addRow(["2. Baris berwarna kuning adalah CONTOH; silakan hapus atau timpa dengan data asli Anda."]);
  guideWs.addRow(["3. Simpan file sebagai .xlsx atau .csv lalu unggah kembali ke aplikasi."]);
  guideWs.addRow([]);

  const gHdr = guideWs.addRow(["Nama Kolom", "Sifat", "Format", "Keterangan"]);
  gHdr.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
  });

  tpl.guides.forEach((g) => {
    const r = guideWs.addRow([g.column, g.required, g.format, g.note]);
    r.eachCell((cell) => {
      cell.font = { size: 10 };
      cell.alignment = { wrapText: true, vertical: "middle" };
      cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
    });
  });

  guideWs.getColumn(1).width = 24;
  guideWs.getColumn(2).width = 14;
  guideWs.getColumn(3).width = 24;
  guideWs.getColumn(4).width = 58;

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${tpl.filename}.xlsx"`,
    },
  });
}
