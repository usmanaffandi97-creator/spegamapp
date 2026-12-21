"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  QrCode,
  ShieldAlert,
  Search,
  Undo2,
  Plus,
  CheckCircle2,
  ClipboardList,
  History,
  BookMarked,
  Zap,
} from "lucide-react";
import { QrScannerModal } from "@/components/QrScannerModal";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export default function TatibPage() {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"catat" | "laporan" | "riwayat" | "katalog">("catat");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [fastGateMode, setFastGateMode] = useState(false);
  const lastFastScanRef = useRef<{ token: string; ts: number }>({ token: "", ts: 0 });

  const [qrInput, setQrInput] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [scannedStudent, setScannedStudent] = useState<any>(null);
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);

  const [historyFilter, setHistoryFilter] = useState<"ALL" | "PROSES" | "SELESAI">("ALL");
  const [historySearch, setHistorySearch] = useState("");
  const [followUpModal, setFollowUpModal] = useState<any>(null);
  const [followUpNote, setFollowUpNote] = useState("");

  const [cancelModal, setCancelModal] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [catForm, setCatForm] = useState({ type: "PELANGGARAN", title: "", points: 5 });

  const [form, setForm] = useState({
    studentId: "",
    type: "PELANGGARAN",
    title: "",
    points: 5,
    method: "MANUAL",
    referralId: "",
  });

  function showToast(text: string, err = false) {
    setToast({ text, err });
    setTimeout(() => setToast(null), 3500);
  }

  async function load() {
    const res = await fetch("/api/tatib");
    if (res.ok) {
      const json = await res.json();
      setData(json);
      if (!form.studentId && json.students?.length > 0) {
        setForm((p) => ({ ...p, studentId: json.students[0].id }));
      }
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function lookupQr(token: string) {
    const clean = token.trim();
    if (!clean) return;

    if (fastGateMode) {
      const now = Date.now();
      if (lastFastScanRef.current.token === clean && now - lastFastScanRef.current.ts < 3500) {
        return;
      }
      lastFastScanRef.current = { token: clean, ts: now };
    }

    const res = await fetch(`/api/tatib?qr=${encodeURIComponent(clean)}`);
    if (!res.ok) {
      showToast("QR Code tidak ditemukan.", true);
      return;
    }
    const json = await res.json();
    setScannedStudent(json.student);
    setForm((p) => ({ ...p, studentId: json.student.id, method: "QR_SCAN" }));

    if (fastGateMode) {
      const lateCatalog = (data?.catalog || []).find((c: any) =>
        c.title.toLowerCase().includes("terlambat")
      );
      const pts = lateCatalog?.points || 5;
      const title = lateCatalog?.title || "Terlambat Masuk Sekolah";
      const recRes = await fetch("/api/tatib", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_RECORD",
          studentId: json.student.id,
          type: "PELANGGARAN",
          title,
          points: pts,
          method: "QR_SCAN",
        }),
      });
      if (recRes.ok) {
        showToast(`Gerbang Cepat: ${json.student.name} dicatat ${title} (-${pts} poin)`);
        await load();
      } else {
        showToast("Gagal mencatat otomatis.", true);
      }
      return;
    }

    showToast(`Terdeteksi: ${json.student.name}`);
  }

  async function submitRecord(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/tatib", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_RECORD", ...form }),
      });
      if (res.ok) {
        showToast("Catatan tata tertib berhasil disimpan!");
        setForm((p) => ({ ...p, title: "", referralId: "" }));
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat portal Tata Tertib...</div>;

  const filteredStudents = (data.students || []).filter(
    (s: any) =>
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.nis.toLowerCase().includes(studentSearch.toLowerCase()) ||
      (s.classroom?.name || "").toLowerCase().includes(studentSearch.toLowerCase())
  );

  const filteredViolations = (data.violations || []).filter((v: any) => {
    const matchStatus = historyFilter === "ALL" ? true : v.status === historyFilter;
    const matchSearch =
      !historySearch ||
      (v.student?.name || "").toLowerCase().includes(historySearch.toLowerCase()) ||
      (v.title || "").toLowerCase().includes(historySearch.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold text-white ${
            toast.err ? "bg-rose-600" : "bg-emerald-600"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Header & 4 Tab Navigasi Desktop */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            Portal Petugas Tata Tertib (Poin Kredit 100)
          </h1>
          <p className="text-xs text-slate-500">
            Scan QR kartu siswa, mode gerbang cepat terlambat, tindak lanjut pembinaan, & katalog.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden gap-1.5">
            {[
              { id: "catat", label: "Catat & QR", icon: QrCode },
              { id: "laporan", label: `Laporan Guru (${data.referrals?.length || 0})`, icon: ClipboardList },
              { id: "riwayat", label: "Riwayat", icon: History },
              { id: "katalog", label: "Katalog", icon: BookMarked },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                    tab === t.id ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {t.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs sm:text-sm shadow-sm"
          >
            <Camera className="h-4 w-4" /> Buka Kamera Scan QR
          </button>
        </div>
      </div>

      {/* TAB 1: CATAT & QR */}
      {tab === "catat" && (
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Panel Scan QR & Mode Gerbang Cepat */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-emerald-600" /> Scan & Cari Kode QR Siswa
                </h2>
                <label className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fastGateMode}
                    onChange={(e) => setFastGateMode(e.target.checked)}
                  />
                  <Zap className="h-3.5 w-3.5 text-amber-600" /> Mode Gerbang Cepat (Terlambat)
                </label>
              </div>
              {fastGateMode && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                  <b>Mode Gerbang Cepat Aktif:</b> Setiap kartu QR yang terbaca kamera otomatis dicatat
                  sebagai <b>Terlambat Masuk Sekolah</b> secara beruntun.
                </p>
              )}
              <div className="flex gap-2">
                <input
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Ketik / tempel kode QR siswa..."
                  className="flex-1 border rounded-xl px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => lookupQr(qrInput)}
                  className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1"
                >
                  <Search className="h-4 w-4" /> Cek
                </button>
              </div>
              {scannedStudent && (
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm">
                  <p className="font-bold">{scannedStudent.name}</p>
                  <p className="text-xs text-emerald-800">
                    Kelas {scannedStudent.classroom?.name || "-"} • Sisa Poin Kredit:{" "}
                    <b>{scannedStudent.creditPoints}</b>
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Form Catat Pelanggaran / Poin Kebaikan */}
          <form
            onSubmit={submitRecord}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
          >
            <h2 className="font-bold text-base">Catat Pelanggaran / Poin Kebaikan</h2>

            <div className="space-y-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Cari nama, NIS, atau kelas siswa..."
                  className="w-full border rounded-xl pl-8 pr-3 py-2 text-xs bg-slate-50"
                />
              </div>
              <select
                value={
                  filteredStudents.some((s: any) => s.id === form.studentId)
                    ? form.studentId
                    : filteredStudents[0]?.id || ""
                }
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              >
                {filteredStudents.length === 0 ? (
                  <option value="">Tidak ada siswa sesuai pencarian</option>
                ) : (
                  filteredStudents.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.nis} ({s.classroom?.name || "-"}) • Poin: {s.creditPoints}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-600 mb-1.5">
                Pilih Cepat dari Katalog Baku:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {data.catalog.map((c: any) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        type: c.type,
                        title: c.title,
                        points: c.points,
                      })
                    }
                    className={`text-xs px-3 py-1.5 rounded-full border font-semibold ${
                      c.type === "KEBAIKAN"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                  >
                    {c.title} ({c.type === "KEBAIKAN" ? `+${c.points}` : `-${c.points}`})
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="border rounded-xl px-3 py-2 text-sm"
              >
                <option value="PELANGGARAN">Pelanggaran (-)</option>
                <option value="KEBAIKAN">Kebaikan / Prestasi (+)</option>
              </select>
              <input
                type="number"
                min={1}
                value={form.points}
                onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
                className="border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <input
              required
              placeholder="Keterangan kejadian..."
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />

            <button
              type="submit"
              disabled={saving || !filteredStudents.length}
              className={`w-full text-white font-bold py-2.5 rounded-xl text-sm disabled:opacity-50 ${
                form.type === "KEBAIKAN" ? "bg-emerald-600" : "bg-rose-600"
              }`}
            >
              {saving ? "Menyimpan..." : "Simpan Catatan Poin"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: LAPORAN GURU / WALI KELAS */}
      {tab === "laporan" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-base">
            Laporan Masuk dari Guru / Wali Kelas ({data.referrals?.length || 0})
          </h2>
          {!data.referrals || data.referrals.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada laporan pelanggaran yang menunggu proses.</p>
          ) : (
            <div className="space-y-2.5">
              {data.referrals.map((r: any) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div>
                    <p className="font-bold">
                      {r.student.name} ({r.student.classroom?.name || "-"})
                    </p>
                    <p className="text-xs text-slate-600">
                      {r.description} • Pelapor: {r.reportedBy}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({
                        ...form,
                        studentId: r.studentId,
                        title: r.description,
                        referralId: r.id,
                      });
                      setTab("catat");
                    }}
                    className="bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl shrink-0"
                  >
                    Proses Sekarang
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RIWAYAT & TINDAK LANJUT PEMBINAAN */}
      {tab === "riwayat" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base">Riwayat Catatan Ketertiban & Pembinaan</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <input
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari siswa / kejadian..."
                className="border rounded-xl px-3 py-1.5 w-44"
              />
              <select
                value={historyFilter}
                onChange={(e) => setHistoryFilter(e.target.value as any)}
                className="border rounded-xl px-3 py-1.5 font-semibold bg-white"
              >
                <option value="ALL">Semua Status ({data.violations.length})</option>
                <option value="PROSES">Masih PROSES</option>
                <option value="SELESAI">SELESAI Pembinaan</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredViolations.length === 0 ? (
              <p className="text-xs text-slate-400">Tidak ada catatan yang sesuai filter.</p>
            ) : (
              filteredViolations.map((v: any) => (
                <div key={v.id} className="p-4 rounded-2xl bg-slate-50 border text-sm space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold">
                          {v.student?.name} ({v.student?.classroom?.name || "-"})
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            v.status === "SELESAI"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {v.status}
                        </span>
                      </div>
                      <p
                        className={`text-xs font-bold mt-0.5 ${
                          v.pointsDelta > 0 ? "text-emerald-700" : "text-rose-700"
                        }`}
                      >
                        {v.title} ({v.pointsDelta > 0 ? `+${v.pointsDelta}` : v.pointsDelta} Poin)
                      </p>
                      <p className="text-xs text-slate-500">
                        {v.date} • {v.method} • Oleh: {v.reportedBy}
                      </p>
                      {v.followUpNote && (
                        <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-2.5 py-1 mt-1">
                          Tindak lanjut: {v.followUpNote}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {v.status === "PROSES" && (
                        <button
                          type="button"
                          onClick={() => {
                            setFollowUpNote("");
                            setFollowUpModal(v);
                          }}
                          className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-xl flex items-center gap-1"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Selesaikan Pembinaan
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setCancelModal(v)}
                        title="Batalkan Salah Input"
                        className="text-xs text-slate-600 hover:text-rose-600 flex items-center gap-1 bg-white border px-2.5 py-1.5 rounded-xl"
                      >
                        <Undo2 className="h-3.5 w-3.5" /> Batalkan
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: KELOLA KATALOG BAKU */}
      {tab === "katalog" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-base flex items-center gap-1.5">
            <Plus className="h-4 w-4 text-emerald-600" /> Tambah & Daftar Katalog Baku Tatib / Kebaikan
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/tatib", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "ADD_CATALOG", ...catForm }),
              });
              setCatForm({ ...catForm, title: "" });
              showToast("Item katalog baru ditambahkan!");
              await load();
            }}
            className="flex flex-wrap gap-2"
          >
            <select
              value={catForm.type}
              onChange={(e) => setCatForm({ ...catForm, type: e.target.value })}
              className="border rounded-xl px-3 py-2 text-xs"
            >
              <option value="PELANGGARAN">Pelanggaran (-)</option>
              <option value="KEBAIKAN">Kebaikan (+)</option>
            </select>
            <input
              required
              placeholder="Nama pelanggaran / kebaikan..."
              value={catForm.title}
              onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
              className="flex-1 min-w-[180px] border rounded-xl px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={catForm.points}
              onChange={(e) => setCatForm({ ...catForm, points: Number(e.target.value) })}
              className="w-20 border rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold"
            >
              Tambah Katalog
            </button>
          </form>

          <div className="grid sm:grid-cols-2 gap-2">
            {data.catalog.map((c: any) => (
              <div
                key={c.id}
                className={`p-3 rounded-xl border text-xs flex justify-between items-center ${
                  c.type === "KEBAIKAN"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border-rose-200 text-rose-900"
                }`}
              >
                <span className="font-bold">{c.title}</span>
                <span className="font-extrabold">
                  {c.type === "KEBAIKAN" ? `+${c.points}` : `-${c.points}`} poin
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <QrScannerModal
        open={cameraOpen}
        continuous={fastGateMode}
        onClose={() => setCameraOpen(false)}
        onScan={(code) => {
          setQrInput(code);
          lookupQr(code);
        }}
      />

      {/* Modal Selesaikan Pembinaan */}
      {followUpModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/tatib", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "UPDATE_STATUS",
                  id: followUpModal.id,
                  status: "SELESAI",
                  followUpNote: followUpNote || "Sudah dilakukan pembinaan oleh Petugas Tatib.",
                }),
              });
              setFollowUpModal(null);
              showToast("Pembinaan ditandai SELESAI!");
              await load();
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-base">
              Selesaikan Pembinaan — {followUpModal.student?.name}
            </h3>
            <p className="text-xs text-slate-500">{followUpModal.title}</p>
            <textarea
              required
              rows={3}
              placeholder="Tuliskan catatan tindak lanjut / pembinaan yang sudah dilakukan..."
              value={followUpNote}
              onChange={(e) => setFollowUpNote(e.target.value)}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFollowUpModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Simpan &amp; Selesai
              </button>
            </div>
          </form>
        </div>
      )}

      {cancelModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/tatib", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "CANCEL_RECORD",
                  id: cancelModal.id,
                  cancelReason,
                }),
              });
              const d = await res.json().catch(() => ({}));
              if (!res.ok) {
                alert(d.error || "Gagal membatalkan catatan.");
                return;
              }
              setCancelModal(null);
              setCancelReason("");
              showToast("Catatan dibatalkan & poin kredit siswa dikembalikan.");
              await load();
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-base">Batalkan Catatan Salah Input</h3>
            <p className="text-xs text-slate-500">
              Poin kredit siswa akan otomatis kembali. Catatan pembatalan tersimpan untuk audit Kepala Sekolah.
            </p>
            <input
              required
              placeholder="Alasan pembatalan..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCancelModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Tutup
              </button>
              <button
                type="submit"
                className="flex-1 bg-rose-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Ya, Batalkan
              </button>
            </div>
          </form>
        </div>
      )}

      <MobileBottomNav
        activeId={tab}
        onChange={(id) => setTab(id as any)}
        items={[
          { id: "catat", label: "Catat & QR", icon: QrCode },
          { id: "laporan", label: `Laporan (${data.referrals?.length || 0})`, icon: ClipboardList },
          { id: "riwayat", label: "Riwayat", icon: History },
          { id: "katalog", label: "Katalog", icon: BookMarked },
        ]}
      />
    </div>
  );
}
