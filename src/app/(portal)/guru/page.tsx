"use client";

import { useEffect, useState } from "react";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import { TemplateImportBar } from "@/components/TemplateImportBar";
import { evaluateKktp } from "@/lib/kktp";
import {
  BookOpen,
  ClipboardList,
  FileSpreadsheet,
  Plus,
  Sparkles,
  ShieldAlert,
  FileDown,
  Save,
  Eye,
  EyeOff,
  Users,
  Calendar,
  Copy,
  Trash2,
  Pencil,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  Megaphone,
  BarChart3,
  CheckCircle2,
  ListChecks,
} from "lucide-react";
import { JP_OPTIONS, MINISTRY_RUBRIC_LEVELS, getMinistryRubricByScore } from "@/lib/constants";
import { todayWib } from "@/lib/date";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const SMART_CHIPS = [
  {
    label: "Diskusi Kelompok Aktif",
    facts: "Siswa bekerja dalam kelompok kecil mendiskusikan pemecahan masalah materi hari ini.",
    feelings: "Suasana kelas terasa hidup, siswa antusias bertanya dan mempresentasikan hasil.",
  },
  {
    label: "Sebagian Perlu Pendampingan",
    findings: "Sekitar 3-5 siswa masih memerlukan bimbingan langkah demi langkah pada konsep dasar.",
    future: "Menyiapkan latihan penguatan bertahap dan pendampingan sebaya di pertemuan berikutnya.",
  },
  {
    label: "Waktu Terbatas",
    findings: "Alokasi waktu latihan mandiri sedikit terpotong karena pembahasan awal cukup panjang.",
    future: "Memadatkan apersepsi maksimal 10 menit agar sesi latihan lebih optimal.",
  },
  {
    label: "Praktik / Proyek Lancar",
    facts: "Siswa melaksanakan praktik langsung sesuai lembar kerja dengan tertib.",
    feelings: "Siswa tampak senang dan percaya diri saat menunjukkan hasil karyanya.",
  },
];

export default function GuruPage() {
  const [pdfPreview, setPdfPreview] = useState<{ pdfUrl: string; xlsxUrl?: string; title: string } | null>(null);
  const [fisikTopicId, setFisikTopicId] = useState("");
  const [data, setData] = useState<any>(null);
  const [accessError, setAccessError] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [isSubMode, setIsSubMode] = useState(false);
  const [tab, setTab] = useState<"beranda" | "presensi" | "jurnal" | "nilai" | "sikap">("beranda");
  const [date, setDate] = useState(() => todayWib());
  const [sessionHours, setSessionHours] = useState("JP 1-2");
  const [attMap, setAttMap] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string>("");

  // Jurnal 4F harian + filter unduh
  const [jForm, setJForm] = useState({
    sessionStatus: "NORMAL",
    classesSummary: "",
    facts: "",
    feelings: "",
    findings: "",
    future: "",
  });
  const [jFilterFrom, setJFilterFrom] = useState("");
  const [jFilterTo, setJFilterTo] = useState("");

  // Nilai & Sikap drafts
  const [schedForm, setSchedForm] = useState({
    teachingAssignmentId: "",
    dayOfWeek: 1,
    period: 1,
  });
  const [topicTitle, setTopicTitle] = useState("");
  const [topicCat, setTopicCat] = useState("FORMATIF");
  const [topicApproach, setTopicApproach] = useState<"RUBRIK" | "INTERVAL" | "SKALA">("RUBRIK");
  const [topicKktp, setTopicKktp] = useState("75");
  const [topicC, setTopicC] = useState("65");
  const [topicA, setTopicA] = useState("88");
  const [makeUpDraft, setMakeUpDraft] = useState<Record<string, boolean>>({});
  const [scoreDraft, setScoreDraft] = useState<Record<string, string>>({});
  const [remedialDraft, setRemedialDraft] = useState<Record<string, boolean>>({});
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [onlyBelowKkm, setOnlyBelowKkm] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [sortMode, setSortMode] = useState<"az" | "lowest">("az");
  const [subGradeFilter, setSubGradeFilter] = useState("SEMUA");
  const [mobileTopicId, setMobileTopicId] = useState("");
  const [attitudeDraft, setAttitudeDraft] = useState<Record<string, { predicate: string; note: string }>>({});

  // Modals
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimForm, setClaimForm] = useState({ subjectId: "", classroomId: "" });
  const [tatibModal, setTatibModal] = useState<{ open: boolean; student?: any }>({ open: false });
  const [tatibDesc, setTatibDesc] = useState("");
  const [editTopicModal, setEditTopicModal] = useState<any>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importTopicId, setImportTopicId] = useState("");
  const [importText, setImportText] = useState("");
  const [fisikModalOpen, setFisikModalOpen] = useState(false);
  const [applyTopicToAll, setApplyTopicToAll] = useState(false);
  const [legerMenuOpen, setLegerMenuOpen] = useState(false);
  const [cetakMenuOpen, setCetakMenuOpen] = useState(false);
  const [nilaiView, setNilaiView] = useState<"input" | "saved">("input");
  const [showRubricGuide, setShowRubricGuide] = useState(false);
  const [savedTopicFilter, setSavedTopicFilter] = useState("ALL");
  const [savedStatusFilter, setSavedStatusFilter] = useState<"ALL" | "UNGRADED" | "BELOW_KKM" | "REMEDIAL">("ALL");
  const [expandedSavedIds, setExpandedSavedIds] = useState<Record<string, boolean>>({});

  function showToast(t: string) {
    setToast(t);
    setDirty(false);
    setTimeout(() => setToast(""), 3500);
  }

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  async function load() {
    const res = await fetch(`/api/guru?date=${date}`);
    if (res.status === 401) {
      window.location.href = "/";
      return;
    }
    if (!res.ok) {
      setAccessError("Peran aktif Anda saat ini tidak memiliki akses ke Portal Guru Mapel.");
      return;
    }
    const json = await res.json();
    setData(json);
    if (!selectedId && json.assignments?.length > 0) {
      setSelectedId(json.assignments[0].id);
    }
    if (json.subjects?.length && !claimForm.subjectId) {
      setClaimForm({
        subjectId: json.subjects[0].id,
        classroomId: json.classrooms?.[0]?.id || "",
      });
    }
    const todayJ = json.dailyJournals?.find((j: any) => j.date === date);
    if (todayJ) {
      setJForm({
        sessionStatus: todayJ.sessionStatus || "NORMAL",
        classesSummary: todayJ.classesSummary,
        facts: todayJ.facts,
        feelings: todayJ.feelings,
        findings: todayJ.findings,
        future: todayJ.future,
      });
    }
  }

  useEffect(() => {
    load();
  }, [date]);

  const pool = isSubMode ? data?.substitutePool || [] : data?.assignments || [];
  const active = pool.find((a: any) => a.id === selectedId) || pool[0];

  useEffect(() => {
    if (!active) return;
    const initAtt: Record<string, string> = {};
    active.classroom.students.forEach((s: any) => {
      const found = active.attendances?.find(
        (a: any) => a.studentId === s.id && a.date === date && a.sessionHours === sessionHours
      );
      const priorExc = data?.priorExcusedMap?.[s.id];
      initAtt[s.id] = found?.status || priorExc || "HADIR";
    });
    setAttMap(initAtt);

    if (!isSubMode && active.attitudeScores) {
      const initAttitude: Record<string, { predicate: string; note: string }> = {};
      active.classroom.students.forEach((s: any) => {
        const a = active.attitudeScores.find((x: any) => x.studentId === s.id);
        initAttitude[s.id] = { predicate: a?.predicate || "Baik", note: a?.note || "" };
      });
      setAttitudeDraft(initAttitude);
    }
  }, [selectedId, isSubMode, date, sessionHours, data]);

  async function saveAttendance() {
    if (!active || submitting) return;
    setSubmitting(true);
    try {
      const records = active.classroom.students.map((s: any) => ({
        studentId: s.id,
        status: attMap[s.id] || "HADIR",
        isLateFromGate: (data?.gateLateStudentIds || []).includes(s.id),
      }));
      const res = await fetch("/api/guru", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SAVE_ATTENDANCE",
          teachingAssignmentId: active.id,
          date,
          sessionHours,
          isSubstitute: isSubMode,
          records,
        }),
      });
      const d = await res.json();
      if (!res.ok) return alert(d.error);
      setDirty(false);
      showToast("Presensi KBM berhasil disimpan!");
      await load();
    } finally {
      setSubmitting(false);
    }
  }

  async function saveDailyJournal(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/guru", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_DAILY_JOURNAL", date, ...jForm }),
      });
      if (res.ok) {
        setDirty(false);
        showToast("Jurnal Refleksi 4F harian tersimpan!");
        await load();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function applyChip(chip: (typeof SMART_CHIPS)[number]) {
    setDirty(true);
    setJForm((prev) => ({
      ...prev,
      facts: chip.facts ? (prev.facts ? `${prev.facts} ${chip.facts}` : chip.facts) : prev.facts,
      feelings: chip.feelings
        ? prev.feelings
          ? `${prev.feelings} ${chip.feelings}`
          : chip.feelings
        : prev.feelings,
      findings: chip.findings
        ? prev.findings
          ? `${prev.findings} ${chip.findings}`
          : chip.findings
        : prev.findings,
      future: chip.future ? (prev.future ? `${prev.future} ${chip.future}` : chip.future) : prev.future,
    }));
  }

  function copyPreviousJournal() {
    const prev = (data?.dailyJournals || []).find((j: any) => j.date < date);
    if (!prev) {
      showToast("Belum ada jurnal dari hari sebelumnya.");
      return;
    }
    setDirty(true);
    setJForm({
      sessionStatus: prev.sessionStatus || "NORMAL",
      classesSummary: prev.classesSummary,
      facts: prev.facts,
      feelings: prev.feelings,
      findings: prev.findings,
      future: prev.future,
    });
    showToast(`Berhasil menyalin isi jurnal tanggal ${prev.date}!`);
  }

  function downloadJournalsPdf() {
    const doc = new jsPDF();
    doc.setFontSize(13);
    doc.text("ARSIP JURNAL HARIAN GURU (MODEL 4F)", 14, 15);
    const list = (data?.dailyJournals || []).filter((j: any) => {
      if (jFilterFrom && j.date < jFilterFrom) return false;
      if (jFilterTo && j.date > jFilterTo) return false;
      return true;
    });
    autoTable(doc, {
      startY: 22,
      head: [["Tanggal", "Kelas/Mapel", "Facts", "Feelings", "Findings", "Future"]],
      body: list.map((j: any) => [
        j.date,
        j.classesSummary,
        j.facts,
        j.feelings,
        j.findings,
        j.future,
      ]),
    });
    doc.save("Arsip_Jurnal_4F.pdf");
  }

  async function saveAllScores() {
    if (!active || submitting) return;
    const items: any[] = [];
    let hasInvalid = false;
    active.assessmentTopics.forEach((t: any) => {
      active.classroom.students.forEach((st: any) => {
        const key = `${t.id}_${st.id}`;
        const existing = t.scores.find((s: any) => s.studentId === st.id);
        const absOnDate = (active.attendances || []).some(
          (a: any) =>
            a.studentId === st.id &&
            a.date === t.date &&
            ["SAKIT", "IZIN", "ALPA"].includes(a.status)
        );
        const isMakeUp =
          makeUpDraft[key] !== undefined
            ? makeUpDraft[key]
            : existing
              ? Boolean(existing.isMakeUp)
              : absOnDate;
        const val = scoreDraft[key] !== undefined ? scoreDraft[key] : existing?.score;

        if (isMakeUp && (scoreDraft[key] === undefined || scoreDraft[key] === "")) {
          items.push({
            topicId: t.id,
            studentId: st.id,
            score: null,
            isMakeUp: true,
            rubricNote: noteDraft[key] ?? existing?.rubricNote ?? "",
          });
        } else if (val !== undefined && val !== "" && val !== null) {
          const num = Number(val);
          if (Number.isNaN(num) || num < 0 || num > 100) {
            hasInvalid = true;
          }
          items.push({
            topicId: t.id,
            studentId: st.id,
            score: num,
            isMakeUp: false,
            isRemedial: remedialDraft[key] ?? existing?.isRemedial ?? false,
            rubricNote: noteDraft[key] ?? existing?.rubricNote ?? "",
          });
        }
      });
    });

    if (hasInvalid) {
      showToast("Nilai harus 0–100! Periksa kotak yang ditandai merah.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/guru", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_SCORES_BULK", items }),
      });
      if (res.ok) {
        setDirty(false);
        setScoreDraft({});
        setRemedialDraft({});
        setNoteDraft({});
        showToast(`${items.length} nilai siswa berhasil disimpan! Cek di "Lihat Nilai Tersimpan".`);
        await load();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Gagal menyimpan nilai.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function applyMinistryRubricsToAll() {
    if (!active) return;
    const nextNotes = { ...noteDraft };
    let updatedCount = 0;
    active.assessmentTopics.forEach((t: any) => {
      active.classroom.students.forEach((st: any) => {
        const key = `${t.id}_${st.id}`;
        const existing = t.scores.find((s: any) => s.studentId === st.id);
        const rawVal = scoreDraft[key] !== undefined ? scoreDraft[key] : existing?.score;
        if (rawVal !== undefined && rawVal !== "") {
          const num = Number(rawVal);
          if (!Number.isNaN(num) && num >= 0 && num <= 100) {
            const rubric = getMinistryRubricByScore(num);
            nextNotes[key] = rubric.description;
            updatedCount++;
          }
        }
      });
    });
    if (updatedCount === 0) {
      showToast("Isi angka nilai siswa terlebih dahulu agar rubrik otomatis terisi.");
      return;
    }
    setNoteDraft(nextNotes);
    setDirty(true);
    showToast(
      `Deskripsi Rubrik Kementerian diterapkan ke ${updatedCount} nilai! Klik Simpan Semua Nilai.`
    );
  }

  async function saveAttitudes() {
    if (!active) return;
    const items = active.classroom.students.map((s: any) => ({
      studentId: s.id,
      predicate: attitudeDraft[s.id]?.predicate || "Baik",
      note: attitudeDraft[s.id]?.note || "",
    }));
    await fetch("/api/guru", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SAVE_ATTITUDE_BULK",
        teachingAssignmentId: active.id,
        items,
      }),
    });
    showToast("Leger Sikap berhasil disimpan!");
    await load();
  }

  if (accessError) {
    return (
      <div className="bg-white rounded-3xl border p-8 text-center space-y-3">
        <p className="font-bold text-rose-600">{accessError}</p>
        <p className="text-xs text-slate-500">Gunakan tombol Peran di atas untuk berpindah ke peran yang sesuai.</p>
      </div>
    );
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat portal guru...</div>;

  const belowKkmStudentIds = new Set<string>();
  const allNumericScores: number[] = [];
  if (!isSubMode && active) {
    active.classroom.students.forEach((st: any) => {
      const scores = active.assessmentTopics
        .map((t: any) => {
          const k = `${t.id}_${st.id}`;
          const ex = t.scores.find((s: any) => s.studentId === st.id)?.score;
          const v = scoreDraft[k] !== undefined ? (scoreDraft[k] !== "" ? Number(scoreDraft[k]) : undefined) : ex;
          return v;
        })
        .filter((v: any) => v !== undefined) as number[];
      allNumericScores.push(...scores);
      if (scores.length > 0) {
        const avg = scores.reduce((a: number, b: number) => a + b, 0) / scores.length;
        if (avg < active.subject.kkm) belowKkmStudentIds.add(st.id);
      }
    });
  }

  const classAvg =
    allNumericScores.length > 0
      ? Math.round((allNumericScores.reduce((a, b) => a + b, 0) / allNumericScores.length) * 10) / 10
      : 0;
  const classMax = allNumericScores.length > 0 ? Math.max(...allNumericScores) : 0;
  const classMin = allNumericScores.length > 0 ? Math.min(...allNumericScores) : 0;

  const getStudentAvg = (st: any) => {
    if (!active?.assessmentTopics) return 100;
    const scs = active.assessmentTopics
      .map((t: any) => {
        const k = `${t.id}_${st.id}`;
        const ex = t.scores.find((s: any) => s.studentId === st.id)?.score;
        return scoreDraft[k] !== undefined ? (scoreDraft[k] !== "" ? Number(scoreDraft[k]) : undefined) : ex;
      })
      .filter((v: any) => v !== undefined) as number[];
    return scs.length > 0 ? scs.reduce((a, b) => a + b, 0) / scs.length : 999;
  };

  const displayedStudents = active
    ? active.classroom.students
        .filter((st: any) => {
          const matchSearch =
            st.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
            st.nis.includes(studentSearch);
          return matchSearch && (onlyBelowKkm ? belowKkmStudentIds.has(st.id) : true);
        })
        .sort((a: any, b: any) =>
          sortMode === "lowest" ? getStudentAvg(a) - getStudentAvg(b) : a.name.localeCompare(b.name)
        )
    : [];

  const journalTodayDone = (data.dailyJournals || []).some((j: any) => j.date === date);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Spanduk Mode Guru Pengganti */}
      {isSubMode && (
        <div className="bg-amber-500 text-white rounded-2xl px-5 py-3.5 shadow-sm flex items-center justify-between">
          <p className="text-sm font-extrabold tracking-wide">
            ANDA SEDANG DALAM MODE GURU PENGGANTI (PIKET) — Hanya Presensi KBM Sementara
          </p>
          <button
            onClick={() => setIsSubMode(false)}
            className="bg-white text-amber-800 text-xs font-bold px-3 py-1.5 rounded-xl"
          >
            Kembali ke Kelas Saya
          </button>
        </div>
      )}

      {/* Ringkasan Jadwal & Kartu Kelas */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Portal Guru Mata Pelajaran</h1>
            <p className="text-xs text-slate-500">
              Presensi KBM, Asisten Cerdas Jurnal 4F, Penilaian Rubrik, & Leger Sikap.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setClaimOpen(true)}
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              <Plus className="h-4 w-4" /> Klaim Kelas
            </button>
            <button
              onClick={() => {
                setIsSubMode(!isSubMode);
                setTab("presensi");
              }}
              className={`flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl transition ${
                isSubMode ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              <Users className="h-4 w-4" />
              {isSubMode ? "Keluar Mode Pengganti" : "Mode Guru Pengganti (Piket)"}
            </button>
          </div>
        </div>

        {/* Kartu Kelas Lengkap + Jadwal Mengajar */}
        {!isSubMode && (
          <div className="flex gap-3 overflow-x-auto pb-1">
            {(data.assignments || []).map((a: any) => {
              const absenToday = a.attendances?.some((x: any) => x.date === date);
              return (
                <button
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={`p-3.5 rounded-2xl border text-left min-w-[240px] transition ${
                    active?.id === a.id
                      ? "bg-emerald-50 border-emerald-400"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <p className="font-bold text-sm text-slate-900">
                    {a.subject.name} • Kelas {a.classroom.name}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <Calendar className="h-3 w-3" /> {a.scheduleInfo || "Senin–Jumat"}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {a.classroom.students.length} Siswa • KKM {a.subject.kkm}
                  </p>
                  <span
                    className={`inline-block mt-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      absenToday ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    Hari Ini: {absenToday ? "Sudah Absen KBM" : "Belum Absen KBM"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="hidden gap-2 overflow-x-auto pt-1">
          {[
            { id: "beranda", label: "Beranda", icon: Home },
            { id: "presensi", label: "Presensi KBM", icon: ClipboardList },
            ...(!isSubMode
              ? [
                  { id: "jurnal", label: "Asisten Jurnal 4F", icon: BookOpen },
                  { id: "nilai", label: "Nilai & Leger", icon: FileSpreadsheet },
                  { id: "sikap", label: "Leger Sikap", icon: Sparkles },
                ]
              : []),
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap ${
                  tab === t.id ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
                {t.id === "jurnal" && (
                  <span
                    className={`ml-1 text-[10px] px-1.5 py-0.5 rounded-full ${
                      journalTodayDone
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-200 text-amber-900"
                    }`}
                  >
                    {journalTodayDone ? "Sudah" : "Belum"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 0: BERANDA GURU MAPEL */}
      {tab === "beranda" && (
        <div className="space-y-4">
          {/* Tombol Pintas 1-Klik */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setTab("presensi")}
              className="p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-left shadow-sm transition"
            >
              <ClipboardList className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-sm">Absen KBM Sekarang</p>
              <p className="text-xs text-emerald-100">Isi presensi kelas hari ini</p>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSubMode(false);
                setTab("jurnal");
              }}
              className="p-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-left shadow-sm transition"
            >
              <BookOpen className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-sm">Tulis Jurnal 4F</p>
              <p className="text-xs text-sky-100">
                Status hari ini: {journalTodayDone ? "Sudah diisi" : "Belum diisi"}
              </p>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSubMode(false);
                setTab("nilai");
              }}
              className="p-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-left shadow-sm transition"
            >
              <FileSpreadsheet className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-sm">Input Nilai & Leger</p>
              <p className="text-xs text-slate-300">Kelola rubrik & unduh leger</p>
            </button>
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            {/* Daftar Kelas Hari Ini (Sudah / Belum Absen KBM) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-sm sm:text-base text-slate-900">
                Status Presensi KBM Kelas Anda ({date})
              </h3>
              {(data.assignments || []).length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada kelas diampu. Gunakan tombol Klaim Kelas.</p>
              ) : (
                <div className="space-y-2">
                  {(data.assignments || []).map((a: any) => {
                    const absenToday = a.attendances?.some((at: any) => at.date === date);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setIsSubMode(false);
                          setSelectedId(a.id);
                          setTab("presensi");
                        }}
                        className="w-full p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 flex items-center justify-between gap-2 text-left transition"
                      >
                        <div>
                          <p className="font-bold text-sm text-slate-900">
                            {a.classroom.name} — {a.subject.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {a.scheduleInfo || "Senin–Jumat"} • {a.classroom.students.length} siswa
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${
                            absenToday
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {absenToday ? "Sudah Absen" : "Belum Absen"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pengingat Topik Draft & Grafik Rata-Rata Nilai Kelas */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              {(() => {
                const draftTopics = (data.assignments || []).flatMap((a: any) =>
                  (a.assessmentTopics || [])
                    .filter((t: any) => !t.isPublished)
                    .map((t: any) => ({
                      id: t.id,
                      assignmentId: a.id,
                      className: a.classroom.name,
                      subjectName: a.subject.name,
                      title: t.title,
                    }))
                );

                return (
                  <>
                    <div className="space-y-2">
                      <h3 className="font-bold text-sm sm:text-base text-slate-900">
                        Pengingat Topik Nilai Berstatus Draft ({draftTopics.length})
                      </h3>
                      {draftTopics.length === 0 ? (
                        <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                          Semua topik penilaian sudah diterbitkan ke siswa.
                        </p>
                      ) : (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {draftTopics.map((dt: any) => (
                            <button
                              key={dt.id}
                              type="button"
                              onClick={() => {
                                setIsSubMode(false);
                                setSelectedId(dt.assignmentId);
                                setTab("nilai");
                              }}
                              className="w-full p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex justify-between items-center text-xs text-left hover:bg-amber-100/70"
                            >
                              <span>
                                <b>{dt.className}</b> ({dt.subjectName}) — {dt.title}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold text-[10px]">
                                Draft
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <h4 className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                        <BarChart3 className="h-4 w-4 text-emerald-600" /> Grafik Rata-Rata Nilai per Kelas
                      </h4>
                      <div className="space-y-2 text-xs">
                        {(data.assignments || []).map((a: any) => {
                          const allSc = (a.assessmentTopics || []).flatMap((t: any) =>
                            (t.scores || []).map((s: any) => s.score)
                          );
                          const avg = allSc.length
                            ? Math.round(allSc.reduce((x: number, y: number) => x + y, 0) / allSc.length)
                            : 0;
                          return (
                            <div key={a.id} className="flex items-center gap-2">
                              <span className="w-24 font-semibold text-slate-700 truncate">
                                {a.classroom.name} ({a.subject.name})
                              </span>
                              <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    avg >= a.subject.kkm ? "bg-emerald-500" : "bg-amber-500"
                                  }`}
                                  style={{ width: `${Math.min(avg, 100)}%` }}
                                />
                              </div>
                              <span className="w-8 text-right font-bold text-slate-900">
                                {allSc.length ? avg : "-"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Pengumuman Sekolah untuk Guru */}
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

      {/* TAB 1: PRESENSI KBM */}
      {tab === "presensi" && active && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base">
                Presensi KBM — {active.subject.name} ({active.classroom.name})
              </h2>
              <p className="text-xs text-slate-500">
                Otomatis mengikuti status Sakit/Izin sebelumnya; default lainnya HADIR.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isSubMode && (
                <>
                  <select
                    value={subGradeFilter}
                    onChange={(e) => setSubGradeFilter(e.target.value)}
                    className="border rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="SEMUA">Semua Tingkat</option>
                    <option value="7">Kelas 7</option>
                    <option value="8">Kelas 8</option>
                    <option value="9">Kelas 9</option>
                  </select>
                  <select
                    value={active.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="border rounded-xl px-3 py-1.5 text-sm font-semibold"
                  >
                    {pool
                      .filter((p: any) =>
                        subGradeFilter === "SEMUA"
                          ? true
                          : p.classroom.name.startsWith(subGradeFilter)
                      )
                      .map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.classroom.name} — {p.subject.name} ({p.teacher.name})
                        </option>
                      ))}
                  </select>
                </>
              )}
              <select
                value={sessionHours}
                onChange={(e) => setSessionHours(e.target.value)}
                className="border rounded-xl px-3 py-1.5 text-sm"
              >
                {JP_OPTIONS.map((jp) => (
                  <option key={jp} value={jp}>
                    {jp}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={date}
                max={todayWib()}
                onChange={(e) => setDate(e.target.value)}
                className="border rounded-xl px-3 py-1.5 text-sm"
              />
              {dirty && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                  Belum Disimpan
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  const prevLogs = (active?.attendances || []).filter((a: any) => a.date < date);
                  if (prevLogs.length === 0) {
                    showToast("Belum ada data presensi sebelumnya untuk kelas ini.");
                    return;
                  }
                  const latestDate = prevLogs[0].date;
                  const latestRows = prevLogs.filter((a: any) => a.date === latestDate);
                  const nextMap: Record<string, string> = { ...attMap };
                  latestRows.forEach((r: any) => {
                    nextMap[r.studentId] = r.status;
                  });
                  setAttMap(nextMap);
                  setDirty(true);
                  showToast(`Presensi tanggal ${latestDate} berhasil disalin.`);
                }}
                className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1"
              >
                <Copy className="h-3.5 w-3.5" /> Salin Sebelumnya
              </button>
              <button
                onClick={saveAttendance}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5"
              >
                <Save className="h-3.5 w-3.5" /> Simpan Presensi
              </button>
              {!isSubMode && (
                <>
                  <a
                    href={`/api/guru/presensi-export?assignmentId=${active.id}&format=xlsx`}
                    className="bg-slate-900 text-white font-bold px-3 py-2 rounded-xl text-xs"
                  >
                    Rekap .XLSX
                  </a>
                  <button
                    type="button"
                    onClick={() =>
                      setPdfPreview({
                        pdfUrl: `/api/guru/presensi-export?assignmentId=${active.id}&format=pdf`,
                        xlsxUrl: `/api/guru/presensi-export?assignmentId=${active.id}&format=xlsx`,
                        title: `Pratinjau Rekap Presensi ${active.subject.name} (${active.classroom.name})`,
                      })
                    }
                    className="bg-rose-600 text-white font-bold px-3 py-2 rounded-xl text-xs"
                  >
                    Preview & Cetak .PDF
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Cari nama siswa..."
              className="border rounded-xl px-3.5 py-2 text-xs w-full sm:w-64"
            />
            <button
              type="button"
              onClick={() => {
                const reset: Record<string, string> = {};
                active.classroom.students.forEach((s: any) => (reset[s.id] = "HADIR"));
                setAttMap(reset);
                setDirty(true);
              }}
              className="text-xs font-bold bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl text-slate-700"
            >
              Reset: Hadir Semua
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {active.classroom.students
              .filter((st: any) =>
                st.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
                st.nis.includes(studentSearch)
              )
              .map((st: any) => {
              const isLate = (data.gateLateStudentIds || []).includes(st.id);
              const prior = data.priorExcusedMap?.[st.id];
              const disp = data.dispensasiMap?.[st.id];
              return (
                <div
                  key={st.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-sm flex flex-wrap items-center gap-2">
                      {st.name}
                      {st.isAbk && (
                        <span
                          title={st.specialSupportNote || "Siswa Berkebutuhan Khusus"}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 font-bold"
                        >
                          ABK
                        </span>
                      )}
                      {isLate && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">
                          Terlambat di Gerbang
                        </span>
                      )}
                      {prior && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold">
                          Info Sebelumnya: {prior}
                        </span>
                      )}
                      {disp && (
                        <button
                          type="button"
                          onClick={() => {
                            setDirty(true);
                            setAttMap({ ...attMap, [st.id]: "IZIN" });
                          }}
                          title="Klik untuk set status IZIN (Dispensasi Lomba)"
                          className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold hover:bg-indigo-200"
                        >
                          🏅 Dispensasi Lomba: {disp} (Set IZIN)
                        </button>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">NIS: {st.nis}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {["HADIR", "SAKIT", "IZIN", "ALPA", "TERLAMBAT"].map((status) => (
                      <button
                        key={status}
                        onClick={() => {
                          setDirty(true);
                          setAttMap({ ...attMap, [st.id]: status });
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          attMap[st.id] === status
                            ? status === "HADIR"
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-amber-500 text-white border-amber-500"
                            : "bg-white text-slate-600 border-slate-300"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                    <button
                      onClick={() => setTatibModal({ open: true, student: st })}
                      className="ml-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Lapor Tatib
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={saveAttendance}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-2.5 rounded-xl text-sm"
          >
            Simpan Presensi KBM
          </button>
        </div>
      )}

      {/* TAB 2: ASISTEN CERDAS JURNAL 4F HARIAN */}
      {tab === "jurnal" && !isSubMode && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={saveDailyJournal}
            className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-600" /> Asisten Jurnal 4F (1x per Hari)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPdfPreview({
                      pdfUrl: `/api/guru/presensi-export?type=jurnal&format=pdf`,
                      xlsxUrl: `/api/guru/presensi-export?type=jurnal&format=xlsx`,
                      title: "Pratinjau Rekap Jurnal Mengajar (4F)",
                    })
                  }
                  className="text-xs bg-rose-600 text-white px-3 py-1.5 rounded-xl font-bold"
                >
                  Cetak Jurnal .PDF
                </button>
                <button
                  type="button"
                  onClick={copyPreviousJournal}
                  className="text-xs bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-xl font-semibold flex items-center gap-1"
                >
                  <Copy className="h-3.5 w-3.5" /> Salin Kemarin
                </button>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="border rounded-xl px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Status Sesi KBM</label>
              <select
                value={jForm.sessionStatus}
                onChange={(e) => setJForm({ ...jForm, sessionStatus: e.target.value })}
                className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold bg-white"
              >
                <option value="NORMAL">KBM Normal</option>
                <option value="KEGIATAN_SEKOLAH">Kegiatan Sekolah (Upacara / Classmeeting)</option>
                <option value="JAM_KOSONG">Jam Kosong / Guru Berhalangan</option>
                <option value="TUGAS_PENGGANTI">Tugas Pengganti / Guru Piket</option>
              </select>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <p className="text-xs font-bold text-emerald-900">
                Klik Situasi Kelas (Otomatis Susun Kalimat 4F):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SMART_CHIPS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => applyChip(c)}
                    className="text-xs bg-white border border-emerald-300 text-emerald-800 px-2.5 py-1 rounded-full hover:bg-emerald-100 font-medium"
                  >
                    + {c.label}
                  </button>
                ))}
              </div>
            </div>

            <input
              required
              placeholder="Ringkasan Kelas & Mapel Hari Ini"
              value={jForm.classesSummary}
              onChange={(e) => {
                setDirty(true);
                setJForm({ ...jForm, classesSummary: e.target.value });
              }}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            {[
              {
                key: "facts",
                label: "F1 — Peristiwa Pembelajaran (Facts)",
                placeholder: "Tuliskan materi, kegiatan inti, dan jalannya KBM hari ini...",
              },
              {
                key: "feelings",
                label: "F2 — Perasaan & Suasana Kelas (Feelings)",
                placeholder: "Bagaimana antusiasme, keaktifan, dan suasana belajar siswa...",
              },
              {
                key: "findings",
                label: "F3 — Temuan & Kendala Pembelajaran (Findings)",
                placeholder: "Capaian baik, siswa yang perlu pendampingan, atau kendala waktu/alat...",
              },
              {
                key: "future",
                label: "F4 — Rencana Tindak Lanjut (Future)",
                placeholder: "Langkah perbaikan, pengayaan, atau tindak lanjut pertemuan berikutnya...",
              },
            ].map((f) => (
              <div key={f.key}>
                <label className="text-xs font-semibold text-slate-700">{f.label}</label>
                <textarea
                  required
                  rows={2}
                  placeholder={f.placeholder}
                  value={(jForm as any)[f.key]}
                  onChange={(e) => {
                    setDirty(true);
                    setJForm({ ...jForm, [f.key]: e.target.value });
                  }}
                  className="w-full border rounded-xl px-3 py-2 text-sm mt-1"
                />
              </div>
            ))}
            <button
              type="submit"
              disabled={submitting}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl text-sm"
            >
              {submitting ? "Menyimpan..." : "Simpan Jurnal Harian"}
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base">Arsip Jurnal 4F Saya</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={jFilterFrom}
                  onChange={(e) => setJFilterFrom(e.target.value)}
                  className="border rounded-xl px-2 py-1 text-xs"
                />
                <span className="text-xs text-slate-400">s.d.</span>
                <input
                  type="date"
                  value={jFilterTo}
                  onChange={(e) => setJFilterTo(e.target.value)}
                  className="border rounded-xl px-2 py-1 text-xs"
                />
                <button
                  onClick={downloadJournalsPdf}
                  className="flex items-center gap-1.5 bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-xl"
                >
                  <FileDown className="h-3.5 w-3.5" /> Unduh PDF
                </button>
              </div>
            </div>
            {(data.dailyJournals || []).map((j: any) => (
              <div key={j.id} className="p-3.5 rounded-2xl bg-slate-50 border text-xs space-y-1">
                <p className="font-bold text-sm text-slate-900">
                  {j.date} — {j.classesSummary}
                </p>
                <p><b>Facts:</b> {j.facts}</p>
                <p><b>Feelings:</b> {j.feelings}</p>
                <p><b>Findings:</b> {j.findings}</p>
                <p><b>Future:</b> {j.future}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: NILAI & LEGER */}
      {tab === "nilai" && !isSubMode && active && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-sm space-y-4">
          {/* Sakelar Mode: Input Nilai vs Lihat Nilai Tersimpan */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
              <button
                type="button"
                onClick={() => setNilaiView("input")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  nilaiView === "input"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Input Nilai
              </button>
              <button
                type="button"
                onClick={() => setNilaiView("saved")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                  nilaiView === "saved"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" /> Lihat Nilai Tersimpan
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRubricGuide((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-bold hover:bg-sky-100"
              >
                {showRubricGuide ? "Tutup Panduan Rubrik" : "Panduan Rubrik Kementerian"}
              </button>
              <button
                type="button"
                onClick={applyMinistryRubricsToAll}
                className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100"
              >
                Isi Rubrik Kementerian Otomatis
              </button>
            </div>
          </div>

          {showRubricGuide && (
            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2 text-xs">
              <p className="font-bold text-sky-900">
                Acuan Rubrik 4 Interval KKTP (Panduan Pembelajaran &amp; Asesmen Kurikulum Merdeka):
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {MINISTRY_RUBRIC_LEVELS.map((r) => (
                  <div key={r.code} className="p-2.5 rounded-xl bg-white border border-sky-100">
                    <p className="font-bold text-slate-900">
                      {r.rangeLabel} — {r.predicate} ({r.code})
                    </p>
                    <p className="text-slate-600 mt-0.5">{r.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3 Statistik Nilai Kelas */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
              <p className="text-[11px] font-semibold text-emerald-700">Rata-rata Kelas</p>
              <p className="text-xl font-extrabold text-emerald-900">{classAvg}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200">
              <p className="text-[11px] font-semibold text-sky-700">Nilai Tertinggi</p>
              <p className="text-xl font-extrabold text-sky-900">{classMax}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
              <p className="text-[11px] font-semibold text-amber-700">Nilai Terendah</p>
              <p className="text-xl font-extrabold text-amber-900">{classMin}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border">
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900">
                KKM {active.subject.name}: {active.subject.kkm} •{" "}
                <span className={belowKkmStudentIds.size > 0 ? "text-rose-600" : "text-emerald-600"}>
                  {belowKkmStudentIds.size} Siswa Belum Tuntas KKM
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Cari nama siswa..."
                  className="border rounded-xl px-3 py-1.5 text-xs bg-white w-44"
                />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as any)}
                  className="border rounded-xl px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="az">Urut: Abjad A-Z</option>
                  <option value="lowest">Urut: Nilai Terendah Dulu</option>
                </select>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyBelowKkm}
                    onChange={(e) => setOnlyBelowKkm(e.target.checked)}
                  />
                  Hanya Belum Tuntas KKM
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-emerald-800">
                  <input
                    type="checkbox"
                    checked={Boolean(active.useWeightedScore)}
                    onChange={async (e) => {
                      await fetch("/api/guru", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "UPDATE_WEIGHTS",
                          teachingAssignmentId: active.id,
                          useWeightedScore: e.target.checked,
                          formativeWeight: 60,
                          sumativeWeight: 40,
                        }),
                      });
                      showToast(
                        e.target.checked
                          ? "Bobot 60% Formatif : 40% Sumatif diaktifkan!"
                          : "Mode Rata-rata Murni diaktifkan."
                      );
                      await load();
                    }}
                  />
                  Aktifkan Bobot (60% Formatif : 40% Sumatif)
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {dirty && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                  Ada Perubahan Belum Disimpan
                </span>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={saveAllScores}
                className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-xl text-xs"
              >
                <Save className="h-3.5 w-3.5" /> {submitting ? "Menyimpan..." : "Simpan Semua Nilai"}
              </button>

              {/* Dropdown Unduh Leger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setLegerMenuOpen((v) => !v);
                    setCetakMenuOpen(false);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Unduh Leger{" "}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {legerMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-2xl shadow-lg py-1.5 z-30 text-xs">
                    <a
                      href={`/api/guru/leger?assignmentId=${active.id}&format=xlsx`}
                      onClick={() => setLegerMenuOpen(false)}
                      className="block px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-800"
                    >
                      Leger Lengkap (.XLSX)
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setLegerMenuOpen(false);
                        setPdfPreview({
                          pdfUrl: `/api/guru/leger?assignmentId=${active.id}&format=pdf`,
                          xlsxUrl: `/api/guru/leger?assignmentId=${active.id}&format=xlsx`,
                          title: `Pratinjau Leger Lengkap ${active.subject.name} (${active.classroom.name})`,
                        });
                      }}
                      className="w-full text-left block px-3.5 py-2 hover:bg-slate-50 font-semibold text-rose-700"
                    >
                      Preview Leger Lengkap (.PDF)
                    </button>
                    <a
                      href={`/api/guru/leger?assignmentId=${active.id}&format=csv`}
                      onClick={() => setLegerMenuOpen(false)}
                      className="block px-3.5 py-2 hover:bg-slate-50 font-semibold text-sky-700"
                    >
                      Leger Lengkap (.CSV)
                    </a>
                    <div className="my-1 border-t border-slate-100" />
                    <a
                      href={`/api/guru/leger?assignmentId=${active.id}&format=xlsx&mode=ringkas`}
                      onClick={() => setLegerMenuOpen(false)}
                      className="block px-3.5 py-2 hover:bg-slate-50 font-semibold text-emerald-800"
                    >
                      Ringkas Rapor (.XLSX)
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setLegerMenuOpen(false);
                        setPdfPreview({
                          pdfUrl: `/api/guru/leger?assignmentId=${active.id}&format=pdf&mode=ringkas`,
                          xlsxUrl: `/api/guru/leger?assignmentId=${active.id}&format=xlsx&mode=ringkas`,
                          title: `Pratinjau Leger Ringkas Rapor ${active.subject.name} (${active.classroom.name})`,
                        });
                      }}
                      className="w-full text-left block px-3.5 py-2 hover:bg-slate-50 font-semibold text-amber-700"
                    >
                      Preview Ringkas Rapor (.PDF)
                    </button>
                  </div>
                )}
              </div>

              {/* Dropdown Cetak / Impor */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setCetakMenuOpen((v) => !v);
                    setLegerMenuOpen(false);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-slate-300 text-slate-800 hover:bg-slate-100 flex items-center gap-1.5"
                >
                  <FileDown className="h-3.5 w-3.5" /> Cetak / Impor{" "}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {cetakMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-2xl shadow-lg py-1.5 z-30 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setCetakMenuOpen(false);
                        if (active.classroom.students.length === 0) {
                          alert("Kelas ini belum memiliki siswa, hubungi Admin untuk memasukkan siswa.");
                          return;
                        }
                        setFisikModalOpen(true);
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-800"
                    >
                      Cetak Daftar Nilai Fisik
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCetakMenuOpen(false);
                        if (active.classroom.students.length === 0) {
                          alert("Kelas ini belum memiliki siswa.");
                          return;
                        }
                        const rowsText = active.classroom.students
                          .map((s: any, i: number) => `${i + 1}\t${s.nis}\t${s.name}`)
                          .join("\n");
                        navigator.clipboard.writeText(`No\tNIS\tNama Siswa\n${rowsText}`);
                        showToast("Daftar Nama & NIS disalin! Siap ditempel ke Google Sheets / Excel.");
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-800"
                    >
                      Salin Nama & NIS (Excel/Sheets)
                    </button>
                    {active.assessmentTopics.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCetakMenuOpen(false);
                          setImportTopicId(active.assessmentTopics[0].id);
                          setImportModalOpen(true);
                        }}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-sky-700 border-t border-slate-100 mt-1 pt-2"
                      >
                        Impor Nilai Sheets / CSV
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/guru", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "CREATE_TOPIC",
                  teachingAssignmentId: active.id,
                  title: topicTitle,
                  category: topicCat,
                  approach: topicApproach,
                  kktpThreshold: Number(topicKktp || 75),
                  thresholdC: Number(topicC || 65),
                  thresholdB: Number(topicKktp || 75),
                  thresholdA: Number(topicA || 88),
                  date,
                  applyToAllClasses: applyTopicToAll,
                }),
              });
              const json = await res.json().catch(() => ({}));
              setTopicTitle("");
              setApplyTopicToAll(false);
              showToast(
                json.appliedCount > 1
                  ? `Topik penilaian ditambahkan ke ${json.appliedCount} kelas sekaligus.`
                  : "Topik penilaian ditambahkan."
              );
              await load();
            }}
            className="space-y-2"
          >
            <div className="flex flex-wrap gap-2">
              <input
                required
                value={topicTitle}
                onChange={(e) => setTopicTitle(e.target.value)}
                placeholder="Nama Topik / Rubrik Baru..."
                className="border rounded-xl px-3 py-2 text-sm flex-1 min-w-[200px]"
              />
              <select
                value={topicCat}
                onChange={(e) => setTopicCat(e.target.value)}
                className="border rounded-xl px-3 py-2 text-sm"
              >
                <option value="FORMATIF">Formatif</option>
                <option value="SUMATIF_MATERI">Sumatif Lingkup Materi</option>
                <option value="STS">STS (Tengah Semester)</option>
                <option value="SAS">SAS (Akhir Semester)</option>
                <option value="PRAKTIK">Praktik</option>
                <option value="PROYEK">Proyek</option>
              </select>
              <select
                value={topicApproach}
                onChange={(e) => setTopicApproach(e.target.value as any)}
                className="border rounded-xl px-3 py-2 text-sm"
              >
                <option value="RUBRIK">Pendekatan: Rubrik (D/C/B/A)</option>
                <option value="INTERVAL">Pendekatan: Interval KKTP</option>
                <option value="SKALA">Pendekatan: Skala 1–4</option>
              </select>
              <button
                type="submit"
                className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1"
              >
                <Plus className="h-4 w-4" /> Tambah Topik
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1 bg-slate-50 border rounded-xl px-2.5 py-1.5">
                <span className="font-semibold text-slate-600">KKTP (B):</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={topicKktp}
                  onChange={(e) => setTopicKktp(e.target.value)}
                  className="w-14 bg-white border rounded px-1.5 py-0.5 font-bold text-center"
                />
              </label>
              <label className="flex items-center gap-1 bg-slate-50 border rounded-xl px-2.5 py-1.5">
                <span className="font-semibold text-slate-600">Batas C:</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={topicC}
                  onChange={(e) => setTopicC(e.target.value)}
                  className="w-14 bg-white border rounded px-1.5 py-0.5 font-bold text-center"
                />
              </label>
              <label className="flex items-center gap-1 bg-slate-50 border rounded-xl px-2.5 py-1.5">
                <span className="font-semibold text-slate-600">Batas A:</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={topicA}
                  onChange={(e) => setTopicA(e.target.value)}
                  className="w-14 bg-white border rounded px-1.5 py-0.5 font-bold text-center"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={applyTopicToAll}
                onChange={(e) => setApplyTopicToAll(e.target.checked)}
              />
              Terapkan Topik Ini ke Semua Kelas yang Saya Ampu ({active.subject.name})
            </label>
          </form>

          {/* Navigasi Cepat Pindah Kelas */}
          {pool.length > 1 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (dirty && !confirm("Ada perubahan nilai yang belum disimpan. Pindah kelas tanpa menyimpan?")) return;
                  const idx = pool.findIndex((a: any) => a.id === active.id);
                  const prevIdx = (idx - 1 + pool.length) % pool.length;
                  setDirty(false);
                  setSelectedId(pool[prevIdx].id);
                }}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 font-bold flex items-center gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Sebelumnya
              </button>
              <span className="font-bold text-slate-700 text-center">
                {active.classroom.name} — {active.subject.name} (
                {pool.findIndex((a: any) => a.id === active.id) + 1}/{pool.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (dirty && !confirm("Ada perubahan nilai yang belum disimpan. Pindah kelas tanpa menyimpan?")) return;
                  const idx = pool.findIndex((a: any) => a.id === active.id);
                  const nextIdx = (idx + 1) % pool.length;
                  setDirty(false);
                  setSelectedId(pool[nextIdx].id);
                }}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 font-bold flex items-center gap-1"
              >
                Berikutnya <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <datalist id="rubric-presets">
            <option value="Sangat menguasai materi" />
            <option value="Sudah tuntas setelah remedial" />
            <option value="Perlu latihan soal cerita" />
            <option value="Aktif dan teliti dalam praktik" />
            <option value="Penyesuaian KKM inklusi" />
          </datalist>

          {/* MODE LIHAT NILAI TERSIMPAN (RINGKAS 1 BARIS PER SISWA + FILTER CEPAT) */}
          {nilaiView === "saved" && (() => {
            const topicsToShow =
              savedTopicFilter === "ALL"
                ? active.assessmentTopics
                : active.assessmentTopics.filter((t: any) => t.id === savedTopicFilter);

            const filteredSavedStudents = displayedStudents.filter((st: any) => {
              const stAvgRaw = getStudentAvg(st);
              const stFinal = stAvgRaw === 999 ? null : Math.round(stAvgRaw);
              if (savedStatusFilter === "UNGRADED") {
                return topicsToShow.some((t: any) => !t.scores.some((s: any) => s.studentId === st.id));
              }
              if (savedStatusFilter === "BELOW_KKM") {
                return stFinal !== null && stFinal < active.subject.kkm;
              }
              if (savedStatusFilter === "REMEDIAL") {
                return topicsToShow.some((t: any) =>
                  t.scores.some((s: any) => s.studentId === st.id && s.isRemedial)
                );
              }
              return true;
            });

            const allExpanded =
              filteredSavedStudents.length > 0 &&
              filteredSavedStudents.every((s: any) => expandedSavedIds[s.id]);

            return (
              <div className="space-y-3">
                {/* Filter Bar Riwayat Nilai Tersimpan */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={savedTopicFilter}
                      onChange={(e) => setSavedTopicFilter(e.target.value)}
                      className="border rounded-xl px-3 py-1.5 bg-white font-semibold"
                    >
                      <option value="ALL">Semua Topik ({active.assessmentTopics.length})</option>
                      {active.assessmentTopics.map((t: any) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.isPublished ? "Terbit" : "Draft"})
                        </option>
                      ))}
                    </select>
                    <select
                      value={savedStatusFilter}
                      onChange={(e) => setSavedStatusFilter(e.target.value as any)}
                      className="border rounded-xl px-3 py-1.5 bg-white font-semibold"
                    >
                      <option value="ALL">Semua Status ({displayedStudents.length})</option>
                      <option value="UNGRADED">Ada Nilai Kosong / Belum Dinilai</option>
                      <option value="BELOW_KKM">Di Bawah KKM (&lt; {active.subject.kkm})</option>
                      <option value="REMEDIAL">Sudah Remedial</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, boolean> = {};
                      if (!allExpanded) {
                        filteredSavedStudents.forEach((s: any) => {
                          next[s.id] = true;
                        });
                      }
                      setExpandedSavedIds(next);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100"
                  >
                    {allExpanded ? "Tutup Semua Rincian" : "Buka Semua Rincian"}
                  </button>
                </div>

                {active.assessmentTopics.length === 0 ? (
                  <p className="text-sm text-slate-400">Belum ada topik penilaian pada kelas ini.</p>
                ) : filteredSavedStudents.length === 0 ? (
                  <p className="text-sm text-slate-500 p-4 rounded-2xl bg-slate-50 border text-center">
                    Tidak ada siswa yang sesuai filter saat ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    {filteredSavedStudents.map((st: any) => {
                      const stAvgRaw = getStudentAvg(st);
                      const stFinal = stAvgRaw === 999 ? null : Math.round(stAvgRaw);
                      const finalRubric = stFinal !== null ? getMinistryRubricByScore(stFinal) : null;
                      const filledTopicsCount = topicsToShow.filter((t: any) =>
                        t.scores.some((s: any) => s.studentId === st.id)
                      ).length;
                      const isExpanded = !!expandedSavedIds[st.id];

                      return (
                        <div key={st.id} className="bg-white">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSavedIds((prev) => ({
                                ...prev,
                                [st.id]: !prev[st.id],
                              }))
                            }
                            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-slate-50 transition"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-slate-900 truncate">{st.name}</p>
                              <p className="text-[11px] text-slate-500">
                                NIS: {st.nis} • {filledTopicsCount}/{topicsToShow.length} topik terisi
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-xs font-extrabold px-2.5 py-1 rounded-xl ${
                                  stFinal !== null && stFinal < active.subject.kkm
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {stFinal ?? "-"} {finalRubric ? `(${finalRubric.code})` : ""}
                              </span>
                              <ChevronDown
                                className={`h-4 w-4 text-slate-400 transition-transform ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="px-4 pb-4 pt-1 bg-slate-50/70 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 border-t border-slate-100">
                              {topicsToShow.map((t: any) => {
                                const saved = t.scores.find((s: any) => s.studentId === st.id);
                                return (
                                  <div
                                    key={t.id}
                                    className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-bold text-slate-800 truncate">
                                        {t.title}
                                      </span>
                                      <span
                                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                                          t.isPublished
                                            ? "bg-emerald-600 text-white"
                                            : "bg-slate-200 text-slate-700"
                                        }`}
                                      >
                                        {t.isPublished ? "Terbit" : "Draft"}
                                      </span>
                                    </div>
                                    {saved ? (
                                      <>
                                        <div className="flex items-center justify-between">
                                          <span className="text-base font-extrabold text-emerald-700">
                                            {saved.isMakeUp || saved.score == null
                                              ? "Susulan (-)"
                                              : `${saved.score} (${saved.gradeLetter || "-"})`}
                                          </span>
                                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                            <CheckCircle2 className="h-3 w-3" /> Tersimpan
                                          </span>
                                        </div>
                                        {saved.isRemedial && (
                                          <p className="text-[10px] font-semibold text-amber-700">
                                            {saved.initialScore != null
                                              ? `Awal: ${saved.initialScore} → Remedial: ${saved.score}`
                                              : "Sudah Remedial"}
                                          </p>
                                        )}
                                        {saved.rubricNote && (
                                          <p className="text-[11px] text-slate-600">{saved.rubricNote}</p>
                                        )}
                                      </>
                                    ) : (
                                      <p className="text-[11px] text-slate-400 italic">Belum dinilai</p>
                                    )}
                                  </div>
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
            );
          })()}

          {/* Tampilan Kartu Ramah HP (Input Per-Topik ke Bawah + Edit/Hapus/Terbitkan Topik + Rubrik) */}
          {nilaiView === "input" && active.assessmentTopics.length > 0 && (() => {
            const currentMobileTopic =
              active.assessmentTopics.find((x: any) => x.id === mobileTopicId) ||
              active.assessmentTopics[0];
            return (
              <div className="md:hidden space-y-3">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <select
                    value={currentMobileTopic?.id || ""}
                    onChange={(e) => setMobileTopicId(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2 text-sm font-bold bg-white"
                  >
                    {active.assessmentTopics.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.category}) — {t.isPublished ? "Terbit" : "Draft"}
                      </option>
                    ))}
                  </select>

                  {currentMobileTopic && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                          currentMobileTopic.isPublished
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        Status: {currentMobileTopic.isPublished ? "Terbit" : "Draft"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditTopicModal({ ...currentMobileTopic })}
                          className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 font-bold text-slate-700 flex items-center gap-1"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (
                              !confirm(
                                `Hapus topik "${currentMobileTopic.title}" beserta seluruh nilainya?`
                              )
                            )
                              return;
                            const res = await fetch("/api/guru", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "DELETE_TOPIC",
                                topicId: currentMobileTopic.id,
                              }),
                            });
                            if (!res.ok) {
                              showToast("Gagal menghapus topik.");
                              return;
                            }
                            setMobileTopicId("");
                            showToast("Topik berhasil dihapus.");
                            await load();
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 font-bold text-rose-700 flex items-center gap-1"
                        >
                          <Trash2 className="h-3 w-3" /> Hapus
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch("/api/guru", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "TOGGLE_PUBLISH_TOPIC",
                                topicId: currentMobileTopic.id,
                                isPublished: !currentMobileTopic.isPublished,
                              }),
                            });
                            if (res.ok) {
                              showToast(
                                currentMobileTopic.isPublished
                                  ? "Nilai disembunyikan dari siswa."
                                  : "Nilai diterbitkan ke Siswa & Orang Tua!"
                              );
                              await load();
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-xl font-bold flex items-center gap-1 ${
                            currentMobileTopic.isPublished
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {currentMobileTopic.isPublished ? (
                            <Eye className="h-3 w-3" />
                          ) : (
                            <EyeOff className="h-3 w-3" />
                          )}
                          {currentMobileTopic.isPublished ? "Terbit" : "Terbitkan"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {currentMobileTopic && (() => {
                  let hadirCnt = 0;
                  let susulanCnt = 0;
                  let tuntasCnt = 0;
                  let bimbinganCnt = 0;
                  const validVals: number[] = [];
                  displayedStudents.forEach((st: any) => {
                    const key = `${currentMobileTopic.id}_${st.id}`;
                    const ex = currentMobileTopic.scores.find((s: any) => s.studentId === st.id);
                    const absOnDate = (active.attendances || []).some(
                      (a: any) =>
                        a.studentId === st.id &&
                        a.date === currentMobileTopic.date &&
                        ["SAKIT", "IZIN", "ALPA"].includes(a.status)
                    );
                    const isSus =
                      makeUpDraft[key] !== undefined
                        ? makeUpDraft[key]
                        : ex
                          ? Boolean(ex.isMakeUp)
                          : absOnDate;
                    const raw =
                      scoreDraft[key] !== undefined
                        ? scoreDraft[key]
                        : ex && ex.score != null
                          ? String(ex.score)
                          : "";
                    if (isSus && raw === "") {
                      susulanCnt++;
                    } else {
                      hadirCnt++;
                      if (raw !== "" && !Number.isNaN(Number(raw))) {
                        const n = Number(raw);
                        validVals.push(n);
                        const ev = evaluateKktp(n, currentMobileTopic, false);
                        if (ev.passed) tuntasCnt++;
                        else bimbinganCnt++;
                      }
                    }
                  });
                  const avgClass =
                    validVals.length > 0
                      ? (validVals.reduce((a, b) => a + b, 0) / validVals.length).toFixed(1)
                      : "-";
                  return (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
                      <div className="p-2 rounded-xl bg-slate-50 border">
                        <p className="text-slate-500">Total</p>
                        <p className="font-extrabold text-slate-900">{displayedStudents.length}</p>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                        <p className="text-emerald-700">Hadir</p>
                        <p className="font-extrabold text-emerald-900">{hadirCnt}</p>
                      </div>
                      <div className="p-2 rounded-xl bg-amber-50 border border-amber-200">
                        <p className="text-amber-700">Susulan</p>
                        <p className="font-extrabold text-amber-900">{susulanCnt}</p>
                      </div>
                      <div className="p-2 rounded-xl bg-sky-50 border border-sky-200">
                        <p className="text-sky-700">Rata-Rata</p>
                        <p className="font-extrabold text-sky-900">{avgClass}</p>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                        <p className="text-emerald-700">Tuntas KKTP</p>
                        <p className="font-extrabold text-emerald-900">{tuntasCnt}</p>
                      </div>
                      <div className="p-2 rounded-xl bg-rose-50 border border-rose-200">
                        <p className="text-rose-700">Bimbingan</p>
                        <p className="font-extrabold text-rose-900">{bimbinganCnt}</p>
                      </div>
                    </div>
                  );
                })()}

                {displayedStudents.map((st: any) => {
                  const tId = currentMobileTopic?.id;
                  const existing = currentMobileTopic?.scores.find(
                    (s: any) => s.studentId === st.id
                  );
                  const key = `${tId}_${st.id}`;
                  const absRecord = (active.attendances || []).find(
                    (a: any) =>
                      a.studentId === st.id &&
                      a.date === currentMobileTopic?.date &&
                      ["SAKIT", "IZIN", "ALPA"].includes(a.status)
                  );
                  const isSusulan =
                    makeUpDraft[key] !== undefined
                      ? makeUpDraft[key]
                      : existing
                        ? Boolean(existing.isMakeUp)
                        : Boolean(absRecord);
                  const val =
                    scoreDraft[key] !== undefined
                      ? scoreDraft[key]
                      : existing && existing.score != null
                      ? String(existing.score)
                      : "";
                  const evalLive = evaluateKktp(
                    val === "" ? null : Number(val),
                    currentMobileTopic,
                    isSusulan && val === ""
                  );
                  const isRem = remedialDraft[key] ?? existing?.isRemedial ?? false;
                  const rNote = noteDraft[key] ?? existing?.rubricNote ?? "";
                  const isInvalid =
                    val !== "" && (Number.isNaN(Number(val)) || Number(val) < 0 || Number(val) > 100);
                  const isSavedClean = existing && scoreDraft[key] === undefined && noteDraft[key] === undefined;
                  return (
                    <div key={st.id} className="p-3.5 rounded-2xl bg-slate-50 border space-y-2.5">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm">{st.name}</span>
                            {isSavedClean && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                                Tersimpan ✓
                              </span>
                            )}
                            {absRecord && (
                              <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                                Absen ({absRecord.status})
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                evalLive.letter === "-"
                                  ? "bg-amber-100 text-amber-800"
                                  : evalLive.passed
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {evalLive.letter} • {evalLive.levelLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{evalLive.followUp}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setDirty(true);
                              setMakeUpDraft((p) => ({ ...p, [key]: !isSusulan }));
                            }}
                            className="mt-1 text-[10px] font-bold text-sky-700 underline"
                          >
                            {isSusulan ? "Batalkan Susulan (Isi Nilai)" : "Tandai Susulan"}
                          </button>
                          {existing?.isRemedial && existing?.initialScore != null && (
                            <p className="text-[11px] font-semibold text-amber-700">
                              Awal: {existing.initialScore} → Remedial: {val}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={val}
                            onChange={(e) => {
                              setDirty(true);
                              setScoreDraft({ ...scoreDraft, [key]: e.target.value });
                            }}
                            className={`w-20 border rounded-xl px-3 py-1.5 text-sm font-bold bg-white ${
                              isInvalid ? "border-rose-500 bg-rose-50 text-rose-700 ring-2 ring-rose-300" : ""
                            }`}
                          />
                          {isInvalid && (
                            <p className="text-[10px] font-bold text-rose-600 mt-0.5">Nilai 0–100</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <select
                          value=""
                          onChange={(e) => {
                            const lvl = MINISTRY_RUBRIC_LEVELS.find((x) => x.code === e.target.value);
                            if (!lvl) return;
                            setDirty(true);
                            setNoteDraft((prev) => ({ ...prev, [key]: lvl.description }));
                            if (val === "") {
                              setScoreDraft((prev) => ({
                                ...prev,
                                [key]: String(lvl.suggestedScore),
                              }));
                            }
                          }}
                          className="flex-1 border rounded-xl px-2.5 py-1.5 text-xs bg-white font-semibold text-slate-700"
                        >
                          <option value="">Pilih Cepat Rubrik Kementerian...</option>
                          {MINISTRY_RUBRIC_LEVELS.map((r) => (
                            <option key={r.code} value={r.code}>
                              {r.predicate} ({r.rangeLabel})
                            </option>
                          ))}
                        </select>
                        <label className="text-xs flex items-center gap-1.5 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isRem}
                            onChange={(e) => {
                              setDirty(true);
                              setRemedialDraft({ ...remedialDraft, [key]: e.target.checked });
                            }}
                          />
                          Remedial
                        </label>
                      </div>

                      <input
                        type="text"
                        list="rubric-presets"
                        value={rNote}
                        onChange={(e) => {
                          setDirty(true);
                          setNoteDraft({ ...noteDraft, [key]: e.target.value });
                        }}
                        placeholder="Catatan rubrik capaian..."
                        className="w-full border rounded-xl px-3 py-1.5 text-xs bg-white"
                      />
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {nilaiView === "input" && (
          <div className="hidden md:block overflow-x-auto max-h-[500px]">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 bg-slate-100 z-20">
                <tr className="text-left">
                  <th className="p-3 border sticky left-0 bg-slate-100 z-30 min-w-[170px]">Nama Siswa</th>
                  {active.assessmentTopics.map((t: any) => (
                    <th key={t.id} className="p-3 border min-w-[205px]">
                      <div className="flex items-center justify-between gap-1">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-xs">{t.title}</p>
                            <span
                              className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                                t.isPublished
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {t.isPublished ? "Terbit" : "Draft"}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500">{t.category}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditTopicModal({ ...t })}
                            className="p-1 rounded hover:bg-slate-200 text-slate-600"
                            title="Edit Topik"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm(`Hapus topik "${t.title}" beserta seluruh nilainya?`)) return;
                              await fetch("/api/guru", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "DELETE_TOPIC", topicId: t.id }),
                              });
                              showToast("Topik dihapus.");
                              await load();
                            }}
                            className="p-1 rounded hover:bg-rose-100 text-rose-600"
                            title="Hapus Topik"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const totalStudents = active.classroom.students.length;
                              const filledCount = active.classroom.students.filter((st: any) => {
                                const k = `${t.id}_${st.id}`;
                                const ex = t.scores.find((s: any) => s.studentId === st.id);
                                return scoreDraft[k] !== undefined
                                  ? scoreDraft[k] !== ""
                                  : Boolean(ex);
                              }).length;

                              if (
                                !t.isPublished &&
                                !confirm(
                                  `${filledCount} dari ${totalStudents} siswa sudah dinilai pada "${t.title}". Yakin terbitkan ke Siswa & Orang Tua?`
                                )
                              ) {
                                return;
                              }

                              await fetch("/api/guru", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "TOGGLE_PUBLISH_TOPIC",
                                  topicId: t.id,
                                  isPublished: !t.isPublished,
                                }),
                              });
                              showToast(
                                t.isPublished
                                  ? "Nilai disembunyikan dari siswa."
                                  : "Nilai diterbitkan ke Siswa & Orang Tua!"
                              );
                              await load();
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 ${
                              t.isPublished
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {t.isPublished ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            {t.isPublished ? "Terbit" : "Terbitkan"}
                          </button>
                        </div>
                      </div>
                    </th>
                  ))}
                  <th className="p-3 border text-center min-w-[90px] bg-emerald-50 text-emerald-900">
                    Nilai Akhir
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayedStudents.map((st: any, idx: number) => {
                  const stAvgRaw = getStudentAvg(st);
                  const stFinal = stAvgRaw === 999 ? "-" : Math.round(stAvgRaw);
                  return (
                  <tr key={st.id} className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                    <td
                      className={`p-3 border font-semibold sticky left-0 z-10 ${
                        idx % 2 === 1 ? "bg-slate-50" : "bg-white"
                      }`}
                    >
                      {st.name}
                    </td>
                    {active.assessmentTopics.map((t: any, tIdx: number) => {
                      const existing = t.scores.find((s: any) => s.studentId === st.id);
                      const key = `${t.id}_${st.id}`;
                      const val =
                        scoreDraft[key] !== undefined
                          ? scoreDraft[key]
                          : existing
                          ? String(existing.score)
                          : "";
                      const isRem = remedialDraft[key] ?? existing?.isRemedial ?? false;
                      const rNote = noteDraft[key] ?? existing?.rubricNote ?? "";
                      const isInvalid =
                        val !== "" && (Number.isNaN(Number(val)) || Number(val) < 0 || Number(val) > 100);
                      const isBelow = !isInvalid && val !== "" && Number(val) < active.subject.kkm;
                      return (
                        <td
                          key={t.id}
                          className={`p-2 border space-y-1 ${isInvalid || isBelow ? "bg-rose-50" : ""}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              data-cell={`${tIdx}-${idx}`}
                              value={val}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === "ArrowDown") {
                                  e.preventDefault();
                                  const next = document.querySelector<HTMLInputElement>(
                                    `input[data-cell="${tIdx}-${idx + 1}"]`
                                  );
                                  next?.focus();
                                  next?.select();
                                } else if (e.key === "ArrowUp") {
                                  e.preventDefault();
                                  const prev = document.querySelector<HTMLInputElement>(
                                    `input[data-cell="${tIdx}-${idx - 1}"]`
                                  );
                                  prev?.focus();
                                  prev?.select();
                                }
                              }}
                              onChange={(e) => {
                                setDirty(true);
                                setScoreDraft({ ...scoreDraft, [key]: e.target.value });
                              }}
                              className={`w-16 border rounded-lg px-2 py-1 text-sm ${
                                isInvalid
                                  ? "border-rose-500 bg-rose-50 text-rose-700 font-bold ring-2 ring-rose-300"
                                  : isBelow
                                  ? "border-rose-300 bg-white text-rose-700 font-bold"
                                  : ""
                              }`}
                            />
                            {val !== "" && (
                              <span
                                className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded ${
                                  Number(val) >= 90
                                    ? "bg-emerald-100 text-emerald-800"
                                    : Number(val) >= 75
                                    ? "bg-sky-100 text-sky-800"
                                    : Number(val) >= 61
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {Number(val) >= 90
                                  ? "SB"
                                  : Number(val) >= 75
                                  ? "B"
                                  : Number(val) >= 61
                                  ? "C"
                                  : "PB"}
                              </span>
                            )}
                            <label className="text-[10px] flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isRem}
                                onChange={(e) => {
                                  setDirty(true);
                                  setRemedialDraft({ ...remedialDraft, [key]: e.target.checked });
                                }}
                              />
                              Remedial
                            </label>
                          </div>
                          {isInvalid && (
                            <p className="text-[10px] font-bold text-rose-600">Nilai harus 0–100</p>
                          )}
                          {existing?.isRemedial && existing?.initialScore != null && (
                            <p className="text-[10px] font-semibold text-amber-700">
                              Awal: {existing.initialScore} → Remedial: {val}
                            </p>
                          )}
                          <input
                            type="text"
                            list="rubric-presets"
                            value={rNote}
                            onChange={(e) => {
                              setDirty(true);
                              setNoteDraft({ ...noteDraft, [key]: e.target.value });
                            }}
                            placeholder="Catatan rubrik (pilih/ketik)..."
                            className="w-full border rounded-lg px-2 py-1 text-[11px] bg-white"
                          />
                        </td>
                      );
                    })}
                    <td className="p-3 border text-center font-extrabold text-base bg-emerald-50/60 text-emerald-900">
                      {stFinal}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}

          {nilaiView === "input" && (
            <button
              type="button"
              disabled={submitting}
              onClick={saveAllScores}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold px-6 py-2.5 rounded-xl text-sm"
            >
              <Save className="h-4 w-4" />{" "}
              {submitting ? "Menyimpan..." : "Simpan Semua Nilai Sekaligus"}
            </button>
          )}
        </div>
      )}

      {/* TAB 4: LEGER SIKAP */}
      {tab === "sikap" && !isSubMode && active && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base">
              Leger Sikap — {active.subject.name} ({active.classroom.name})
            </h2>
            <button
              onClick={saveAttitudes}
              className="bg-emerald-600 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5"
            >
              <Save className="h-3.5 w-3.5" /> Simpan Leger Sikap
            </button>
          </div>
          <div className="space-y-2.5">
            {active.classroom.students.map((st: any) => (
              <div
                key={st.id}
                className="p-3 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <span className="font-semibold text-sm">{st.name}</span>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={attitudeDraft[st.id]?.predicate || "Baik"}
                    onChange={(e) =>
                      setAttitudeDraft({
                        ...attitudeDraft,
                        [st.id]: { ...attitudeDraft[st.id], predicate: e.target.value },
                      })
                    }
                    className="border rounded-xl px-3 py-1.5 text-sm bg-white"
                  >
                    <option value="Sangat Baik">Sangat Baik</option>
                    <option value="Baik">Baik</option>
                    <option value="Cukup">Cukup</option>
                    <option value="Perlu Bimbingan">Perlu Bimbingan</option>
                  </select>
                  <input
                    type="text"
                    value={attitudeDraft[st.id]?.note || ""}
                    onChange={(e) =>
                      setAttitudeDraft({
                        ...attitudeDraft,
                        [st.id]: { ...attitudeDraft[st.id], note: e.target.value },
                      })
                    }
                    placeholder="Catatan sikap..."
                    className="border rounded-xl px-3 py-1.5 text-sm bg-white w-56"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL EDIT TOPIK */}
      {editTopicModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/guru", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "EDIT_TOPIC",
                  topicId: editTopicModal.id,
                  title: editTopicModal.title,
                  category: editTopicModal.category,
                }),
              });
              if (!res.ok) {
                showToast("Gagal memperbarui topik penilaian.");
                return;
              }
              setEditTopicModal(null);
              showToast("Topik penilaian diperbarui!");
              await load();
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-3"
          >
            <h3 className="font-bold text-base">Edit Topik Penilaian</h3>
            <input
              required
              value={editTopicModal.title}
              onChange={(e) => setEditTopicModal({ ...editTopicModal, title: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <select
              value={editTopicModal.category}
              onChange={(e) => setEditTopicModal({ ...editTopicModal, category: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              <option value="FORMATIF">Formatif</option>
              <option value="SUMATIF_MATERI">Sumatif Lingkup Materi</option>
              <option value="STS">STS (Tengah Semester)</option>
              <option value="SAS">SAS (Akhir Semester)</option>
              <option value="PRAKTIK">Praktik</option>
              <option value="PROYEK">Proyek</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditTopicModal(null)}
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

      {/* MODAL IMPOR NILAI GOOGLE SHEETS / CSV */}
      {importModalOpen && active && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3">
            <h3 className="font-bold text-base">Impor Nilai dari Google Sheets / CSV</h3>
            <p className="text-xs text-slate-500">
              Pilih topik tujuan lalu tempel baris dengan format: <code>NIS,Nilai</code> (dipisah koma atau tab).
            </p>
            <select
              value={importTopicId}
              onChange={(e) => setImportTopicId(e.target.value)}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {active.assessmentTopics.map((t: any) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.category})
                </option>
              ))}
            </select>
            <TemplateImportBar
              type="nilai"
              label="Unduh Template atau Upload File Nilai (.xlsx / .csv):"
              onParsedRows={(parsed) => {
                const nextDraft = { ...scoreDraft };
                let matched = 0;
                parsed.forEach((cols) => {
                  const nisRaw = (cols[0] || "").trim();
                  const scoreRaw = (cols[cols.length - 1] || "").trim();
                  const st = active.classroom.students.find((s: any) => s.nis === nisRaw);
                  if (st && scoreRaw && !isNaN(Number(scoreRaw))) {
                    nextDraft[`${importTopicId}_${st.id}`] = scoreRaw;
                    matched++;
                  }
                });
                setScoreDraft(nextDraft);
                setDirty(true);
                setImportModalOpen(false);
                showToast(`${matched} nilai dari file berhasil ditempel! Klik Simpan Semua Nilai.`);
              }}
            />
            <textarea
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={"24001,90\n24002,85\n24003,75"}
              className="w-full border rounded-xl px-3 py-2 text-xs font-mono"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const lines = importText
                    .split(/\r?\n/)
                    .map((l) => l.trim())
                    .filter(Boolean);
                  const nextDraft = { ...scoreDraft };
                  let matched = 0;
                  lines.forEach((line) => {
                    const [nisRaw, scoreRaw] = line.split(/[,\t;]/).map((s) => s.trim());
                    const st = active.classroom.students.find((s: any) => s.nis === nisRaw);
                    if (st && scoreRaw && !isNaN(Number(scoreRaw))) {
                      nextDraft[`${importTopicId}_${st.id}`] = scoreRaw;
                      matched++;
                    }
                  });
                  setScoreDraft(nextDraft);
                  setDirty(true);
                  setImportModalOpen(false);
                  setImportText("");
                  showToast(`${matched} nilai berhasil ditempel ke tabel! Klik Simpan Semua Nilai.`);
                }}
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Tempel ke Tabel
              </button>
            </div>
          </div>

          {/* Jadwal Mengajar Mingguan (Anti-Bentrok) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900">
                  Jadwal Mengajar Mingguan Saya (Anti-Bentrok)
                </h3>
                <p className="text-xs text-slate-500">
                  Opsional: isi slot hari &amp; jam pelajaran Anda. Sistem otomatis mencegah bentrok dengan mapel lain di kelas yang sama.
                </p>
              </div>
            </div>
            {(data.assignments || []).length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const taId = schedForm.teachingAssignmentId || data.assignments[0].id;
                  const res = await fetch("/api/guru", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "SAVE_SCHEDULE",
                      teachingAssignmentId: taId,
                      dayOfWeek: schedForm.dayOfWeek,
                      period: schedForm.period,
                    }),
                  });
                  const d = await res.json();
                  if (!res.ok) {
                    showToast(d.error || "Jadwal bentrok / gagal disimpan.");
                    return;
                  }
                  showToast("Slot jadwal mingguan disimpan!");
                  await load();
                }}
                className="grid sm:grid-cols-4 gap-2 text-xs"
              >
                <select
                  value={schedForm.teachingAssignmentId || data.assignments[0]?.id || ""}
                  onChange={(e) =>
                    setSchedForm({ ...schedForm, teachingAssignmentId: e.target.value })
                  }
                  className="border rounded-xl px-3 py-2 bg-white"
                >
                  {(data.assignments || []).map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.classroom.name} — {a.subject.name}
                    </option>
                  ))}
                </select>
                <select
                  value={schedForm.dayOfWeek}
                  onChange={(e) =>
                    setSchedForm({ ...schedForm, dayOfWeek: Number(e.target.value) })
                  }
                  className="border rounded-xl px-3 py-2 bg-white"
                >
                  {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"].map((day, idx) => (
                    <option key={day} value={idx + 1}>
                      {day}
                    </option>
                  ))}
                </select>
                <select
                  value={schedForm.period}
                  onChange={(e) =>
                    setSchedForm({ ...schedForm, period: Number(e.target.value) })
                  }
                  className="border rounded-xl px-3 py-2 bg-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((p) => (
                    <option key={p} value={p}>
                      Jam ke-{p}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl px-3 py-2"
                >
                  + Tambah Slot Jadwal
                </button>
              </form>
            )}
            <div className="flex flex-wrap gap-2">
              {(data.assignments || []).flatMap((a: any) =>
                (a.weeklySchedules || []).map((ws: any) => {
                  const dayLabel = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][
                    ws.dayOfWeek - 1
                  ];
                  return (
                    <div
                      key={ws.id}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center gap-2"
                    >
                      <span>
                        <b>{dayLabel}</b> JP {ws.period} • {a.classroom.name} ({a.subject.name})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/guru", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "DELETE_SCHEDULE", scheduleId: ws.id }),
                          });
                          showToast("Slot jadwal dihapus.");
                          await load();
                        }}
                        className="text-rose-600 font-bold"
                        title="Hapus slot"
                      >
                        ✕
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DAFTAR NILAI FISIK */}
      {fisikModalOpen && active && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-bold text-base">
              Cetak / Unduh Daftar Nilai Fisik — {active.subject.name} ({active.classroom.name})
            </h3>
            <p className="text-xs text-slate-500">
              Format A4 Tegak (nyaman di papan jalan), lengkap No, NIS, Nama Siswa (* inklusi), L/P, Kop Sekolah, & Tanda Tangan Guru.
            </p>
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-2xl bg-slate-50 border space-y-2">
                <p className="font-bold text-sm">1. Lembar Kosong Baru (6 Kolom Nilai + Catatan)</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFisikModalOpen(false);
                      setPdfPreview({
                        pdfUrl: `/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=kosong&format=pdf`,
                        xlsxUrl: `/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=kosong&format=xlsx`,
                        title: `Pratinjau Daftar Nilai Fisik Kosong — ${active.classroom.name}`,
                      });
                    }}
                    className="flex-1 text-center bg-rose-600 text-white text-xs font-bold py-2 rounded-xl"
                  >
                    Preview & Cetak PDF (A4)
                  </button>
                  <a
                    href={`/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=kosong&format=xlsx`}
                    onClick={() => setFisikModalOpen(false)}
                    className="flex-1 text-center bg-emerald-600 text-white text-xs font-bold py-2 rounded-xl"
                  >
                    Unduh Excel (.XLSX)
                  </a>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border space-y-2">
                <p className="font-bold text-sm">2. Lembar Lanjutan (Topik Lama + 3 Kolom Kosong)</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFisikModalOpen(false);
                      setPdfPreview({
                        pdfUrl: `/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=lanjutan&format=pdf`,
                        xlsxUrl: `/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=lanjutan&format=xlsx`,
                        title: `Pratinjau Daftar Nilai Fisik Lanjutan — ${active.classroom.name}`,
                      });
                    }}
                    className="flex-1 text-center bg-rose-600 text-white text-xs font-bold py-2 rounded-xl"
                  >
                    Preview & Cetak PDF (A4)
                  </button>
                  <a
                    href={`/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=lanjutan&format=xlsx`}
                    onClick={() => setFisikModalOpen(false)}
                    className="flex-1 text-center bg-emerald-600 text-white text-xs font-bold py-2 rounded-xl"
                  >
                    Unduh Excel (.XLSX)
                  </a>
                </div>
              </div>

              {(active.assessmentTopics || []).length > 0 && (
                <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                  <p className="font-bold text-sm text-emerald-950">
                    3. Cetak 1 Topik / 1 Pertemuan
                  </p>
                  <select
                    value={fisikTopicId || active.assessmentTopics?.[0]?.id || ""}
                    onChange={(e) => setFisikTopicId(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2 text-xs bg-white"
                  >
                    {(active.assessmentTopics || []).map((tp: any) => (
                      <option key={tp.id} value={tp.id}>
                        {tp.title} ({tp.category})
                      </option>
                    ))}
                  </select>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const tId = fisikTopicId || active.assessmentTopics?.[0]?.id;
                        if (!tId) return;
                        setFisikModalOpen(false);
                        setPdfPreview({
                          pdfUrl: `/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=topik&topicId=${tId}&format=pdf`,
                          xlsxUrl: `/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=topik&topicId=${tId}&format=xlsx`,
                          title: `Pratinjau Daftar Nilai 1 Topik — ${active.classroom.name}`,
                        });
                      }}
                      className="flex-1 text-center bg-rose-600 text-white text-xs font-bold py-2 rounded-xl"
                    >
                      Preview & Cetak PDF (A4)
                    </button>
                    <a
                      href={`/api/guru/daftar-nilai-fisik?assignmentId=${active.id}&variant=topik&topicId=${fisikTopicId || active.assessmentTopics?.[0]?.id || ""}&format=xlsx`}
                      onClick={() => setFisikModalOpen(false)}
                      className="flex-1 text-center bg-emerald-600 text-white text-xs font-bold py-2 rounded-xl"
                    >
                      Unduh Excel (.XLSX)
                    </a>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFisikModalOpen(false)}
              className="w-full bg-slate-100 py-2.5 rounded-xl text-sm font-semibold"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* MODAL KLAIM KELAS */}
      {claimOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/guru", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "CLAIM_ASSIGNMENT", ...claimForm }),
              });
              const d = await res.json();
              if (!res.ok) return alert(d.error);
              setClaimOpen(false);
              showToast("Kelas & mapel berhasil diklaim!");
              await load();
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-base">Klaim Kelas & Mapel yang Diampu</h3>
            <select
              value={claimForm.subjectId}
              onChange={(e) => setClaimForm({ ...claimForm, subjectId: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {(data.subjects || []).map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              value={claimForm.classroomId}
              onChange={(e) => setClaimForm({ ...claimForm, classroomId: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {(data.classrooms || []).map((c: any) => (
                <option key={c.id} value={c.id}>
                  Kelas {c.name}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setClaimOpen(false)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Klaim
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL LAPOR TATIB */}
      {tatibModal.open && tatibModal.student && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/guru", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "REPORT_TATIB_REFERRAL",
                  studentId: tatibModal.student.id,
                  description: tatibDesc,
                }),
              });
              setTatibModal({ open: false });
              setTatibDesc("");
              showToast("Laporan dikirim ke antrean Petugas Tatib!");
            }}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-bold text-base">
              Laporkan ke Petugas Tatib — {tatibModal.student.name}
            </h3>
            <textarea
              required
              rows={3}
              value={tatibDesc}
              onChange={(e) => setTatibDesc(e.target.value)}
              placeholder="Jelaskan pelanggaran yang terjadi..."
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTatibModal({ open: false })}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-rose-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Kirim ke Tatib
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
          { id: "presensi", label: "Presensi", icon: ClipboardList },
          ...(!isSubMode
            ? [
                { id: "jurnal", label: "Jurnal 4F", icon: BookOpen },
                { id: "nilai", label: "Nilai", icon: FileSpreadsheet },
                { id: "sikap", label: "Sikap", icon: Sparkles },
              ]
            : []),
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
