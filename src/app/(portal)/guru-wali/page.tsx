"use client";

import { useEffect, useState } from "react";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import {
  Home,
  Users,
  FileSpreadsheet,
  FileDown,
  CheckCircle2,
  AlertTriangle,
  Megaphone,
  Send,
  BarChart3,
  MessageSquarePlus,
} from "lucide-react";
import { HABIT_7_ITEMS } from "@/lib/constants";
import { MobileBottomNav } from "@/components/MobileBottomNav";

const WEEKLY_NOTE_CHIPS = [
  "Hebat! Pertahankan konsistensi 7 Kebiasaan baikmu minggu ini.",
  "Ayo tingkatkan kedisiplinan bangun pagi dan tidur lebih awal.",
  "Jangan lupa minta Orang Tua memverifikasi jurnal harianmu ya.",
  "Tetap semangat belajar dan jaga kesehatan serta olahraga rutin.",
];

export default function GuruWaliPage() {
  const [pdfPreview, setPdfPreview] = useState<{ pdfUrl: string; xlsxUrl?: string; title: string } | null>(null);
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"beranda" | "binaan" | "laporan">("beranda");
  const [search, setSearch] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [onlyUnverifiedOrtu, setOnlyUnverifiedOrtu] = useState(false);
  const [weeklyNoteMap, setWeeklyNoteMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState("");
  const [referModal, setReferModal] = useState<any>(null);
  const [referReason, setReferReason] = useState("");
  const [toast, setToast] = useState("");

  async function load() {
    const res = await fetch("/api/guru-wali");
    if (res.status === 401) {
      window.location.href = "/";
      return;
    }
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3500);
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat portal Guru Wali...</div>;

  const mentees: any[] = data.mentees || [];
  const warnTh = data.settings?.tatibWarnThreshold ?? 80;

  const priorityCount = mentees.filter((m) => m.isLowPriority).length;
  const academicOrPointAlert = mentees.filter(
    (m) => m.belowKkmCount > 0 || m.creditPoints <= warnTh
  );
  const totalWeeklyNotes = mentees.reduce((a, m) => a + (m.habitWeeklyNotes?.length || 0), 0);
  const totalAccLogs = mentees.reduce((a, m) => a + (m.accLogsCount || 0), 0);

  const displayed = mentees.filter((m) => {
    const matchSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) || m.nis.includes(search);
    const hasUnverified = m.habit7Logs.some((l: any) => !l.parentVerified);
    return (
      matchSearch &&
      (onlyLow ? m.isLowPriority : true) &&
      (onlyUnverifiedOrtu ? hasUnverified || m.habit7Logs.length === 0 : true)
    );
  });

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Header & Navigasi Tab Desktop */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Bimbingan 7 Kebiasaan & Pendampingan (Guru Wali)
          </h1>
          <p className="text-xs text-slate-500">
            Pendampingan karakter, akademik, & ketertiban siswa binaan (Permendikdasmen 11/2025).
          </p>
        </div>
        <div className="hidden md:flex items-center gap-1.5">
          {[
            { id: "beranda", label: "Beranda", icon: Home },
            { id: "binaan", label: `Siswa Binaan (${mentees.length})`, icon: Users },
            { id: "laporan", label: "Laporan 2 JP", icon: FileSpreadsheet },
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
      </div>

      {/* TAB 1: BERANDA GURU WALI */}
      {tab === "beranda" && (
        <div className="space-y-4">
          {/* 4 Kartu Ringkasan */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
              <p className="text-xs font-semibold text-slate-500">Total Siswa Binaan</p>
              <p className="text-2xl font-extrabold text-slate-900">{mentees.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <p className="text-xs font-semibold text-amber-800">Prioritas Pembinaan</p>
              <p className="text-2xl font-extrabold text-amber-900">{priorityCount}</p>
            </div>
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
              <p className="text-xs font-semibold text-rose-800">Nilai &lt; KKM / Poin Rendah</p>
              <p className="text-2xl font-extrabold text-rose-900">{academicOrPointAlert.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-xs font-semibold text-emerald-800">Catatan & ACC Binaan</p>
              <p className="text-2xl font-extrabold text-emerald-900">
                {totalWeeklyNotes + totalAccLogs}
              </p>
            </div>
          </div>

          {/* Tombol Pintas Cepat */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                setOnlyLow(false);
                setOnlyUnverifiedOrtu(false);
                setTab("binaan");
              }}
              className="p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-left shadow-sm transition"
            >
              <Users className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-sm">Semua Siswa Binaan ({mentees.length})</p>
              <p className="text-xs text-emerald-100">
                Lihat &amp; ACC jurnal 7 Kebiasaan terbaru siswa
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                setOnlyLow(true);
                setTab("binaan");
              }}
              className="p-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-left shadow-sm transition"
            >
              <AlertTriangle className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-sm">Lihat Siswa Prioritas ({priorityCount})</p>
              <p className="text-xs text-amber-100">
                Siswa yang jarang mengisi 7 Kebiasaan & perlu ACC / catatan
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTab("laporan")}
              className="p-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-left shadow-sm transition"
            >
              <FileDown className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-sm">Unduh Laporan Beban Kerja 2 JP</p>
              <p className="text-xs text-slate-300">Rekap bukti pendampingan (.XLSX / .PDF)</p>
            </button>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* Grafik Keaktifan 7 Kebiasaan Binaan */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-emerald-600" /> Grafik Keaktifan 7 Kebiasaan Binaan
              </h3>
              {mentees.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada siswa binaan yang diplot.</p>
              ) : (
                <div className="space-y-2 text-xs max-h-60 overflow-y-auto pr-1">
                  {mentees.map((m) => (
                    <div key={m.id} className="flex items-center gap-2">
                      <span className="w-28 font-semibold text-slate-700 truncate">{m.name}</span>
                      <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            m.habitPct >= 80
                              ? "bg-emerald-500"
                              : m.habitPct >= 55
                              ? "bg-sky-500"
                              : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.max(m.habitPct, 4)}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-bold">{m.habitPct}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Ringkasan Akademik & Ketertiban Siswa Binaan */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-sm sm:text-base">
                Perhatian Akademik & Ketertiban ({academicOrPointAlert.length})
              </h3>
              {academicOrPointAlert.length === 0 ? (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  Seluruh siswa binaan tuntas nilai terbit dan memiliki poin ketertiban baik.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {academicOrPointAlert.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 flex justify-between items-center gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {m.name} ({m.classroom?.name || "-"})
                        </p>
                        <p className="text-slate-600">
                          Nilai &lt; KKM: <b>{m.belowKkmCount}</b> • Poin Ketertiban:{" "}
                          <b>{m.creditPoints}</b>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setReferReason("");
                          setReferModal(m);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white font-bold shrink-0"
                      >
                        Rujuk BK/Wali
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Pengumuman Sekolah */}
          {(data.announcements || []).length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-amber-500" /> Pengumuman Sekolah Terbaru
              </h3>
              {(data.announcements || []).map((a: any) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <p className="font-bold text-sm text-slate-900">{a.title}</p>
                  <p className="text-slate-600 mt-0.5">{a.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DAFTAR SISWA BINAAN */}
      {tab === "binaan" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama / NIS..."
                className="border rounded-xl px-3 py-2 text-xs w-44"
              />
              <label className="flex items-center gap-2 text-xs font-semibold bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyLow}
                  onChange={(e) => setOnlyLow(e.target.checked)}
                />
                Hanya Prioritas
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold bg-sky-50 border border-sky-200 px-3 py-2 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyUnverifiedOrtu}
                  onChange={(e) => setOnlyUnverifiedOrtu(e.target.checked)}
                />
                Belum Verifikasi Ortu
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/guru-wali", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "FEEDBACK_ALL_BULK" }),
                  });
                  const d = await res.json();
                  if (res.ok) {
                    showToast(`${d.count || 0} jurnal siswa berhasil di-ACC sekaligus!`);
                    await load();
                  }
                }}
                className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                ACC Semua Binaan
              </button>
              <a
                href="/api/guru-wali/export?format=xlsx"
                className="bg-emerald-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                Laporan .XLSX
              </a>
              <button
                type="button"
                onClick={() =>
                  setPdfPreview({
                    pdfUrl: "/api/guru-wali/export?format=pdf",
                    xlsxUrl: "/api/guru-wali/export?format=xlsx",
                    title: "Pratinjau Laporan 7 Kebiasaan Guru Wali",
                  })
                }
                className="bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                Preview & Cetak .PDF
              </button>
            </div>
          </div>

          <div className="grid gap-4">
            {displayed.map((st) => (
              <div
                key={st.id}
                className={`rounded-2xl border p-5 shadow-sm space-y-4 ${
                  st.isLowPriority ? "bg-amber-50/40 border-amber-300" : "bg-white border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-base text-slate-900">{st.name}</h2>
                      {st.isLowPriority && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          Prioritas Pembinaan
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      NIS: {st.nis} • Kelas {st.classroom?.name || "-"} • Poin Ketertiban:{" "}
                      <b>{st.creditPoints}</b> • Nilai &lt; KKM: <b>{st.belowKkmCount}</b>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                      Keaktifan: {st.habitPct}% ({st.habitPredicate})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReferReason("");
                        setReferModal(st);
                      }}
                      className="text-xs font-bold px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 flex items-center gap-1"
                    >
                      <Send className="h-3 w-3" /> Rujuk BK / Wali Kelas
                    </button>
                  </div>
                </div>

                {/* Chip Kalimat Cepat & Catatan Mingguan */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKLY_NOTE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setWeeklyNoteMap({ ...weeklyNoteMap, [st.id]: chip })}
                        className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-left"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={weeklyNoteMap[st.id] || ""}
                      onChange={(e) =>
                        setWeeklyNoteMap({ ...weeklyNoteMap, [st.id]: e.target.value })
                      }
                      placeholder="Tulis catatan bimbingan mingguan untuk siswa ini..."
                      className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2 text-sm bg-white"
                    />
                    <button
                      type="button"
                      disabled={savingId === `note-${st.id}` || !weeklyNoteMap[st.id]}
                      onClick={async () => {
                        if (!weeklyNoteMap[st.id]) return;
                        setSavingId(`note-${st.id}`);
                        await fetch("/api/guru-wali", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "WEEKLY_NOTE",
                            studentId: st.id,
                            note: weeklyNoteMap[st.id],
                          }),
                        });
                        setSavingId("");
                        setWeeklyNoteMap({ ...weeklyNoteMap, [st.id]: "" });
                        showToast("Catatan bimbingan mingguan disimpan!");
                        await load();
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl shrink-0"
                    >
                      Kirim Catatan Mingguan
                    </button>
                  </div>
                </div>

                {/* Jurnal Harian + Tombol ACC Cepat */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Jurnal 7 Kebiasaan Terbaru:</p>
                  {st.habit7Logs.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada pengisian jurnal 7 Kebiasaan.</p>
                  ) : (
                    st.habit7Logs.slice(0, 3).map((log: any) => {
                      const done = HABIT_7_ITEMS.filter((i) => log[i.key]).length;
                      return (
                        <div
                          key={log.id}
                          className="p-3 rounded-xl bg-white border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div>
                            <span>
                              <b>{log.date}</b>: {done}/7 Kebiasaan{" "}
                              {log.notes ? `• "${log.notes}"` : ""}
                            </span>
                            <span
                              className={`ml-2 font-bold ${
                                log.parentVerified ? "text-emerald-700" : "text-amber-700"
                              }`}
                            >
                              ({log.parentVerified ? "Terverifikasi Ortu" : "Belum Verifikasi Ortu"})
                            </span>
                          </div>
                          {log.teacherFeedback ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg shrink-0">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Sudah Di-ACC
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={savingId === `acc-${log.id}`}
                              onClick={async () => {
                                setSavingId(`acc-${log.id}`);
                                await fetch("/api/guru-wali", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "FEEDBACK_DAILY",
                                    logId: log.id,
                                  }),
                                });
                                setSavingId("");
                                showToast(`Jurnal ${st.name} tanggal ${log.date} berhasil di-ACC!`);
                                await load();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold shrink-0"
                            >
                              ACC Cepat
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Riwayat Catatan Bimbingan Mingguan */}
                {st.habitWeeklyNotes?.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    <p className="text-xs font-bold text-slate-600 flex items-center gap-1">
                      <MessageSquarePlus className="h-3.5 w-3.5 text-emerald-600" />
                      Riwayat Catatan Mingguan Terkirim:
                    </p>
                    {st.habitWeeklyNotes.slice(0, 3).map((wn: any) => (
                      <p key={wn.id} className="text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg">
                        <b>{wn.weekLabel}:</b> {wn.note}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LAPORAN BEBAN KERJA 2 JP */}
      {tab === "laporan" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base text-slate-900">
                Rekap Bukti Pendampingan Guru Wali (Setara 2 JP/Minggu)
              </h2>
              <p className="text-xs text-slate-500">
                Sesuai Permendikdasmen No. 11 Tahun 2025. Unduh rekap untuk arsip e-Kinerja / sekolah.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/api/guru-wali/export?format=xlsx"
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
              >
                <FileSpreadsheet className="h-4 w-4" /> Unduh Laporan (.XLSX)
              </a>
              <button
                type="button"
                onClick={() =>
                  setPdfPreview({
                    pdfUrl: "/api/guru-wali/export?format=pdf",
                    xlsxUrl: "/api/guru-wali/export?format=xlsx",
                    title: "Pratinjau Laporan 7 Kebiasaan Guru Wali",
                  })
                }
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1.5"
              >
                <FileDown className="h-4 w-4" /> Preview & Cetak (.PDF)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl bg-slate-50 border">
              <p className="text-xs text-slate-500">Siswa Binaan</p>
              <p className="text-xl font-extrabold text-slate-900">{mentees.length}</p>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-xs text-emerald-700">Catatan Mingguan</p>
              <p className="text-xl font-extrabold text-emerald-900">{totalWeeklyNotes}</p>
            </div>
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
              <p className="text-xs text-sky-700">Jurnal Harian Di-ACC</p>
              <p className="text-xl font-extrabold text-sky-900">{totalAccLogs}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-slate-100 text-left">
                <tr>
                  <th className="p-2.5 border">Nama Siswa</th>
                  <th className="p-2.5 border">Kelas</th>
                  <th className="p-2.5 border text-center">Keaktifan</th>
                  <th className="p-2.5 border text-center">Catatan Mingguan</th>
                  <th className="p-2.5 border text-center">Jurnal Di-ACC</th>
                </tr>
              </thead>
              <tbody>
                {mentees.map((m) => (
                  <tr key={m.id} className="border-b">
                    <td className="p-2.5 border font-bold">{m.name}</td>
                    <td className="p-2.5 border">{m.classroom?.name || "-"}</td>
                    <td className="p-2.5 border text-center font-semibold">
                      {m.habitPct}% ({m.habitPredicate})
                    </td>
                    <td className="p-2.5 border text-center">{m.habitWeeklyNotes?.length || 0}</td>
                    <td className="p-2.5 border text-center">{m.accLogsCount || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL RUJUK KE BK / WALI KELAS */}
      {referModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/guru-wali", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "REFER_TO_BK_OR_HOMEROOM",
                  studentId: referModal.id,
                  reason: referReason,
                }),
              });
              setReferModal(null);
              showToast(`Rujukan untuk ${referModal.name} dikirim ke Wali Kelas & Guru BK!`);
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3"
          >
            <h3 className="font-bold text-base">
              Rujuk ke Wali Kelas & Guru BK — {referModal.name}
            </h3>
            <textarea
              required
              rows={3}
              value={referReason}
              onChange={(e) => setReferReason(e.target.value)}
              placeholder="Tuliskan hal yang perlu ditindaklanjuti (akademik, kehadiran, atau karakter)..."
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReferModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-rose-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Kirim Rujukan
              </button>
            </div>
          </form>
        </div>
      )}

      <MobileBottomNav
        activeId={tab}
        onChange={(id) => setTab(id as any)}
        items={[
          { id: "beranda", label: "Beranda", icon: Home },
          { id: "binaan", label: "Siswa Binaan", icon: Users },
          { id: "laporan", label: "Laporan 2 JP", icon: FileSpreadsheet },
        ]}
      />
      <PdfPreviewModal
        pdfUrl={pdfPreview?.pdfUrl || null}
        xlsxUrl={pdfPreview?.xlsxUrl}
        title={pdfPreview?.title}
        onClose={() => setPdfPreview(null)}
      />
    </div>
  );
}
