"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";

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
      // Lewati baris header jika kolom pertama berupa label NIS / NIP / No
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
      {label && <p className="text-xs font-bold text-emerald-950">{label}</p>}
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
