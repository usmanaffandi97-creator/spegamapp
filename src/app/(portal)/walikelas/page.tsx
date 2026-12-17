"use client";

import { useEffect, useState } from "react";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import {
  CheckCircle2,
  KeyRound,
  Copy,
  Clock,
  Award,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  FileDown,
  FileSpreadsheet,
  MessageCircle,
  CheckCheck,
  Home,
  Users,
  Megaphone,
  BarChart3,
} from "lucide-react";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { downloadRaporDigitalPdf, formatWaNumber } from "@/lib/raporPdf";

const HOMEROOM_NOTE_CHIPS = [
  "Pertahankan prestasi, sikap santun, dan semangat belajarnya.",
  "Tingkatkan kedisiplinan kehadiran dan ketepatan waktu di semester depan.",
  "Aktif dan mampu bekerja sama dengan baik bersama teman di kelas.",
  "Perlu pendampingan belajar lebih rutin di rumah bersama orang tua.",
];

export default function WaliKelasPage() {
  const [pdfPreview, setPdfPreview] = useState<{ pdfUrl: string; xlsxUrl?: string; title: string } | null>(null);
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"beranda" | "siswa">("beranda");
  const [accessError, setAccessError] = useState("");
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [onlyUnvalidated, setOnlyUnvalidated] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string>("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<{ type: string; student?: any }>({ type: "" });
  const [formVal, setFormVal] = useState({
    status: "SAKIT",
    date: "",
    reason: "",
    timeLeft: "10:30",
    extracurricularId: "",
    title: "",
    level: "Kota",
    rank: "Juara 1",
  });

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3500);
  }

  async function load() {
    const res = await fetch("/api/walikelas");
    if (res.status === 401) {
      window.location.href = "/";
      return;
    }
    if (!res.ok) {
      setAccessError("Peran aktif Anda tidak memiliki akses ke Portal Wali Kelas.");
      return;
    }
    const json = await res.json();
    setData(json);
    setFormVal((p) => ({
      ...p,
      date: p.date || json.todayWib || "",
      extracurricularId: p.extracurricularId || json.ekskuls?.[0]?.id || "",
    }));
  }

  useEffect(() => {
    load();
  }, []);

  if (accessError) {
    return (
      <div className="bg-white rounded-3xl border p-8 text-center text-rose-600 font-bold">
        {accessError}
      </div>
    );
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat portal Wali Kelas...</div>;

  const warnTh = data.settings?.tatibWarnThreshold ?? 80;
  const critTh = data.settings?.tatibCriticalThreshold ?? 50;
  const todayStr = data.todayWib || "";

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Header & Navigasi Tab */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Portal Wali Kelas & e-Rapor</h1>
          <p className="text-xs text-slate-500">
            Validasi presensi rapor, catatan perkembangan siswa, rekap ekskul, & poin ketertiban.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden md:flex gap-1.5 mr-2">
            {[
              { id: "beranda", label: "Beranda", icon: Home },
              { id: "siswa", label: "Daftar Siswa", icon: Users },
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
          {tab === "siswa" && (
            <>
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                title="Filter presensi per bulan"
                className="border rounded-xl px-3 py-2 text-xs bg-white"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama / NIS..."
                className="border rounded-xl px-3 py-2 text-xs w-44"
              />
              <label className="flex items-center gap-2 text-xs font-semibold bg-slate-100 px-3.5 py-2 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyUnvalidated}
                  onChange={(e) => setOnlyUnvalidated(e.target.checked)}
                />
                Belum Validasi Presensi Rapor
              </label>
            </>
          )}
        </div>
      </div>

      {/* TAB BERANDA WALI KELAS */}
      {tab === "beranda" && (
        <div className="space-y-4">
          {(data.classrooms || []).map((cls: any) => {
            const allStudents = cls.students || [];
            const unvalidatedStudents = allStudents.filter(
              (st: any) =>
                !(st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom))
            );
            const attentionStudents = allStudents.filter((st: any) => st.creditPoints <= warnTh);
            const absentToday = allStudents.filter((st: any) =>
              st.attendances.some(
                (a: any) => a.date === todayStr && (a.status === "SAKIT" || a.status === "IZIN")
              )
            );
            const allAtt = allStudents.flatMap((st: any) => st.attendances || []);
            const totalH = allAtt.filter((a: any) => a.status === "HADIR").length;
            const totalS = allAtt.filter((a: any) => a.status === "SAKIT").length;
            const totalI = allAtt.filter((a: any) => a.status === "IZIN").length;
            const totalA = allAtt.filter((a: any) => a.status === "ALPA").length;
            const maxBar = Math.max(totalH, totalS, totalI, totalA, 1);

            return (
              <div key={cls.id} className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">Total Siswa {cls.name}</p>
                    <p className="text-2xl font-extrabold text-slate-900">{allStudents.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                    <p className="text-xs font-semibold text-amber-800">Belum Validasi Rapor</p>
                    <p className="text-2xl font-extrabold text-amber-900">
                      {unvalidatedStudents.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
                    <p className="text-xs font-semibold text-rose-800">Poin Perlu Perhatian</p>
                    <p className="text-2xl font-extrabold text-rose-900">
                      {attentionStudents.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                    <p className="text-xs font-semibold text-sky-800">Izin/Sakit Hari Ini</p>
                    <p className="text-2xl font-extrabold text-sky-900">{absentToday.length}</p>
                  </div>
                </div>

                <div className="grid lg:grid-cols-2 gap-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm sm:text-base flex items-center gap-1.5">
                        <BarChart3 className="h-4 w-4 text-emerald-600" /> Grafik Kehadiran Kelas{" "}
                        {cls.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setTab("siswa")}
                        className="text-xs font-bold text-emerald-700 hover:underline"
                      >
                        Kelola Siswa →
                      </button>
                    </div>
                    <div className="space-y-2 text-xs">
                      {[
                        { label: "Hadir", val: totalH, color: "bg-emerald-500" },
                        { label: "Sakit", val: totalS, color: "bg-sky-500" },
                        { label: "Izin", val: totalI, color: "bg-amber-500" },
                        { label: "Alpa", val: totalA, color: "bg-rose-500" },
                      ].map((bar) => (
                        <div key={bar.label} className="flex items-center gap-2">
                          <span className="w-12 font-semibold text-slate-600">{bar.label}</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${bar.color} rounded-full`}
                              style={{ width: `${Math.round((bar.val / maxBar) * 100)}%` }}
                            />
                          </div>
                          <span className="w-8 text-right font-bold">{bar.val}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <h3 className="font-bold text-sm sm:text-base">
                      Siswa Perlu Perhatian ({attentionStudents.length})
                    </h3>
                    {attentionStudents.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        Seluruh siswa memiliki poin ketertiban baik.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {attentionStudents.map((st: any) => (
                          <div
                            key={st.id}
                            className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 flex justify-between items-center text-xs"
                          >
                            <span className="font-bold text-slate-900">{st.name}</span>
                            <span className="font-bold text-rose-700">
                              Poin: {st.creditPoints}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab("siswa")}
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      Buka Daftar Siswa & Validasi Rapor
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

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

      {tab === "siswa" && (data.classrooms || []).map((cls: any) => {
        const allStudents = cls.students || [];
        const unvalidatedCount = allStudents.filter(
          (st: any) => !(st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom))
        ).length;
        const attentionPointsCount = allStudents.filter((st: any) => st.creditPoints <= warnTh).length;
        const absentTodayCount = allStudents.filter((st: any) =>
          st.attendances.some(
            (a: any) => a.date === todayStr && (a.status === "SAKIT" || a.status === "IZIN")
          )
        ).length;

        const list = allStudents.filter((st: any) => {
          const allVal =
            st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom);
          const matchSearch =
            st.name.toLowerCase().includes(search.toLowerCase()) || st.nis.includes(search);
          return matchSearch && (onlyUnvalidated ? !allVal : true);
        });

        return (
          <div
            key={cls.id}
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-5"
          >
            {/* Judul Kelas & Tombol Massal / Ekspor */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <h2 className="font-bold text-lg text-slate-900">Kelas {cls.name}</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingId === `all-${cls.id}` || unvalidatedCount === 0}
                  onClick={async () => {
                    if (
                      !confirm(
                        `Validasi presensi rapor untuk seluruh ${allStudents.length} siswa di Kelas ${cls.name}?`
                      )
                    )
                      return;
                    setSavingId(`all-${cls.id}`);
                    await fetch("/api/walikelas", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "VALIDATE_ALL_RAPOR", classroomId: cls.id }),
                    });
                    setSavingId("");
                    showToast(`Presensi seluruh siswa Kelas ${cls.name} berhasil divalidasi!`);
                    await load();
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Validasi Presensi Semua Siswa
                </button>
                <a
                  href={`/api/walikelas/export?classroomId=${cls.id}&format=xlsx`}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Rekap (.XLSX)
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setPdfPreview({
                      pdfUrl: `/api/walikelas/export?classroomId=${cls.id}&format=pdf`,
                      xlsxUrl: `/api/walikelas/export?classroomId=${cls.id}&format=xlsx`,
                      title: `Pratinjau Rekap Wali Kelas ${cls.name}`,
                    })
                  }
                  className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <FileDown className="h-3.5 w-3.5" /> Preview & Cetak (.PDF)
                </button>
              </div>
            </div>

            {/* 4 Kartu Ringkasan Kelas (Ramah HP) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-[11px] font-semibold text-slate-500">Total Siswa</p>
                <p className="text-2xl font-extrabold text-slate-900">{allStudents.length}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                <p className="text-[11px] font-semibold text-amber-800">Belum Validasi Rapor</p>
                <p className="text-2xl font-extrabold text-amber-900">{unvalidatedCount}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                <p className="text-[11px] font-semibold text-rose-800">Poin Perlu Perhatian</p>
                <p className="text-2xl font-extrabold text-rose-900">{attentionPointsCount}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200">
                <p className="text-[11px] font-semibold text-sky-800">Izin / Sakit Hari Ini</p>
                <p className="text-2xl font-extrabold text-sky-900">{absentTodayCount}</p>
              </div>
            </div>

            {/* Daftar Siswa Ringkas (Expandable untuk HP) */}
            <div className="space-y-3">
              {list.map((st: any) => {
                const filteredAtt = monthFilter
                  ? st.attendances.filter((a: any) => a.date.startsWith(monthFilter))
                  : st.attendances;
                const h = filteredAtt.filter((a: any) => a.status === "HADIR").length;
                const s = filteredAtt.filter((a: any) => a.status === "SAKIT").length;
                const i = filteredAtt.filter((a: any) => a.status === "IZIN").length;
                const al = filteredAtt.filter((a: any) => a.status === "ALPA").length;
                const allVal =
                  st.attendances.length > 0 &&
                  st.attendances.every((a: any) => a.validatedByHomeroom);
                const isCrit = st.creditPoints <= critTh;
                const isWarn = st.creditPoints <= warnTh;
                const isExpanded = !!expandedIds[st.id];
                const waDigits = formatWaNumber(st.parentPhone);
                const msgText = `Assalamualaikum Bpk/Ibu ${st.parentName}, menginfokan perkembangan ananda ${st.name} (Kelas ${cls.name}): Kehadiran H:${h}/S:${s}/I:${i}/A:${al}, Poin Ketertiban: ${st.creditPoints}. Terima kasih.`;

                return (
                  <div
                    key={st.id}
                    className="rounded-2xl bg-slate-50 border border-slate-200 overflow-hidden"
                  >
                    {/* Baris Ringkas */}
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-sm sm:text-base text-slate-900">{st.name}</p>
                          <span className="text-xs text-slate-500">NIS: {st.nis}</span>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              isCrit
                                ? "bg-rose-100 text-rose-800"
                                : isWarn
                                ? "bg-amber-100 text-amber-800"
                                : "bg-emerald-100 text-emerald-800"
                            }`}
                          >
                            Poin Ketertiban: {st.creditPoints}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Presensi: H {h} • S {s} • I {i} • A {al} | Ekskul:{" "}
                          {st.ekskulMembers
                            .map((m: any) => {
                              const exAtt = (st.ekskulAttendance || []).filter(
                                (ea: any) => ea.extracurricularId === m.extracurricularId
                              );
                              const exHadir = exAtt.filter((ea: any) => ea.status === "HADIR").length;
                              const exAlpa = exAtt.filter((ea: any) => ea.status === "ALPA").length;
                              const pct = exAtt.length > 0 ? Math.round((exHadir / exAtt.length) * 100) : 100;
                              return `${m.extracurricular.name} (${m.finalPredicate || "Belum dinilai"} • Hadir ${exHadir}/${exAtt.length} / ${pct}%${exAlpa > 0 ? `, Alpa ${exAlpa}` : ""})`;
                            })
                            .join(", ") || "Belum memilih"}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {allVal ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1.5 rounded-xl">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Presensi Rapor Valid
                          </span>
                        ) : (
                          <button
                            disabled={savingId === `val-${st.id}`}
                            onClick={async () => {
                              setSavingId(`val-${st.id}`);
                              await fetch("/api/walikelas", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "VALIDATE_RAPOR", studentId: st.id }),
                              });
                              setSavingId("");
                              showToast(`Presensi rapor ${st.name} divalidasi!`);
                              await load();
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-xl"
                          >
                            Validasi Presensi Rapor
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedIds((prev) => ({ ...prev, [st.id]: !prev[st.id] }))
                          }
                          className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1"
                        >
                          Kelola / Detail
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Bagian Detail (Expandable untuk HP) */}
                    {isExpanded && (
                      <div className="p-4 pt-3 border-t border-slate-200 bg-white space-y-4">
                        {/* Catatan Perkembangan Siswa (Rapor) + Chip Cepat */}
                        <div className="space-y-2">
                          <label className="text-xs font-bold text-slate-700 block">
                            Catatan Perkembangan Siswa (Rapor)
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {HOMEROOM_NOTE_CHIPS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => setNoteMap({ ...noteMap, [st.id]: chip })}
                                className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 text-left"
                              >
                                + {chip}
                              </button>
                            ))}
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={noteMap[st.id] ?? st.homeroomNote ?? ""}
                              onChange={(e) => setNoteMap({ ...noteMap, [st.id]: e.target.value })}
                              placeholder="Tuliskan catatan perkembangan siswa untuk rapor..."
                              className="border rounded-xl px-3 py-2 text-xs bg-white flex-1"
                            />
                            <button
                              type="button"
                              disabled={savingId === `note-${st.id}`}
                              onClick={async () => {
                                setSavingId(`note-${st.id}`);
                                await fetch("/api/walikelas", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "SAVE_HOMEROOM_NOTE",
                                    studentId: st.id,
                                    homeroomNote: noteMap[st.id] ?? st.homeroomNote ?? "",
                                  }),
                                });
                                setSavingId("");
                                showToast(`Catatan perkembangan ${st.name} disimpan!`);
                                await load();
                              }}
                              className="bg-slate-900 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl shrink-0"
                            >
                              Simpan Catatan
                            </button>
                          </div>
                        </div>

                        {/* Tombol Aksi Lengkap */}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              downloadRaporDigitalPdf({
                                student: st,
                                classroomName: cls.name,
                                homeroomTeacherName: data.settings?.principalName
                                  ? undefined
                                  : undefined,
                                settings: data.settings,
                              })
                            }
                            className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1"
                          >
                            <FileDown className="h-3.5 w-3.5" /> Cetak / Bagikan e-Rapor (PDF)
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setFormVal((p) => ({ ...p, date: todayStr }));
                              setModal({ type: "WA_ABSEN", student: st });
                            }}
                            className="bg-sky-50 text-sky-800 border border-sky-200 text-xs font-semibold px-3 py-1.5 rounded-xl"
                          >
                            Catat Izin WA
                          </button>

                          <button
                            type="button"
                            onClick={() => setModal({ type: "EARLY_LEAVE", student: st })}
                            className="bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1"
                          >
                            <Clock className="h-3.5 w-3.5" /> Pulang Cepat
                          </button>

                          {waDigits && (
                            <a
                              href={`https://wa.me/${waDigits}?text=${encodeURIComponent(msgText)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1"
                            >
                              <MessageCircle className="h-3.5 w-3.5" /> Kirim WA ke Ortu
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(msgText);
                              showToast("Pesan WA disalin! Tinggal tempel di WhatsApp.");
                            }}
                            className="bg-white border border-slate-300 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1"
                          >
                            <Copy className="h-3.5 w-3.5" /> Salin Pesan WA
                          </button>

                          <button
                            type="button"
                            onClick={() => setModal({ type: "ACHIEVEMENT", student: st })}
                            className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1"
                          >
                            <Award className="h-3.5 w-3.5" /> Catat Prestasi
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`Reset Password & PIN Orang Tua untuk ${st.name}?`)) return;
                              const res = await fetch("/api/walikelas", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "RESET_STUDENT_ACCESS",
                                  studentId: st.id,
                                }),
                              });
                              const d = await res.json();
                              showToast(d.message);
                            }}
                            className="bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-xl flex items-center gap-1"
                          >
                            <KeyRound className="h-3.5 w-3.5" /> Reset Sandi/PIN
                          </button>
                        </div>

                        {/* Ubah Alpha ke Sakit / Izin */}
                        {st.attendances.some((a: any) => a.status === "ALPA") && (
                          <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs">
                            <p className="font-bold text-rose-700">
                              Catatan Alpa (Ubah ke Sakit / Izin jika ada konfirmasi orang tua):
                            </p>
                            <div className="space-y-1 max-h-36 overflow-y-auto">
                              {st.attendances
                                .filter((a: any) => a.status === "ALPA")
                                .slice(0, 6)
                                .map((a: any) => (
                                  <div
                                    key={a.id}
                                    className="p-2 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-2"
                                  >
                                    <span>
                                      {a.date} ({a.sessionHours || a.type}) — ALPA
                                    </span>
                                    <div className="flex gap-1.5">
                                      {(["SAKIT", "IZIN"] as const).map((newSt) => (
                                        <button
                                          key={newSt}
                                          type="button"
                                          onClick={async () => {
                                            await fetch("/api/walikelas", {
                                              method: "POST",
                                              headers: { "Content-Type": "application/json" },
                                              body: JSON.stringify({
                                                action: "UPDATE_ATTENDANCE_STATUS",
                                                attendanceId: a.id,
                                                status: newSt,
                                                note: `Diubah Wali Kelas dari ALPA ke ${newSt} (konfirmasi orang tua)`,
                                              }),
                                            });
                                            showToast(`Status ${a.date} diubah menjadi ${newSt}!`);
                                            load();
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-bold text-slate-800 hover:bg-emerald-50"
                                        >
                                          Ubah ke {newSt}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}

                        {/* Riwayat Ketertiban & Pulang Cepat */}
                        <div className="grid md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                          <div className="space-y-1.5">
                            <p className="font-bold text-slate-700 flex items-center gap-1">
                              <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />
                              Riwayat Poin Ketertiban ({st.violations?.length || 0})
                            </p>
                            {(st.violations || []).length === 0 ? (
                              <p className="text-slate-400">Belum ada catatan pelanggaran/kebaikan.</p>
                            ) : (
                              <div className="space-y-1 max-h-36 overflow-y-auto">
                                {st.violations.slice(0, 6).map((v: any) => (
                                  <div
                                    key={v.id}
                                    className="p-2 rounded-xl bg-slate-50 border flex justify-between gap-2"
                                  >
                                    <span>
                                      {v.date} — {v.title}
                                    </span>
                                    <span
                                      className={`font-bold shrink-0 ${
                                        v.pointsDelta >= 0 ? "text-emerald-700" : "text-rose-700"
                                      }`}
                                    >
                                      {v.pointsDelta >= 0 ? `+${v.pointsDelta}` : v.pointsDelta}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <p className="font-bold text-slate-700 flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-amber-600" />
                              Riwayat Izin Pulang Cepat ({st.earlyLeaves?.length || 0})
                            </p>
                            {(st.earlyLeaves || []).length === 0 ? (
                              <p className="text-slate-400">Belum ada catatan pulang cepat.</p>
                            ) : (
                              <div className="space-y-1 max-h-36 overflow-y-auto">
                                {st.earlyLeaves.map((el: any) => (
                                  <div key={el.id} className="p-2 rounded-xl bg-slate-50 border">
                                    <span className="font-semibold">
                                      {el.date} ({el.timeLeft})
                                    </span>{" "}
                                    — {el.reason}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* MODAL IZIN WA / PULANG CEPAT / PRESTASI */}
      {modal.type && modal.student && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const action =
                modal.type === "WA_ABSEN"
                  ? "RECORD_WA_ABSENCE"
                  : modal.type === "EARLY_LEAVE"
                  ? "RECORD_EARLY_LEAVE"
                  : "ADD_ACHIEVEMENT";
              await fetch("/api/walikelas", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action,
                  studentId: modal.student.id,
                  date: formVal.date,
                  status: formVal.status,
                  note: formVal.reason,
                  reason: formVal.reason,
                  timeLeft: formVal.timeLeft,
                  extracurricularId: formVal.extracurricularId,
                  title: formVal.title,
                  level: formVal.level,
                  rank: formVal.rank,
                }),
              });
              setModal({ type: "" });
              setFormVal((p) => ({ ...p, reason: "", title: "" }));
              showToast("Catatan berhasil disimpan!");
              await load();
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-base">
              {modal.type === "WA_ABSEN"
                ? `Catat Izin/Sakit dari WA — ${modal.student.name}`
                : modal.type === "EARLY_LEAVE"
                ? `Izin Pulang Cepat — ${modal.student.name}`
                : `Catat Prestasi Ekskul — ${modal.student.name}`}
            </h3>
            {modal.type === "WA_ABSEN" && (
              <>
                <div>
                  <label className="text-xs font-semibold text-slate-600 block mb-1">
                    Tanggal Izin / Sakit
                  </label>
                  <input
                    type="date"
                    required
                    value={formVal.date}
                    onChange={(e) => setFormVal({ ...formVal, date: e.target.value })}
                    className="w-full border rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <select
                  value={formVal.status}
                  onChange={(e) => setFormVal({ ...formVal, status: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                >
                  <option value="SAKIT">Sakit</option>
                  <option value="IZIN">Izin</option>
                </select>
                <input
                  required
                  placeholder="Keterangan dari Orang Tua..."
                  value={formVal.reason}
                  onChange={(e) => setFormVal({ ...formVal, reason: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
              </>
            )}
            {modal.type === "EARLY_LEAVE" && (
              <>
                <input
                  type="time"
                  value={formVal.timeLeft}
                  onChange={(e) => setFormVal({ ...formVal, timeLeft: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Alasan pulang cepat..."
                  value={formVal.reason}
                  onChange={(e) => setFormVal({ ...formVal, reason: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
              </>
            )}
            {modal.type === "ACHIEVEMENT" && (
              <>
                <select
                  value={formVal.extracurricularId}
                  onChange={(e) => setFormVal({ ...formVal, extracurricularId: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                >
                  {data.ekskuls.map((ex: any) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Nama Lomba / Kejuaraan..."
                  value={formVal.title}
                  onChange={(e) => setFormVal({ ...formVal, title: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={formVal.level}
                    onChange={(e) => setFormVal({ ...formVal, level: e.target.value })}
                    className="border rounded-xl px-3 py-2 text-sm"
                  >
                    {["Sekolah", "Kecamatan", "Kota", "Provinsi", "Nasional"].map((lv) => (
                      <option key={lv} value={lv}>
                        {lv}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    placeholder="Peringkat (mis. Juara 1)"
                    value={formVal.rank}
                    onChange={(e) => setFormVal({ ...formVal, rank: e.target.value })}
                    className="border rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModal({ type: "" })}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Simpan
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
          { id: "siswa", label: "Daftar Siswa", icon: Users },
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
