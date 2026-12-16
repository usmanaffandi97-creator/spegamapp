"use client";

import { useEffect, useState } from "react";
import { Camera, QrCode, ShieldAlert, Search, Undo2, Clock, Plus } from "lucide-react";
import { QrScannerModal } from "@/components/QrScannerModal";

export default function TatibPage() {
  const [data, setData] = useState<any>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [qrInput, setQrInput] = useState("");
  const [scannedStudent, setScannedStudent] = useState<any>(null);
  const [toast, setToast] = useState<{ text: string; err?: boolean } | null>(null);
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
    const res = await fetch(`/api/tatib?qr=${encodeURIComponent(token.trim())}`);
    if (!res.ok) {
      showToast("QR Code tidak ditemukan.", true);
      return;
    }
    const json = await res.json();
    setScannedStudent(json.student);
    setForm((p) => ({ ...p, studentId: json.student.id, method: "QR_SCAN" }));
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

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold text-white ${
            toast.err ? "bg-rose-600" : "bg-emerald-600"
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            Portal Petugas Tata Tertib (Kredit Poin 100)
          </h1>
          <p className="text-xs text-slate-500">
            Scan QR kartu siswa dengan kamera, pilih katalog cepat, atau tambah poin kebaikan.
          </p>
        </div>
        <button
          onClick={() => setCameraOpen(true)}
          className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-2xl text-sm shadow-sm"
        >
          <Camera className="h-4 w-4" /> Buka Kamera Scan QR
        </button>
      </div>

      {/* Antrean Laporan dari Guru */}
      {data.referrals?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 space-y-2.5">
          <h2 className="font-bold text-sm text-amber-950">
            Laporan Masuk dari Guru / Wali Kelas ({data.referrals.length})
          </h2>
          {data.referrals.map((r: any) => (
            <div
              key={r.id}
              className="p-3 rounded-2xl bg-white border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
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
                onClick={() =>
                  setForm({
                    ...form,
                    studentId: r.studentId,
                    title: r.description,
                    referralId: r.id,
                  })
                }
                className="bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-xl shrink-0"
              >
                Proses Sekarang
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Kiri: Scan Manual + Form Cepat */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-2">
              <QrCode className="h-4 w-4 text-emerald-600" /> Cari Kode QR Manual
            </h2>
            <div className="flex gap-2">
              <input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Ketik kode QR siswa..."
                className="flex-1 border rounded-xl px-3 py-2 text-sm"
              />
              <button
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

          <form
            onSubmit={submitRecord}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4"
          >
            <h2 className="font-bold text-base">Catat Pelanggaran / Poin Kebaikan</h2>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {data.students.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.classroom?.name || "-"}) — Poin: {s.creditPoints}
                </option>
              ))}
            </select>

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
              disabled={saving}
              className={`w-full text-white font-bold py-2.5 rounded-xl text-sm disabled:opacity-50 ${
                form.type === "KEBAIKAN" ? "bg-emerald-600" : "bg-rose-600"
              }`}
            >
              {saving ? "Menyimpan..." : "Simpan Catatan Poin"}
            </button>
          </form>

          {/* Tambah Item Katalog Baku */}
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
            className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-2.5"
          >
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> Tambah Katalog Baku Tatib/Kebaikan
            </h3>
            <div className="flex gap-2">
              <select
                value={catForm.type}
                onChange={(e) => setCatForm({ ...catForm, type: e.target.value })}
                className="border rounded-xl px-2.5 py-1.5 text-xs"
              >
                <option value="PELANGGARAN">Pelanggaran</option>
                <option value="KEBAIKAN">Kebaikan</option>
              </select>
              <input
                required
                placeholder="Nama..."
                value={catForm.title}
                onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
                className="flex-1 border rounded-xl px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={1}
                value={catForm.points}
                onChange={(e) => setCatForm({ ...catForm, points: Number(e.target.value) })}
                className="w-16 border rounded-xl px-2 py-1.5 text-xs"
              />
              <button type="submit" className="bg-slate-900 text-white px-3 py-1.5 rounded-xl text-xs font-bold">
                Tambah
              </button>
            </div>
          </form>
        </div>

        {/* Kanan: Riwayat Catatan + Batal Salah Input */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h2 className="font-bold text-base">Riwayat Catatan Ketertiban & Kebaikan</h2>
          {data.violations.map((v: any) => (
            <div key={v.id} className="p-4 rounded-2xl bg-slate-50 border text-sm space-y-1.5">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-bold">
                    {v.student?.name} ({v.student?.classroom?.name || "-"})
                  </p>
                  <p
                    className={`text-xs font-bold ${
                      v.pointsDelta > 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {v.title} ({v.pointsDelta > 0 ? `+${v.pointsDelta}` : v.pointsDelta} Poin)
                  </p>
                </div>
                <button
                  onClick={() => setCancelModal(v)}
                  title="Batalkan Salah Input"
                  className="text-xs text-slate-600 hover:text-rose-600 flex items-center gap-1 bg-white border px-2.5 py-1 rounded-lg"
                >
                  <Undo2 className="h-3.5 w-3.5" /> Batalkan
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {v.date} • {v.method} • Oleh: {v.reportedBy}
              </p>
            </div>
          ))}
        </div>
      </div>

      <QrScannerModal
        open={cameraOpen}
        continuous={false}
        onClose={() => setCameraOpen(false)}
        onScan={(code) => {
          setQrInput(code);
          lookupQr(code);
        }}
      />

      {cancelModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/tatib", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "CANCEL_RECORD",
                  id: cancelModal.id,
                  cancelReason,
                }),
              });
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
    </div>
  );
}
