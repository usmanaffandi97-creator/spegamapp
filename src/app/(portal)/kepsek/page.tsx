"use client";

import { useEffect, useState } from "react";
import { BarChart3, BookOpen, ShieldAlert, GraduationCap, FileDown, Megaphone } from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export default function KepsekPage() {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"grafik" | "jurnal" | "tatib" | "kelulusan" | "pengumuman">("grafik");
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [ann, setAnn] = useState({ title: "", content: "", targetAudience: "SEMUA" });
  const [toast, setToast] = useState("");

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3500);
  }

  async function load() {
    const res = await fetch("/api/kepsek");
    if (res.ok) setData(await res.json());
  }

  useEffect(() => {
    load();
  }, []);

  function downloadExecutivePdf() {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("LAPORAN EKSEKUTIF KEPALA SEKOLAH", 14, 16);
    doc.setFontSize(10);
    doc.text(
      `Siswa Aktif: ${data.summary.totalStudents} | Kehadiran: ${data.summary.attendanceRate}% | Jurnal 4F: ${data.summary.totalJournals} | Pelanggaran: ${data.summary.totalViolations}`,
      14,
      24
    );
    autoTable(doc, {
      startY: 32,
      head: [["Ekstrakurikuler", "Pelatih", "Anggota", "Sesi Latihan", "Prestasi"]],
      body: (data.ekskulStats || []).map((e: any) => [
        e.name,
        e.coachName,
        e.memberCount,
        e.sessionCount,
        e.achievementCount,
      ]),
    });
    doc.save("Laporan_Eksekutif_Kepsek.pdf");
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat dashboard Kepsek...</div>;

  const { summary, journals, violations, cancelledViolations, skls, ekskulStats, classAttendance } = data;

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-emerald-600" />
            Dashboard Eksekutif Kepala Sekolah
          </h1>
          <p className="text-xs text-slate-500">
            Ringkasan kehadiran, perbandingan ekskul, arsip jurnal 4F, audit tatib, & kelulusan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={downloadExecutivePdf}
            className="flex items-center gap-1.5 bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl"
          >
            <FileDown className="h-4 w-4" /> Unduh Laporan PDF
          </button>
        </div>
      </div>

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl border p-5 shadow-sm">
          <p className="text-xs text-slate-500">Kehadiran Rata-rata</p>
          <p className="text-3xl font-extrabold text-emerald-600 mt-1">{summary.attendanceRate}%</p>
          <p className="text-[11px] text-slate-400 mt-1">{summary.totalStudents} siswa aktif</p>
        </div>
        <div className="bg-white rounded-3xl border p-5 shadow-sm">
          <p className="text-xs text-slate-500">Arsip Jurnal 4F Guru</p>
          <p className="text-3xl font-extrabold text-sky-600 mt-1">{summary.totalJournals}</p>
          <p className="text-[11px] text-slate-400 mt-1">{summary.totalTeachers} guru aktif</p>
        </div>
        <div className="bg-white rounded-3xl border p-5 shadow-sm">
          <p className="text-xs text-slate-500">Catatan Pelanggaran</p>
          <p className="text-3xl font-extrabold text-rose-600 mt-1">{summary.totalViolations}</p>
          <p className="text-[11px] text-slate-400 mt-1">{cancelledViolations.length} dibatalkan (audit)</p>
        </div>
        <div className="bg-white rounded-3xl border p-5 shadow-sm">
          <p className="text-xs text-slate-500">SKL Terdata & 7 Kebiasaan</p>
          <p className="text-3xl font-extrabold text-amber-600 mt-1">{summary.totalSkl}</p>
          <p className="text-[11px] text-slate-400 mt-1">{summary.totalHabitLogs} log kebiasaan</p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "grafik", label: "Grafik Kehadiran & Ekskul" },
          { id: "jurnal", label: "Arsip Jurnal 4F" },
          { id: "tatib", label: "Ketertiban & Audit Batal" },
          { id: "kelulusan", label: "Laporan Kelulusan" },
          { id: "pengumuman", label: "Buat Pengumuman" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap ${
              tab === t.id ? "bg-emerald-600 text-white" : "bg-white border text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "grafik" && (
        <div className="space-y-6">
          {data.appActivity && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border p-5 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase">Keaktifan Guru (7 Hari Terakhir)</p>
                  <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                    {data.appActivity.activeTeachers7d} / {data.appActivity.totalTeachers} Guru
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
                  Jurnal 4F
                </span>
              </div>
              <div className="bg-white rounded-2xl border p-5 shadow-sm flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-500 uppercase">Keaktifan Siswa 7 KAIH (7 Hari)</p>
                  <p className="text-2xl font-extrabold text-sky-700 mt-1">
                    {data.appActivity.activeStudents7d} / {data.appActivity.totalStudents} Siswa
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-sky-50 text-sky-700">
                  7 Kebiasaan
                </span>
              </div>
            </div>
          )}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
              <h2 className="font-bold text-base">Perbandingan Kehadiran &amp; Poin Tatib per Kelas</h2>
              <div className="space-y-3">
                {(classAttendance || []).map((c: any) => (
                  <div key={c.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>
                        Kelas {c.name} ({c.studentCount} siswa) • Rata2 Poin:{" "}
                        <b className="text-slate-800">{c.avgPoints ?? 100}</b>
                      </span>
                      <span className="text-emerald-700">{c.rate}%</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full"
                        style={{ width: `${c.rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-base">Perbandingan Keaktifan & Prestasi Ekskul</h2>
            <div className="space-y-3">
              {(ekskulStats || []).map((e: any) => (
                <div key={e.id} className="p-3.5 rounded-2xl bg-slate-50 border space-y-1.5">
                  <div className="flex justify-between text-sm font-bold">
                    <span>{e.name}</span>
                    <span className="text-emerald-700">
                      {e.memberCount} anggota • {e.sessionCount} sesi • {e.achievementCount} prestasi
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-500 rounded-full"
                      style={{ width: `${Math.min(100, e.sessionCount * 10 + 15)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}

      {tab === "jurnal" && (
        <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-emerald-600" /> Arsip Jurnal 4F Harian Guru
          </h2>
          {journals.map((j: any) => (
            <div key={j.id} className="p-4 rounded-2xl bg-slate-50 border space-y-2 text-sm">
              <div className="flex justify-between">
                <p className="font-bold">
                  {j.teacher.name} — {j.date} ({j.classesSummary})
                </p>
              </div>
              <div className="grid md:grid-cols-2 gap-2 text-xs text-slate-700">
                <p><b>Facts:</b> {j.facts}</p>
                <p><b>Feelings:</b> {j.feelings}</p>
                <p><b>Findings:</b> {j.findings}</p>
                <p><b>Future:</b> {j.future}</p>
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  defaultValue={j.kepsekNote || ""}
                  onChange={(e) => setNoteMap({ ...noteMap, [j.id]: e.target.value })}
                  placeholder="Beri catatan pembinaan opsional..."
                  className="flex-1 border rounded-xl px-3 py-1.5 text-xs bg-white"
                />
                <button
                  onClick={async () => {
                    await fetch("/api/kepsek", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "NOTE_JOURNAL",
                        journalId: j.id,
                        kepsekNote: noteMap[j.id] || "",
                      }),
                    });
                    showToast("Catatan pembinaan dikirim ke guru!");
                    await load();
                  }}
                  className="bg-emerald-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl"
                >
                  Simpan Catatan
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "tatib" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-600" /> Catatan Ketertiban Terbaru
            </h2>
            {violations.map((v: any) => (
              <div key={v.id} className="p-3 rounded-2xl bg-slate-50 border text-sm flex justify-between">
                <div>
                  <p className="font-bold">{v.student?.name} ({v.student?.classroom?.name || "-"})</p>
                  <p className="text-xs text-slate-500">{v.title} • {v.date}</p>
                </div>
                <span className={`font-bold text-xs ${v.pointsDelta > 0 ? "text-emerald-700" : "text-rose-700"}`}>
                  {v.pointsDelta > 0 ? `+${v.pointsDelta}` : v.pointsDelta}
                </span>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base">Jejak Audit Pembatalan Salah Input</h2>
            {cancelledViolations.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada pembatalan catatan.</p>
            ) : (
              cancelledViolations.map((v: any) => (
                <div key={v.id} className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
                  <p className="font-bold text-amber-950">
                    [DIBATALKAN] {v.student?.name} — {v.title}
                  </p>
                  <p className="text-amber-800 mt-0.5">
                    Alasan: {v.cancelReason} • Oleh: {v.cancelledBy}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "kelulusan" && (
        <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-emerald-600" /> Rekap Kelulusan Kelas 9
          </h2>
          {skls.map((s: any) => (
            <div key={s.id} className="p-3.5 rounded-2xl bg-slate-50 border flex justify-between text-sm">
              <div>
                <p className="font-bold">{s.student?.name} ({s.student?.classroom?.name || "-"})</p>
                <p className="text-xs text-slate-500">Nomor Surat: {s.letterNumber}</p>
              </div>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 h-fit">
                {s.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === "pengumuman" && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await fetch("/api/kepsek", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "CREATE_ANNOUNCEMENT", ...ann }),
            });
            setAnn({ title: "", content: "", targetAudience: "SEMUA" });
            showToast("Pengumuman resmi Kepala Sekolah diterbitkan!");
          }}
          className="bg-white rounded-3xl border p-6 shadow-sm space-y-3 max-w-xl"
        >
          <h2 className="font-bold text-base flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-emerald-600" /> Terbitkan Pengumuman Sekolah
          </h2>
          <input
            required
            placeholder="Judul Pengumuman..."
            value={ann.title}
            onChange={(e) => setAnn({ ...ann, title: e.target.value })}
            className="w-full border rounded-xl px-3 py-2 text-sm"
          />
          <select
            value={ann.targetAudience}
            onChange={(e) => setAnn({ ...ann, targetAudience: e.target.value })}
            className="w-full border rounded-xl px-3 py-2 text-sm"
          >
            <option value="SEMUA">Semua Pengguna</option>
            <option value="GURU">Khusus Guru & Staf</option>
            <option value="KELAS_7">Khusus Kelas 7</option>
            <option value="KELAS_8">Khusus Kelas 8</option>
            <option value="KELAS_9">Khusus Kelas 9</option>
          </select>
          <textarea
            required
            rows={4}
            placeholder="Isi pengumuman..."
            value={ann.content}
            onChange={(e) => setAnn({ ...ann, content: e.target.value })}
            className="w-full border rounded-xl px-3 py-2 text-sm"
          />
          <button type="submit" className="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
            Terbitkan Pengumuman
          </button>
        </form>
      )}
    </div>
  );
}
