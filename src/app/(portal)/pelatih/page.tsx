"use client";

import { useEffect, useState } from "react";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import { TemplateImportBar } from "@/components/TemplateImportBar";
import {
  Trophy,
  Camera,
  FileDown,
  Sparkles,
  Megaphone,
  Award,
  Phone,
  AlertTriangle,
  Search,
} from "lucide-react";
import { QrScannerModal } from "@/components/QrScannerModal";
import { todayWib } from "@/lib/date";

const MATERI_CHIPS = [
  "Latihan Rutin",
  "Teknik Dasar",
  "Latihan Fisik & Pemanasan",
  "Simulasi / Sparring",
  "Persiapan Lomba",
];

export default function PelatihPage() {
  const [pdfPreview, setPdfPreview] = useState<{ pdfUrl: string; xlsxUrl?: string; title: string } | null>(null);
  const [ekskuls, setEkskuls] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [accessError, setAccessError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [date, setDate] = useState(() => todayWib());
  const [tab, setTab] = useState<"absen" | "antrean" | "predikat" | "prestasi" | "info">("absen");
  const [topic, setTopic] = useState("Latihan Rutin");
  const [isAdditional, setIsAdditional] = useState(false);
  const [isHoliday, setIsHoliday] = useState(false);
  const [attMap, setAttMap] = useState<Record<string, string>>({});
  const [classFilter, setClassFilter] = useState("SEMUA");
  const [nameSearch, setNameSearch] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [toast, setToast] = useState("");

  // Forms
  const [infoForm, setInfoForm] = useState({ title: "", content: "" });
  const [achForm, setAchForm] = useState({
    title: "",
    level: "Kota",
    rank: "Juara 1",
    studentIds: [] as string[],
  });
  const [dispForm, setDispForm] = useState({
    eventName: "",
    startDate: date,
    endDate: date,
    studentIds: [] as string[],
  });
  const [predMap, setPredMap] = useState<Record<string, string>>({});

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3500);
  }

  async function load() {
    try {
      const res = await fetch(`/api/pelatih?date=${date}`);
      if (res.status === 401) {
        window.location.href = "/";
        return;
      }
      if (!res.ok) {
        setAccessError("Peran aktif Anda saat ini tidak memiliki akses ke Portal Pelatih Ekskul.");
        return;
      }
      const json = await res.json();
      setEkskuls(json.extracurriculars || []);
      if (!selectedId && json.extracurriculars?.length > 0) {
        setSelectedId(json.extracurriculars[0].id);
      }
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    load();
  }, [date]);

  const active = ekskuls.find((e) => e.id === selectedId) || ekskuls[0];

  useEffect(() => {
    if (!active) return;
    const initAtt: Record<string, string> = {};
    const initPred: Record<string, string> = {};
    active.members
      .filter((m: any) => m.status === "AKTIF")
      .forEach((m: any) => {
        const existing = active.attendances.find(
          (a: any) => a.studentId === m.studentId && a.date === date
        );
        const kbmExc = active.kbmExcusedMap?.[m.studentId];
        initAtt[m.studentId] = existing?.status || kbmExc || "HADIR";
        initPred[m.id] = m.finalPredicate || m.suggestedPredicate || "Baik";
      });
    setAttMap(initAtt);
    setPredMap(initPred);
  }, [selectedId, date, ekskuls]);

  if (!loaded) {
    return <div className="p-8 text-slate-500 text-sm">Memuat portal Pelatih Ekskul...</div>;
  }

  if (accessError) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-rose-600 font-bold">
        {accessError}
      </div>
    );
  }

  if (!active || ekskuls.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2">
        <p className="font-bold text-base text-slate-900">
          Belum Ada Ekstrakurikuler yang Anda Ampu
        </p>
        <p className="text-xs text-slate-500">
          Hubungi Administrator atau Koordinator Ekskul untuk menugaskan Anda sebagai pembina/pelatih ekstrakurikuler.
        </p>
      </div>
    );
  }

  const activeMembers = (active?.members || []).filter((m: any) => m.status === "AKTIF");
  const queueMembers = (active?.members || []).filter((m: any) =>
    ["WAITING_LIST", "SELEKSI"].includes(m.status)
  );
  const avgPct =
    activeMembers.length > 0
      ? Math.round(
          activeMembers.reduce((a: number, b: any) => a + b.attendancePct, 0) /
            activeMembers.length
        )
      : 100;

  const todayRecorded = active?.sessions?.some((s: any) => s.date === date);
  const classNames = Array.from(
    new Set(activeMembers.map((m: any) => m.student.classroom?.name || "-"))
  ) as string[];

  const filteredMembers = activeMembers.filter((m: any) => {
    const matchCls =
      classFilter === "SEMUA" || (m.student.classroom?.name || "-") === classFilter;
    const matchName = m.student.name.toLowerCase().includes(nameSearch.toLowerCase());
    return matchCls && matchName;
  });

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Header + 3 Kartu Ringkas */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Portal Pelatih Ekstrakurikuler
            </h1>
            <p className="text-xs text-slate-500">
              {active?.name} • {active?.scheduleDay}, {active?.scheduleTime} • {active?.location}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="border rounded-xl px-3 py-2 text-sm font-semibold bg-slate-50"
            >
              {ekskuls.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="border rounded-xl px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* 3 Kartu Ringkas */}
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <p className="text-[11px] font-semibold text-emerald-700">Anggota Aktif</p>
            <p className="text-xl font-extrabold text-emerald-900">{activeMembers.length}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200">
            <p className="text-[11px] font-semibold text-sky-700">Rata-rata Hadir</p>
            <p className="text-xl font-extrabold text-sky-900">{avgPct}%</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <p className="text-[11px] font-semibold text-amber-700">Antrean / Seleksi</p>
            <p className="text-xl font-extrabold text-amber-900">{queueMembers.length}</p>
          </div>
        </div>

        {!todayRecorded && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
            Pengingat: Sesi latihan tanggal {date} belum disimpan absensinya.
          </div>
        )}

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: "absen", label: "Absensi Lapangan" },
            { id: "antrean", label: `Antrean (${queueMembers.length})` },
            { id: "predikat", label: "Predikat Rapor" },
            { id: "prestasi", label: "Prestasi & Dispensasi" },
            { id: "info", label: "Papan Info Latihan" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap ${
                tab === t.id ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: ABSENSI LAPANGAN */}
      {tab === "absen" && active && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setScanOpen(true)}
                className="flex items-center gap-1.5 bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl"
              >
                <Camera className="h-4 w-4" /> Scan QR Beruntun
              </button>
              <button
                type="button"
                onClick={() =>
                  setPdfPreview({
                    pdfUrl: `/api/pelatih/export?extracurricularId=${active.id}&format=pdf`,
                    xlsxUrl: `/api/pelatih/export?extracurricularId=${active.id}&format=xlsx`,
                    title: `Pratinjau Presensi Ekskul ${active.name}`,
                  })
                }
                className="flex items-center gap-1.5 bg-rose-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                <FileDown className="h-4 w-4" /> Preview & Cetak PDF
              </button>
              <a
                href={`/api/pelatih/export?extracurricularId=${active.id}&format=xlsx`}
                className="flex items-center gap-1.5 bg-emerald-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                Unduh .XLSX
              </a>
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={isAdditional}
                  onChange={(e) => setIsAdditional(e.target.checked)}
                />
                Latihan Tambahan / Lomba
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-amber-700">
                <input
                  type="checkbox"
                  checked={isHoliday}
                  onChange={(e) => setIsHoliday(e.target.checked)}
                />
                Libur / Tidak Ada Latihan
              </label>
            </div>
          </div>

          {!isHoliday && (
            <>
              <div className="p-3.5 rounded-2xl bg-slate-50 border space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {MATERI_CHIPS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTopic(c)}
                      className="text-xs bg-white border px-2.5 py-1 rounded-full hover:bg-emerald-50"
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Materi / Kegiatan Latihan Hari Ini..."
                  className="w-full border rounded-xl px-3 py-2 text-sm bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="border rounded-xl px-3 py-1.5 text-sm"
                >
                  <option value="SEMUA">Semua Kelas</option>
                  {classNames.map((cn) => (
                    <option key={cn} value={cn}>
                      Kelas {cn}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, string> = {};
                    activeMembers.forEach((m: any) => {
                      next[m.studentId] = active.kbmExcusedMap?.[m.studentId] || "HADIR";
                    });
                    setAttMap(next);
                    showToast("Semua anggota ditandai HADIR.");
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shrink-0"
                >
                  Semua Hadir
                </button>
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={nameSearch}
                    onChange={(e) => setNameSearch(e.target.value)}
                    placeholder="Cari nama siswa..."
                    className="w-full pl-9 pr-3 py-1.5 border rounded-xl text-sm"
                  />
                </div>
              </div>

              {!isHoliday && activeMembers.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, string> = { ...attMap };
                      activeMembers.forEach((m: any) => {
                        next[m.studentId] = "HADIR";
                      });
                      setAttMap(next);
                      showToast("Semua anggota ditandai HADIR.");
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs hover:bg-emerald-100"
                  >
                    ✓ Tandai Semua Hadir
                  </button>
                </div>
              )}

              <div className="divide-y divide-slate-100">
                {filteredMembers.map((m: any) => {
                  const pctColor =
                    m.consecutiveAlpa3 || m.attendancePct < 60
                      ? "bg-rose-100 text-rose-800"
                      : m.attendancePct < 80
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800";
                  const kbmExc = active.kbmExcusedMap?.[m.studentId];

                  return (
                    <div
                      key={m.id}
                      className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-sm">{m.student.name}</p>
                          <span className="text-xs text-slate-500">
                            ({m.student.classroom?.name || "-"})
                          </span>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${pctColor}`}>
                            {m.attendancePct}%
                          </span>
                          {m.consecutiveAlpa3 && (
                            <span className="text-[11px] font-bold text-rose-700 flex items-center gap-0.5">
                              <AlertTriangle className="h-3.5 w-3.5" /> Alpa 3x!
                            </span>
                          )}
                          {kbmExc && (
                            <span className="text-[10px] bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full font-semibold">
                              Auto {kbmExc} dari KBM
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                          <Phone className="h-3 w-3" /> Darurat: Wali Kelas (
                          {m.student.classroom?.homeroomTeacher?.phone || "-"}) • Koordinator (
                          {active.koordinatorContact?.phone || "-"})
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {["HADIR", "SAKIT", "IZIN", "ALPA"].map((st) => (
                          <button
                            key={st}
                            onClick={() => setAttMap({ ...attMap, [m.studentId]: st })}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                              attMap[m.studentId] === st
                                ? st === "HADIR"
                                  ? "bg-emerald-600 text-white border-emerald-600"
                                  : "bg-amber-500 text-white border-amber-500"
                                : "bg-white text-slate-600 border-slate-300"
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <button
            onClick={async () => {
              const records = activeMembers.map((m: any) => ({
                studentId: m.studentId,
                status: attMap[m.studentId] || "HADIR",
              }));
              const res = await fetch("/api/pelatih", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "SAVE_ATTENDANCE",
                  extracurricularId: active.id,
                  date,
                  topic,
                  isAdditional,
                  isHoliday,
                  records,
                }),
              });
              const d = await res.json().catch(() => ({}));
              if (!res.ok) {
                showToast(d.error || "Gagal menyimpan absensi.");
                return;
              }
              showToast(
                isHoliday
                  ? "Tanggal ditandai Libur Latihan."
                  : "Absensi & kehadiran Pelatih berhasil disimpan!"
              );
              await load();
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-xl text-sm"
          >
            Simpan Absensi Latihan
          </button>

          {(active.sessions || []).length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Riwayat Sesi &amp; Materi Latihan
              </p>
              <div className="grid sm:grid-cols-2 gap-2">
                {active.sessions.slice(0, 8).map((s: any) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-xl bg-slate-50 border text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{s.topic || "Latihan Rutin"}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.date}
                        {s.isAdditional ? " • Tambahan" : ""}
                        {s.isHoliday ? " • Libur" : ""}
                        {s.recordedByCoordinator ? " • Diisi Koordinator" : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ANTREAN WAITING LIST / SELEKSI */}
      {tab === "antrean" && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <TemplateImportBar
            type="ekskul"
            label={`Import Anggota Massal ke ${active.name} (Excel / CSV):`}
            onParsedRows={async (parsed) => {
              const rows = parsed.map(([nis, name]) => ({ nis, name }));
              const res = await fetch("/api/pelatih", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "IMPORT_MEMBERS_BULK",
                  extracurricularId: active.id,
                  rows,
                }),
              });
              const d = await res.json();
              if (res.ok) {
                showToast(`${d.count || 0} anggota berhasil diimpor ke ${active.name}!`);
                await load();
              }
            }}
          />
          <h2 className="font-bold text-base">Daftar Tunggu & Seleksi Peserta</h2>
          {queueMembers.length === 0 ? (
            <p className="text-sm text-slate-400">Tidak ada antrean peserta baru.</p>
          ) : (
            queueMembers.map((m: any) => (
              <div
                key={m.id}
                className="p-4 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-sm">
                    {m.student.name} ({m.student.classroom?.name || "-"})
                  </p>
                  <p className="text-xs text-slate-500">Status: {m.status}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={async () => {
                      await fetch("/api/pelatih", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "PROCESS_QUEUE",
                          memberId: m.id,
                          approve: true,
                        }),
                      });
                      showToast(`${m.student.name} diterima!`);
                      await load();
                    }}
                    className="bg-emerald-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl"
                  >
                    Terima
                  </button>
                  <button
                    onClick={async () => {
                      const reason = prompt("Alasan penolakan singkat:") || "Kuota terpenuhi";
                      await fetch("/api/pelatih", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "PROCESS_QUEUE",
                          memberId: m.id,
                          approve: false,
                          reason,
                        }),
                      });
                      showToast("Pendaftar ditolak & diberi notifikasi.");
                      await load();
                    }}
                    className="bg-rose-600 text-white text-xs font-bold px-3.5 py-1.5 rounded-xl"
                  >
                    Tolak
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: PREDIKAT RAPOR MASSAL */}
      {tab === "predikat" && active && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-base">Predikat Rapor Ekskul (Mengalir ke Wali Kelas)</h2>
            <button
              onClick={() => {
                const next: Record<string, string> = {};
                activeMembers.forEach((m: any) => {
                  next[m.id] = m.suggestedPredicate;
                });
                setPredMap(next);
                showToast("Saran predikat otomatis diterapkan ke semua siswa!");
              }}
              className="flex items-center gap-1.5 bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl"
            >
              <Sparkles className="h-4 w-4" /> Terapkan Saran Predikat ke Semua
            </button>
          </div>

          <div className="space-y-2">
            {activeMembers.map((m: any) => (
              <div
                key={m.id}
                className="p-3 rounded-2xl bg-slate-50 border flex items-center justify-between"
              >
                <div>
                  <p className="font-bold text-sm">{m.student.name}</p>
                  <p className="text-xs text-slate-500">
                    Kehadiran: {m.attendancePct}% • Saran: {m.suggestedPredicate}
                  </p>
                </div>
                <select
                  value={predMap[m.id] || "Baik"}
                  onChange={(e) => setPredMap({ ...predMap, [m.id]: e.target.value })}
                  className="border rounded-xl px-3 py-1.5 text-sm bg-white font-semibold"
                >
                  <option value="Sangat Baik">Sangat Baik</option>
                  <option value="Baik">Baik</option>
                  <option value="Cukup">Cukup</option>
                </select>
              </div>
            ))}
          </div>

          <button
            onClick={async () => {
              const items = activeMembers.map((m: any) => ({
                memberId: m.id,
                finalPredicate: predMap[m.id] || "Baik",
              }));
              await fetch("/api/pelatih", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "SAVE_PREDICATES_BULK", items }),
              });
              showToast("Semua predikat rapor ekskul disimpan!");
              await load();
            }}
            className="bg-emerald-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm"
          >
            Simpan Semua Predikat
          </button>
        </div>
      )}

      {/* TAB 4: PRESTASI BEREGU & DISPENSASI LOMBA */}
      {tab === "prestasi" && active && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/pelatih", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "ADD_ACHIEVEMENT",
                  extracurricularId: active.id,
                  ...achForm,
                }),
              });
              setAchForm({ title: "", level: "Kota", rank: "Juara 1", studentIds: [] });
              showToast("Prestasi diajukan (menunggu persetujuan Koordinator Ekskul).");
              await load();
            }}
            className="bg-white rounded-3xl border p-6 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-base flex items-center gap-2">
              <Award className="h-4 w-4 text-amber-500" /> Catat Prestasi / Kejuaraan (Tim/Individu)
            </h2>
            <input
              required
              placeholder="Nama Lomba / Kejuaraan..."
              value={achForm.title}
              onChange={(e) => setAchForm({ ...achForm, title: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={achForm.level}
                onChange={(e) => setAchForm({ ...achForm, level: e.target.value })}
                className="border rounded-xl px-3 py-2 text-sm"
              >
                {["Sekolah", "Kecamatan", "Kota", "Provinsi", "Nasional"].map((lv) => (
                  <option key={lv} value={lv}>
                    Tingkat {lv}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Peringkat (cth: Juara 1)"
                value={achForm.rank}
                onChange={(e) => setAchForm({ ...achForm, rank: e.target.value })}
                className="border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="max-h-36 overflow-y-auto border rounded-xl p-2 space-y-1">
              {activeMembers.map((m: any) => (
                <label key={m.studentId} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={achForm.studentIds.includes(m.studentId)}
                    onChange={(e) =>
                      setAchForm({
                        ...achForm,
                        studentIds: e.target.checked
                          ? [...achForm.studentIds, m.studentId]
                          : achForm.studentIds.filter((x) => x !== m.studentId),
                      })
                    }
                  />
                  <span>{m.student.name}</span>
                </label>
              ))}
            </div>
            <button type="submit" className="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
              Ajukan Prestasi
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/pelatih", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "REQUEST_DISPENSASI",
                  extracurricularId: active.id,
                  ...dispForm,
                }),
              });
              setDispForm({ ...dispForm, eventName: "", studentIds: [] });
              showToast("Dispensasi Lomba diajukan ke Koordinator Ekskul!");
            }}
            className="bg-white rounded-3xl border p-6 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-base">Ajukan Dispensasi Lomba (Jam KBM)</h2>
            <input
              required
              placeholder="Nama Kejuaraan / Kegiatan..."
              value={dispForm.eventName}
              onChange={(e) => setDispForm({ ...dispForm, eventName: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={dispForm.startDate}
                onChange={(e) => setDispForm({ ...dispForm, startDate: e.target.value })}
                className="border rounded-xl px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={dispForm.endDate}
                onChange={(e) => setDispForm({ ...dispForm, endDate: e.target.value })}
                className="border rounded-xl px-3 py-2 text-sm"
              />
            </div>
            <div className="max-h-36 overflow-y-auto border rounded-xl p-2 space-y-1">
              {activeMembers.map((m: any) => (
                <label key={m.studentId} className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dispForm.studentIds.includes(m.studentId)}
                    onChange={(e) =>
                      setDispForm({
                        ...dispForm,
                        studentIds: e.target.checked
                          ? [...dispForm.studentIds, m.studentId]
                          : dispForm.studentIds.filter((x) => x !== m.studentId),
                      })
                    }
                  />
                  <span>{m.student.name}</span>
                </label>
              ))}
            </div>
            <button type="submit" className="bg-slate-900 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
              Ajukan Dispensasi
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: PAPAN INFO LATIHAN */}
      {tab === "info" && active && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/pelatih", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "POST_INFO",
                  extracurricularId: active.id,
                  ...infoForm,
                }),
              });
              setInfoForm({ title: "", content: "" });
              showToast("Info latihan diterbitkan & dikirim ke notifikasi anggota!");
              await load();
            }}
            className="bg-white rounded-3xl border p-6 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-base flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-600" /> Kirim Info Latihan Anggota
            </h2>
            <input
              required
              placeholder="Judul Info (cth: Pindah Lokasi Latihan)"
              value={infoForm.title}
              onChange={(e) => setInfoForm({ ...infoForm, title: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Isi pengumuman untuk anggota ekskul..."
              value={infoForm.content}
              onChange={(e) => setInfoForm({ ...infoForm, content: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <button type="submit" className="bg-emerald-600 text-white font-bold px-5 py-2.5 rounded-xl text-sm">
              Kirim Info & Notifikasi
            </button>
          </form>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-2.5">
            <h2 className="font-bold text-base">Riwayat Papan Info</h2>
            {active.infoBoards.map((ib: any) => (
              <div key={ib.id} className="p-3.5 rounded-2xl bg-slate-50 border text-sm">
                <p className="font-bold">{ib.title}</p>
                <p className="text-xs text-slate-600 mt-1">{ib.content}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <QrScannerModal
        open={scanOpen}
        continuous={true}
        onClose={() => setScanOpen(false)}
        onScan={(code) => {
          const found = activeMembers.find((m: any) => m.student.qrToken === code.trim());
          if (found) {
            setAttMap((prev) => ({ ...prev, [found.studentId]: "HADIR" }));
            showToast(`Hadir: ${found.student.name}`);
          } else {
            showToast("Siswa bukan anggota aktif ekskul ini.");
          }
        }}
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
