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
  Eye,
  X,
} from "lucide-react";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { QrCodeImage } from "@/components/QrCodeImage";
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
  const [siswaFilter, setSiswaFilter] = useState<
    "all" | "unvalidated" | "lowPoint" | "noEkskul" | "abk"
  >("all");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [abkDraft, setAbkDraft] = useState<Record<string, boolean>>({});
  const [supportDraft, setSupportDraft] = useState<Record<string, string>>({});
  const [qrPrintStudent, setQrPrintStudent] = useState<any>(null);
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
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Portal Wali Kelas &amp; Rekap Kelas</h1>
          <p className="text-xs text-slate-500">
            Pantau kehadiran harian, poin tatib, ekskul, siswa ABK/pendampingan khusus, &amp; rekap kelas.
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
            </>
          )}
        </div>
      </div>

      {/* TAB BERANDA WALI KELAS */}
      {tab === "beranda" && (
        <div className="space-y-4">
          {(data.announcements || []).length > 0 && (
            <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-sm space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-amber-500" /> Pengumuman Sekolah Terbaru
              </h3>
              {(data.announcements || []).map((a: any) => (
                <div key={a.id} className="p-3 rounded-xl bg-amber-50/50 border border-amber-100 text-xs">
                  <p className="font-bold text-sm text-slate-900">{a.title}</p>
                  <p className="text-slate-600 mt-0.5">{a.content}</p>
                </div>
              ))}
            </div>
          )}

          {(data.classrooms || []).map((cls: any) => {
            const allStudents = cls.students || [];
            const unvalidatedStudents = allStudents.filter(
              (st: any) =>
                !(st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom))
            );
            const attentionStudents = allStudents.filter((st: any) => st.creditPoints <= warnTh);
            const absentToday = allStudents.filter((st: any) =>
              st.attendances.some(
                (a: any) =>
                  a.date === todayStr &&
                  (a.status === "SAKIT" || a.status === "IZIN" || a.status === "ALPA")
              )
            );
            const noEkskulStudents = allStudents.filter(
              (st: any) => (st.ekskulMembers || []).length === 0
            );
            const abkOrSpecialStudents = allStudents.filter(
              (st: any) => Boolean(st.isAbk) || Boolean(st.specialSupportNote)
            );

            return (
              <div key={cls.id} className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                    <p className="text-xs font-semibold text-slate-500">Total Siswa {cls.name}</p>
                    <p className="text-2xl font-extrabold text-slate-900">{allStudents.length}</p>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                    <p className="text-xs font-semibold text-amber-800">Belum Validasi Presensi</p>
                    <p className="text-2xl font-extrabold text-amber-900">
                      {unvalidatedStudents.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200">
                    <p className="text-xs font-semibold text-rose-800">Poin Tatib Rendah</p>
                    <p className="text-2xl font-extrabold text-rose-900">
                      {attentionStudents.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200">
                    <p className="text-xs font-semibold text-sky-800">Belum Ikut Ekskul</p>
                    <p className="text-2xl font-extrabold text-sky-900">{noEkskulStudents.length}</p>
                  </div>
                </div>

                {/* Tombol Pintas */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSiswaFilter("all");
                      setTab("siswa");
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5"
                  >
                    <Users className="h-4 w-4" /> Buka Daftar Siswa ({allStudents.length})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPdfPreview({
                        pdfUrl: `/api/walikelas/export?classroomId=${cls.id}&format=pdf`,
                        xlsxUrl: `/api/walikelas/export?classroomId=${cls.id}&format=xlsx`,
                        title: `Pratinjau Rekap Kelas ${cls.name}`,
                      })
                    }
                    className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-1.5"
                  >
                    <FileDown className="h-4 w-4" /> Preview Rekap Kelas (.PDF)
                  </button>
                </div>

                {/* 4 Panel Pantauan Utama */}
                <div className="grid lg:grid-cols-2 gap-4">
                  {/* 1. Tidak Hadir Hari Ini */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-slate-900">
                        1. Tidak Hadir Hari Ini ({absentToday.length})
                      </h3>
                      <span className="text-[11px] text-slate-500">{todayStr}</span>
                    </div>
                    {absentToday.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        Semua siswa hadir hari ini atau belum ada catatan S/I/A.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {absentToday.map((st: any) => {
                          const attToday = st.attendances.find(
                            (a: any) =>
                              a.date === todayStr &&
                              (a.status === "SAKIT" || a.status === "IZIN" || a.status === "ALPA")
                          );
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setSelectedStudentId(st.id)}
                              className="w-full text-left p-2.5 rounded-xl bg-sky-50/70 border border-sky-200 hover:bg-sky-100/70 flex justify-between items-center text-xs"
                            >
                              <span className="font-bold text-slate-900">{st.name}</span>
                              <span className="font-bold text-sky-800">{attToday?.status}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 2. Poin Tatib Rendah / Kritis */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <h3 className="font-bold text-sm text-slate-900">
                      2. Poin Tatib Rendah / Kritis ({attentionStudents.length})
                    </h3>
                    {attentionStudents.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        Seluruh siswa memiliki poin ketertiban baik.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {attentionStudents.map((st: any) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setSelectedStudentId(st.id)}
                            className="w-full text-left p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 hover:bg-rose-100/70 flex justify-between items-center text-xs"
                          >
                            <span className="font-bold text-slate-900">{st.name}</span>
                            <span className="font-bold text-rose-700">
                              Poin: {st.creditPoints}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 3. Siswa Belum Ikut Ekskul */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <h3 className="font-bold text-sm text-slate-900">
                      3. Belum Mengikuti Ekskul ({noEkskulStudents.length})
                    </h3>
                    {noEkskulStudents.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        Semua siswa sudah terdaftar minimal 1 ekstrakurikuler.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {noEkskulStudents.map((st: any) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setSelectedStudentId(st.id)}
                            className="w-full text-left p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 hover:bg-amber-100/70 flex justify-between items-center text-xs"
                          >
                            <span className="font-bold text-slate-900">{st.name}</span>
                            <span className="text-amber-800 font-semibold">NIS {st.nis}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 4. Siswa ABK & Pendampingan Khusus */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                    <h3 className="font-bold text-sm text-slate-900">
                      4. Siswa ABK &amp; Pendampingan Khusus ({abkOrSpecialStudents.length})
                    </h3>
                    {abkOrSpecialStudents.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
                        Belum ada siswa dengan penanda ABK atau catatan pendampingan khusus.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-44 overflow-y-auto">
                        {abkOrSpecialStudents.map((st: any) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => setSelectedStudentId(st.id)}
                            className="w-full text-left p-2.5 rounded-xl bg-violet-50/70 border border-violet-200 hover:bg-violet-100/70 flex justify-between items-center gap-2 text-xs"
                          >
                            <div>
                              <span className="font-bold text-slate-900">{st.name}</span>
                              {st.specialSupportNote && (
                                <p className="text-[11px] text-slate-600 truncate max-w-xs">
                                  {st.specialSupportNote}
                                </p>
                              )}
                            </div>
                            {st.isAbk && (
                              <span className="px-2 py-0.5 rounded-full bg-violet-200 text-violet-900 font-bold text-[10px] shrink-0">
                                ABK
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === "siswa" && (data.classrooms || []).map((cls: any) => {
        const allStudents = cls.students || [];
        const unvalidatedCount = allStudents.filter(
          (st: any) => !(st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom))
        ).length;

        const list = allStudents.filter((st: any) => {
          const allVal =
            st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom);
          const matchSearch =
            st.name.toLowerCase().includes(search.toLowerCase()) || st.nis.includes(search);
          if (!matchSearch) return false;
          if (siswaFilter === "unvalidated") return !allVal;
          if (siswaFilter === "lowPoint") return st.creditPoints <= warnTh;
          if (siswaFilter === "noEkskul") return (st.ekskulMembers || []).length === 0;
          if (siswaFilter === "abk") return Boolean(st.isAbk) || Boolean(st.specialSupportNote);
          return true;
        });

        return (
          <div
            key={cls.id}
            className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4"
          >
            {/* Judul Kelas & Tombol Massal / Ekspor */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-lg text-slate-900">Daftar Siswa Kelas {cls.name}</h2>
                <p className="text-xs text-slate-500">
                  Klik <b>Detail &amp; Aksi</b> pada baris siswa untuk mengelola presensi, catatan wali, izin pulang, prestasi, atau cetak rekap.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingId === `all-${cls.id}` || unvalidatedCount === 0}
                  onClick={async () => {
                    if (
                      !confirm(
                        `Validasi presensi untuk seluruh ${allStudents.length} siswa di Kelas ${cls.name}?`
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
                  <CheckCheck className="h-3.5 w-3.5" /> Validasi Semua ({unvalidatedCount})
                </button>
                <a
                  href={`/api/walikelas/export?classroomId=${cls.id}&format=xlsx`}
                  className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Rekap .XLSX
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
                  <FileDown className="h-3.5 w-3.5" /> Preview &amp; Cetak .PDF
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: `Semua (${allStudents.length})` },
                { id: "unvalidated", label: `Belum Validasi (${unvalidatedCount})` },
                { id: "lowPoint", label: "Poin Rendah" },
                { id: "noEkskul", label: "Belum Ekskul" },
                { id: "abk", label: "ABK / Khusus" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSiswaFilter(f.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    siswaFilter === f.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Tabel Ringkas Siswa (Master) */}
            {list.length === 0 ? (
              <p className="text-xs text-slate-400 bg-slate-50 border rounded-2xl p-6 text-center">
                Tidak ada siswa yang sesuai filter.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-bold">Siswa</th>
                      <th className="px-4 py-3 font-bold">Kehadiran (S / I / A)</th>
                      <th className="px-4 py-3 font-bold">Poin Tatib</th>
                      <th className="px-4 py-3 font-bold">Ekskul</th>
                      <th className="px-4 py-3 font-bold">Validasi</th>
                      <th className="px-4 py-3 font-bold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {list.map((st: any) => {
                      const filteredAtt = monthFilter
                        ? st.attendances.filter((a: any) => a.date.startsWith(monthFilter))
                        : st.attendances;
                      const s = filteredAtt.filter((a: any) => a.status === "SAKIT").length;
                      const i = filteredAtt.filter((a: any) => a.status === "IZIN").length;
                      const al = filteredAtt.filter((a: any) => a.status === "ALPA").length;
                      const allVal =
                        st.attendances.length > 0 &&
                        st.attendances.every((a: any) => a.validatedByHomeroom);
                      const isCrit = st.creditPoints <= critTh;
                      const isWarn = st.creditPoints <= warnTh;

                      return (
                        <tr key={st.id} className="hover:bg-slate-50/80 transition">
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-900 text-sm">{st.name}</span>
                              {st.isAbk && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">
                                  ABK
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">NIS {st.nis}</p>
                            {st.specialSupportNote && (
                              <p className="text-[11px] text-violet-700 mt-0.5 max-w-xs truncate">
                                {st.specialSupportNote}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex flex-wrap gap-1">
                              <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 font-semibold">
                                S: {s}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                                I: {i}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md font-semibold border ${
                                  al > 0
                                    ? "bg-rose-50 text-rose-800 border-rose-200"
                                    : "bg-slate-50 text-slate-600 border-slate-200"
                                }`}
                              >
                                A: {al}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                                isCrit
                                  ? "bg-rose-100 text-rose-800"
                                  : isWarn
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {st.creditPoints} Poin
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {(st.ekskulMembers || []).length === 0 ? (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                                Belum Ekskul
                              </span>
                            ) : (
                              <div className="flex flex-wrap gap-1">
                                {st.ekskulMembers.map((m: any) => (
                                  <span
                                    key={m.id}
                                    className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200"
                                  >
                                    {m.extracurricular.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {allVal ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Valid ✓
                              </span>
                            ) : (
                              <span className="inline-flex text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                                Belum Validasi
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedStudentId(st.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                            >
                              <Eye className="h-3.5 w-3.5" /> Detail &amp; Aksi
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {/* MODAL DETAIL & AKSI SISWA (MASTER-DETAIL) */}
      {(() => {
        let selectedStudent: any = null;
        let selectedClassName = "-";
        for (const cls of data.classrooms || []) {
          const found = (cls.students || []).find((s: any) => s.id === selectedStudentId);
          if (found) {
            selectedStudent = found;
            selectedClassName = cls.name;
            break;
          }
        }
        if (!selectedStudent) return null;
        const st = selectedStudent;
        const filteredAtt = monthFilter
          ? st.attendances.filter((a: any) => a.date.startsWith(monthFilter))
          : st.attendances;
        const h = filteredAtt.filter((a: any) => a.status === "HADIR").length;
        const s = filteredAtt.filter((a: any) => a.status === "SAKIT").length;
        const i = filteredAtt.filter((a: any) => a.status === "IZIN").length;
        const al = filteredAtt.filter((a: any) => a.status === "ALPA").length;
        const allVal =
          st.attendances.length > 0 && st.attendances.every((a: any) => a.validatedByHomeroom);
        const waDigits = formatWaNumber(st.parentPhone);
        const msgText = `Assalamualaikum Bpk/Ibu ${st.parentName}, menginfokan perkembangan ananda ${st.name} (Kelas ${selectedClassName}): Kehadiran H:${h}/S:${s}/I:${i}/A:${al}, Poin Ketertiban: ${st.creditPoints}. Terima kasih.`;

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
              <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-lg text-slate-900">{st.name}</h2>
                    {st.isAbk && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                        ABK
                      </span>
                    )}
                    {allVal ? (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        Presensi Valid ✓
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={savingId === `val-${st.id}`}
                        onClick={async () => {
                          setSavingId(`val-${st.id}`);
                          await fetch("/api/walikelas", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "VALIDATE_RAPOR", studentId: st.id }),
                          });
                          setSavingId("");
                          showToast(`Presensi ${st.name} divalidasi!`);
                          await load();
                        }}
                        className="text-[11px] font-bold px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                      >
                        Validasi Presensi Sekarang
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    NIS {st.nis} • Kelas {selectedClassName} • Hadir {h} | Sakit {s} | Izin {i} | Alpa {al} • Poin Tatib: <b>{st.creditPoints}</b>
                  </p>
                  {st.specialSupportNote && (
                    <p className="text-xs text-violet-800 bg-violet-50 border border-violet-200 rounded-xl px-3 py-1.5 mt-2">
                      <b>Catatan Pendampingan Khusus:</b> {st.specialSupportNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStudentId(null)}
                  className="p-2 rounded-xl hover:bg-slate-200 text-slate-500"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-5">
                {/* Tombol Aksi Lengkap */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadRaporDigitalPdf({
                        student: st,
                        classroomName: selectedClassName,
                        settings: data.settings,
                      })
                    }
                    className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Cetak Rekap Siswa (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormVal((p) => ({ ...p, date: todayStr }));
                      setModal({ type: "WA_ABSEN", student: st });
                    }}
                    className="bg-sky-50 text-sky-800 border border-sky-200 text-xs font-semibold px-3 py-2 rounded-xl"
                  >
                    Catat Izin/Sakit WA
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal({ type: "EARLY_LEAVE", student: st })}
                    className="bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1"
                  >
                    <Clock className="h-3.5 w-3.5" /> Izin Pulang Cepat
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal({ type: "ACHIEVEMENT", student: st })}
                    className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1"
                  >
                    <Award className="h-3.5 w-3.5" /> Catat Prestasi
                  </button>
                  {waDigits && (
                    <a
                      href={`https://wa.me/${waDigits}?text=${encodeURIComponent(msgText)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-3 py-2 rounded-xl flex items-center gap-1"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Kirim WA Ortu
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(msgText);
                      showToast("Pesan WA disalin!");
                    }}
                    className="bg-white border border-slate-300 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1"
                  >
                    <Copy className="h-3.5 w-3.5" /> Salin Pesan WA
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrPrintStudent({ ...st, className: selectedClassName })}
                    className="bg-white border border-slate-300 text-slate-800 text-xs font-semibold px-3 py-2 rounded-xl"
                  >
                    Cetak Kartu QR
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Reset Password & PIN untuk ${st.name}?`)) return;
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
                    className="bg-slate-900 text-white text-xs font-semibold px-3 py-2 rounded-xl flex items-center gap-1"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Reset Sandi Siswa
                  </button>
                </div>

                {/* Keaktifan Ekstrakurikuler (Mendukung >1 Ekskul) */}
                <div className="space-y-2 p-4 rounded-2xl bg-emerald-50/40 border border-emerald-200 text-xs">
                  <p className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Award className="h-3.5 w-3.5 text-emerald-600" />
                    Keaktifan Ekstrakurikuler ({(st.ekskulMembers || []).length} ekskul diikuti)
                  </p>
                  {(st.ekskulMembers || []).length === 0 ? (
                    <p className="text-slate-500">Siswa belum terdaftar di ekstrakurikuler mana pun.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2">
                      {st.ekskulMembers.map((m: any) => {
                        const exAtt = (st.ekskulAttendance || [])
                          .filter((ea: any) => ea.extracurricularId === m.extracurricularId)
                          .slice()
                          .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)));
                        const exHadir = exAtt.filter((ea: any) => ea.status === "HADIR").length;
                        const exAlpa = exAtt.filter((ea: any) => ea.status === "ALPA").length;
                        const pct = exAtt.length > 0 ? Math.round((exHadir / exAtt.length) * 100) : 100;
                        return (
                          <div key={m.id} className="p-2.5 rounded-xl bg-white border border-emerald-200 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">{m.extracurricular.name}</span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                {m.finalPredicate || "Belum dinilai"}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600">
                              Kehadiran: <b>{exHadir}/{exAtt.length}</b> ({pct}%)
                              {exAlpa > 0 ? ` • Alpa: ${exAlpa}` : ""}
                            </p>
                            {exAlpa >= 3 && (
                              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                                ⚠️ Sering Alpa Ekskul ({exAlpa}x)
                              </span>
                            )}
                            {exAtt.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {exAtt.slice(0, 10).map((ea: any) => {
                                  const shortCode =
                                    ea.status === "HADIR"
                                      ? "H"
                                      : ea.status === "SAKIT"
                                      ? "S"
                                      : ea.status === "IZIN"
                                      ? "I"
                                      : "A";
                                  const clsBadge =
                                    ea.status === "HADIR"
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                      : ea.status === "ALPA"
                                      ? "bg-rose-50 text-rose-800 border-rose-200"
                                      : ea.status === "SAKIT"
                                      ? "bg-sky-50 text-sky-800 border-sky-200"
                                      : "bg-amber-50 text-amber-800 border-amber-200";
                                  return (
                                    <span
                                      key={ea.id}
                                      title={`${ea.date}: ${ea.status}`}
                                      className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${clsBadge}`}
                                    >
                                      {String(ea.date).slice(5)} {shortCode}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Status ABK & Catatan Pendampingan Khusus */}
                <div className="space-y-2 p-4 rounded-2xl bg-violet-50/50 border border-violet-200 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="font-bold text-violet-900">
                      Status ABK &amp; Pendampingan Khusus (Internal Guru/BK/Wali)
                    </label>
                    <label className="flex items-center gap-1.5 font-bold text-violet-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={abkDraft[st.id] ?? Boolean(st.isAbk)}
                        onChange={(e) => setAbkDraft({ ...abkDraft, [st.id]: e.target.checked })}
                      />
                      Tandai Siswa ABK
                    </label>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={supportDraft[st.id] ?? st.specialSupportNote ?? ""}
                      onChange={(e) =>
                        setSupportDraft({ ...supportDraft, [st.id]: e.target.value })
                      }
                      placeholder="Catatan kondisi khusus / pendampingan belajar atau keluarga..."
                      className="border border-violet-200 rounded-xl px-3 py-2 text-xs bg-white flex-1"
                    />
                    <button
                      type="button"
                      disabled={savingId === `abk-${st.id}`}
                      onClick={async () => {
                        setSavingId(`abk-${st.id}`);
                        await fetch("/api/walikelas", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "UPDATE_STUDENT_SPECIAL",
                            studentId: st.id,
                            isAbk: abkDraft[st.id] ?? Boolean(st.isAbk),
                            specialSupportNote:
                              supportDraft[st.id] ?? st.specialSupportNote ?? "",
                          }),
                        });
                        setSavingId("");
                        showToast(`Info pendampingan khusus ${st.name} diperbarui!`);
                        await load();
                      }}
                      className="bg-violet-700 hover:bg-violet-800 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-xl shrink-0"
                    >
                      Simpan Status ABK
                    </button>
                  </div>
                </div>

                {/* Catatan Perkembangan Siswa */}
                <div className="space-y-2 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <label className="text-xs font-bold text-slate-700 block">
                    Catatan Perkembangan Siswa (Wali Kelas)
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
                      placeholder="Tuliskan catatan perkembangan siswa..."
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

                {/* Ubah Alpha ke Sakit / Izin */}
                {st.attendances.some((a: any) => a.status === "ALPA") && (
                  <div className="space-y-1.5 text-xs">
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

                {/* Riwayat Ketertiban, Pulang Cepat & Status BK */}
                <div className="grid md:grid-cols-2 gap-3 text-xs">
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
                      Izin Pulang Cepat ({st.earlyLeaves?.length || 0}) &amp; Status BK ({st.counselings?.length || 0})
                    </p>
                    {(st.earlyLeaves || []).length === 0 && (st.counselings || []).length === 0 ? (
                      <p className="text-slate-400">Belum ada catatan pulang cepat atau layanan BK.</p>
                    ) : (
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {(st.earlyLeaves || []).map((el: any) => (
                          <div key={el.id} className="p-2 rounded-xl bg-slate-50 border">
                            <span className="font-semibold">
                              {el.date} ({el.timeLeft})
                            </span>{" "}
                            — {el.reason}
                          </div>
                        ))}
                        {(st.counselings || []).map((cs: any, idx: number) => (
                          <div key={idx} className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-900">
                            Status Layanan BK: <b>{cs.status}</b>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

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

      {qrPrintStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 text-center">
            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-4 flex flex-col items-center gap-2 bg-white">
              <p className="text-[11px] font-bold text-emerald-700 uppercase">
                {data.settings?.schoolName || "SMP Negeri 35 Semarang"}
              </p>
              <QrCodeImage value={qrPrintStudent.qrToken} size={140} alt={qrPrintStudent.name} />
              <p className="font-bold text-sm text-slate-900">{qrPrintStudent.name}</p>
              <p className="text-xs text-slate-500">
                NIS {qrPrintStudent.nis} • Kelas {qrPrintStudent.className}
              </p>
            </div>
            <div className="flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setQrPrintStudent(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-xs font-bold"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 bg-slate-900 text-white py-2 rounded-xl text-xs font-bold"
              >
                Cetak Kartu QR
              </button>
            </div>
          </div>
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
