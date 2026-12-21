"use client";

import { useEffect, useState } from "react";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import { HeartHandshake, FileDown, ShieldAlert, Plus, Calendar } from "lucide-react";
import { jsPDF } from "jspdf";
import { todayWib } from "@/lib/date";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export default function BkPage() {
  const [data, setData] = useState<any>(null);
  const [pdfPreview, setPdfPreview] = useState<{ pdfUrl: string; title: string } | null>(null);
  const [tab, setTab] = useState<"konseling" | "kritis" | "katalog">("konseling");
  const [toast, setToast] = useState("");
  const [form, setForm] = useState({
    studentId: "",
    topic: "",
    summary: "",
    followUp: "",
    date: todayWib(),
  });

  const [schedModal, setSchedModal] = useState<any>(null);
  const [schedForm, setSchedForm] = useState({
    date: todayWib(),
    scheduledTime: "10:00",
    room: "Ruang BK",
  });

  const [catForm, setCatForm] = useState({ type: "PELANGGARAN", title: "", points: 5 });

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3500);
  }

  async function load() {
    const res = await fetch("/api/bk");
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

  function downloadSuratPanggilan(st: any) {
    const set = data?.settings;
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text((set?.schoolName || "SMP NEGERI 1 TERPADU").toUpperCase(), 105, 20, { align: "center" });
    doc.setFontSize(9);
    doc.text(set?.address || "", 105, 26, { align: "center" });
    doc.line(20, 31, 190, 31);

    doc.setFontSize(12);
    doc.text("SURAT PANGGILAN ORANG TUA / WALI", 105, 44, { align: "center" });

    doc.setFontSize(11);
    doc.text(`Kepada Yth. Bpk/Ibu ${st.parentName}`, 25, 62);
    doc.text(`Orang Tua/Wali dari: ${st.name} (Kelas ${st.classroom?.name || "-"})`, 25, 70);
    doc.text(
      `Dengan hormat, sehubungan dengan poin kredit tata tertib ananda yang saat ini berada`,
      25,
      86
    );
    doc.text(
      `pada angka ${st.creditPoints} poin (batas kritis), kami mengharapkan kehadiran Bpk/Ibu`,
      25,
      93
    );
    doc.text(`di Ruang BK sekolah untuk pembinaan bersama demi kebaikan ananda.`, 25, 100);

    doc.text(`Guru Bimbingan Konseling,`, 130, 130);
    doc.text(`___________________________`, 130, 155);
    doc.save(`Surat_Panggilan_${st.nis}_${st.name}.pdf`);
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat portal Guru BK...</div>;

  const critTh = data.settings?.tatibCriticalThreshold ?? 50;
  const criticalStudents = (data.students || []).filter((s: any) => s.creditPoints <= critTh);
  const studentsNoEkskul = (data.students || []).filter(
    (s: any) => s.ekskulMembers.length === 0
  );

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <HeartHandshake className="h-5 w-5 text-emerald-600" />
            Portal Guru Bimbingan Konseling (BK)
          </h1>
          <p className="text-xs text-slate-500">
            Catatan isi konseling bersifat rahasia dan hanya dapat dibaca oleh Guru BK.
          </p>
        </div>

        <div className="hidden flex-wrap gap-2">
          {[
            { id: "konseling", label: "Konseling & Janji Siswa" },
            { id: "kritis", label: `Poin Kritis (${criticalStudents.length})` },
            { id: "katalog", label: "Katalog Tatib/Kebaikan" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-full text-xs font-bold ${
                tab === t.id ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "konseling" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/bk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "CREATE_SESSION", ...form }),
              });
              setForm({ ...form, topic: "", summary: "", followUp: "" });
              showToast("Catatan sesi konseling rahasia disimpan.");
              await load();
            }}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-base">Catat Sesi Konseling Baru</h2>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {data.students.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.classroom?.name || "-"})
                </option>
              ))}
            </select>
            {(() => {
              const sel = data.students.find((s: any) => s.id === form.studentId);
              if (!sel) return null;
              return (
                <div className="p-3 rounded-2xl bg-slate-50 border text-xs space-y-1">
                  <p className="font-bold text-slate-800">
                    Sisa Poin Kredit: <span className="text-emerald-700">{sel.creditPoints}</span>
                  </p>
                  {sel.violations?.length > 0 ? (
                    sel.violations.map((v: any) => (
                      <p key={v.id} className="text-slate-600">
                        • {v.date}: {v.title} ({v.pointsDelta > 0 ? `+${v.pointsDelta}` : v.pointsDelta})
                      </p>
                    ))
                  ) : (
                    <p className="text-slate-400">Belum ada catatan pelanggaran.</p>
                  )}
                </div>
              );
            })()}
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Topik konseling..."
              value={form.topic}
              onChange={(e) => setForm({ ...form, topic: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Ringkasan hasil konseling (rahasia)..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              placeholder="Rencana tindak lanjut..."
              value={form.followUp}
              onChange={(e) => setForm({ ...form, followUp: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm"
            >
              Simpan Sesi BK
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base">Antrean Janji Mandiri & Riwayat Sesi</h2>
            {data.sessions.map((s: any) => (
              <div key={s.id} className="p-4 rounded-2xl bg-slate-50 border space-y-1.5 text-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold">
                      {s.student?.name} ({s.student?.classroom?.name || "-"})
                    </p>
                    <p className="text-xs text-emerald-700 font-semibold">
                      {s.topic} • {s.requestType}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                    {s.status}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{s.summary}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {s.status === "DIAJUKAN" && (
                    <button
                      onClick={() => setSchedModal(s)}
                      className="inline-flex items-center gap-1 bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
                    >
                      <Calendar className="h-3.5 w-3.5" /> Setujui & Atur Jadwal
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPdfPreview({
                        pdfUrl: `/api/bk/export?type=berita-acara&sessionId=${s.id}`,
                        title: `Berita Acara Konseling — ${s.student?.name || ""}`,
                      })
                    }
                    className="inline-flex items-center gap-1 bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Berita Acara PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPdfPreview({
                        pdfUrl: `/api/bk/export?type=panggilan&sessionId=${s.id}`,
                        title: `Surat Panggilan Ortu — ${s.student?.name || ""}`,
                      })
                    }
                    className="inline-flex items-center gap-1 bg-rose-600 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Surat Panggilan PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "kritis" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2 text-rose-700">
              <ShieldAlert className="h-5 w-5" /> Siswa Poin Kritis (≤ {critTh})
            </h2>
            {criticalStudents.length === 0 ? (
              <p className="text-sm text-emerald-600">Tidak ada siswa pada batas kritis.</p>
            ) : (
              criticalStudents.map((st: any) => (
                <div
                  key={st.id}
                  className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between"
                >
                  <div>
                    <p className="font-bold text-sm">{st.name}</p>
                    <p className="text-xs text-rose-800">
                      Kelas {st.classroom?.name || "-"} • Sisa Poin: {st.creditPoints}
                    </p>
                  </div>
                  <button
                    onClick={() => downloadSuratPanggilan(st)}
                    className="flex items-center gap-1.5 bg-rose-600 text-white text-xs font-bold px-3 py-2 rounded-xl"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Surat Panggilan PDF
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base">Siswa Belum Mengikuti Ekskul</h2>
            {studentsNoEkskul.map((st: any) => (
              <div key={st.id} className="p-3 rounded-2xl bg-slate-50 border text-sm flex justify-between">
                <span>{st.name}</span>
                <span className="text-xs text-slate-500">Kelas {st.classroom?.name || "-"}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "katalog" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/bk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "ADD_CATALOG", ...catForm }),
              });
              setCatForm({ ...catForm, title: "" });
              showToast("Item katalog berhasil ditambahkan!");
              await load();
            }}
            className="bg-white rounded-3xl border p-6 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-base flex items-center gap-2">
              <Plus className="h-4 w-4" /> Tambah Katalog Pelanggaran / Kebaikan
            </h2>
            <select
              value={catForm.type}
              onChange={(e) => setCatForm({ ...catForm, type: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              <option value="PELANGGARAN">Pelanggaran (Mengurangi Poin)</option>
              <option value="KEBAIKAN">Kebaikan / Prestasi (Menambah Poin)</option>
            </select>
            <input
              required
              placeholder="Nama pelanggaran atau kebaikan..."
              value={catForm.title}
              onChange={(e) => setCatForm({ ...catForm, title: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              required
              value={catForm.points}
              onChange={(e) => setCatForm({ ...catForm, points: Number(e.target.value) })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="bg-slate-900 text-white font-bold px-5 py-2.5 rounded-xl text-sm"
            >
              Simpan ke Katalog
            </button>
          </form>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-2">
            <h2 className="font-bold text-base mb-2">Daftar Katalog Baku</h2>
            {data.catalog.map((c: any) => (
              <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border flex justify-between text-sm">
                <span>{c.title}</span>
                <span
                  className={`font-bold text-xs px-2.5 py-0.5 rounded-full ${
                    c.type === "KEBAIKAN"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {c.type === "KEBAIKAN" ? `+${c.points}` : `-${c.points}`} Poin
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {schedModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/bk", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "SCHEDULE_REQUEST",
                  sessionId: schedModal.id,
                  ...schedForm,
                }),
              });
              setSchedModal(null);
              showToast("Jadwal konsultasi disetujui & notifikasi dikirim ke siswa!");
              await load();
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-3"
          >
            <h3 className="font-bold text-base">Atur Jadwal Konseling</h3>
            <input
              type="date"
              value={schedForm.date}
              onChange={(e) => setSchedForm({ ...schedForm, date: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              type="time"
              value={schedForm.scheduledTime}
              onChange={(e) => setSchedForm({ ...schedForm, scheduledTime: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              placeholder="Ruangan (cth: Ruang BK)"
              value={schedForm.room}
              onChange={(e) => setSchedForm({ ...schedForm, room: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSchedModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Simpan Jadwal
              </button>
            </div>
          </form>
        </div>
      )}

      <MobileBottomNav
        activeId={tab}
        onChange={(id) => setTab(id as any)}
        items={[
          { id: "konseling", label: "Konseling", icon: HeartHandshake },
          { id: "kritis", label: `Kritis (${criticalStudents.length})`, icon: ShieldAlert },
          { id: "katalog", label: "Katalog", icon: Calendar },
        ]}
      />
      <PdfPreviewModal
        pdfUrl={pdfPreview?.pdfUrl || null}
        title={pdfPreview?.title}
        onClose={() => setPdfPreview(null)}
      />
    </div>
  );
}
