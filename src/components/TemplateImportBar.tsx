"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, HelpCircle, Upload } from "lucide-react";

const GUIDE_TEXT: Record<"siswa" | "pegawai" | "ekskul" | "nilai", string[]> = {
  siswa: [
    "Kolom wajib: NIS dan Nama Lengkap (baris 1 adalah header, jangan dihapus).",
    "Urutan kolom: NIS | NISN | Nama Lengkap | Kelas (misal 7A) | Nama Orang Tua.",
    "Hapus 2 baris contoh kuning di file Excel sebelum mengunggah data asli. Password awal siswa: 123456.",
  ],
  pegawai: [
    "Kolom wajib: NIP dan Nama Lengkap & Gelar (baris 1 adalah header, jangan dihapus).",
    "Urutan kolom: NIP | Nama | Jabatan | No HP | Email | Alamat | Peran.",
    "Kode Peran valid: GURU_MAPEL, WALI_KELAS, GURU_WALI, GURU_BK, PELATIH_EKSKUL, PETUGAS_TATIB, KOORDINATOR_EKSKUL, KEPALA_SEKOLAH, ADMIN.",
  ],
  ekskul: [
    "Kolom wajib: NIS (atau Nama Siswa jika NIS kosong). Baris 1 adalah header.",
    "Urutan kolom: NIS | Nama Siswa (Opsional) | Kelas (Opsional).",
    "Siswa yang cocok otomatis berstatus AKTIF di ekstrakurikuler terpilih.",
  ],
  nilai: [
    "Kolom wajib: NIS siswa di kelas ini dan Nilai (angka 0–100).",
    "Urutan kolom: NIS | Nama Siswa (Opsional) | Nilai (0-100).",
    "Setelah file diunggah, klik 'Simpan Semua Nilai' untuk menyimpan ke sistem.",
  ],
};

export function TemplateImportBar({
  type,
  label,
  onParsedRows,
}: {
  type: "siswa" | "pegawai" | "ekskul" | "nilai";
  label?: string;
  onParsedRows: (rows: string[][]) => void | Promise<void>;
}) {
  const [uploading, setUploading] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/templates/parse", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) return;
      const raw: string[][] = data.rows || [];
      const cleaned = raw.filter((r, idx) => {
        if (idx === 0 && /^(nis|nip|no)$/i.test((r[0] || "").trim())) return false;
        return r.some(Boolean);
      });
      if (cleaned.length > 0) {
        await onParsedRows(cleaned);
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {label && <p className="text-xs font-bold text-emerald-950">{label}</p>}
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="text-[11px] font-bold text-emerald-800 hover:underline flex items-center gap-1"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          {showGuide ? "Tutup Petunjuk" : "Petunjuk Pengisian"}
        </button>
      </div>

      {showGuide && (
        <ul className="text-[11px] text-slate-700 bg-white border border-emerald-200 rounded-xl p-2.5 space-y-1 list-disc pl-5">
          {GUIDE_TEXT[type].map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <a
          href={`/api/templates?type=${type}&format=xlsx`}
          download
          className="px-3 py-1.5 rounded-xl bg-white border border-emerald-300 text-emerald-900 font-bold flex items-center gap-1.5 hover:bg-emerald-100"
        >
          <FileSpreadsheet className="h-3.5 w-3.5" /> Template .XLSX
        </a>
        <a
          href={`/api/templates?type=${type}&format=csv`}
          download
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-bold flex items-center gap-1.5 hover:bg-slate-100"
        >
          <Download className="h-3.5 w-3.5" /> Template .CSV
        </a>
        <label className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer hover:bg-emerald-800">
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Memproses..." : "Upload File (.xlsx / .csv)"}
          <input
            type="file"
            accept=".xlsx,.csv,.txt"
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>
    </div>
  );
}
