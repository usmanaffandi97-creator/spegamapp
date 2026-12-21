"use client";

import { useRef, useState } from "react";
import { Download, Printer, X } from "lucide-react";

export function PdfPreviewModal({
  pdfUrl,
  xlsxUrl,
  title,
  onClose,
}: {
  pdfUrl: string | null;
  xlsxUrl?: string | null;
  title?: string;
  onClose: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [paper, setPaper] = useState<"f4" | "a4">("f4");
  const [ttd, setTtd] = useState<"digital" | "basah">("digital");
  if (!pdfUrl) return null;

  const sep = pdfUrl.includes("?") ? "&" : "?";
  const finalDownloadUrl = `${pdfUrl}${sep}paper=${paper}&ttd=${ttd}`;
  const previewSrc = `${finalDownloadUrl}&preview=1`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
          <div>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              {title || "Pratinjau Dokumen Kedinasan"}
            </h3>
            <p className="text-xs text-slate-500">
              Periksa kop surat, isi tabel, dan blok tanda tangan sebelum mencetak atau mengunduh.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={paper}
              onChange={(e) => setPaper(e.target.value as "f4" | "a4")}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700"
              title="Ukuran Kertas"
            >
              <option value="f4">Kertas F4/Folio</option>
              <option value="a4">Kertas A4</option>
            </select>
            <select
              value={ttd}
              onChange={(e) => setTtd(e.target.value as "digital" | "basah")}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-700"
              title="Mode Tanda Tangan"
            >
              <option value="digital">TTD Digital</option>
              <option value="basah">TTD Basah (Kosong)</option>
            </select>
            <button
              type="button"
              onClick={() => iframeRef.current?.contentWindow?.print()}
              className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak
            </button>
            <a
              href={finalDownloadUrl}
              download
              className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-rose-700"
            >
              <Download className="h-3.5 w-3.5" /> Unduh PDF
            </a>
            {xlsxUrl && (
              <a
                href={xlsxUrl}
                download
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" /> Unduh Excel
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <iframe
          ref={iframeRef}
          src={previewSrc}
          title={title || "Pratinjau PDF"}
          className="w-full flex-1 bg-slate-100"
        />
      </div>
    </div>
  );
}
