"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CalendarCheck,
  Award,
  ShieldAlert,
  Trophy,
  FileDown,
  Megaphone,
  QrCode,
  Maximize2,
  X,
  HeartHandshake,
  Lock,
  Sparkles,
  Search,
  ChevronDown,
  ChevronUp,
  Home,
} from "lucide-react";
import { HABIT_7_ITEMS } from "@/lib/constants";
import { QrCodeImage } from "@/components/QrCodeImage";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { downloadRaporDigitalPdf } from "@/lib/raporPdf";
import { daysAgoWib, todayWib } from "@/lib/date";
import { jsPDF } from "jspdf";

export default function SiswaPage() {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"beranda" | "habit" | "akademik" | "ekskul" | "tatib" | "skl">("beranda");
  const [date, setDate] = useState(() => todayWib());
  const [habits, setHabits] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ text: string; type: "ok" | "err" } | null>(null);

  // Modals
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [parentPin, setParentPin] = useState("");
  const [newParentPin, setNewParentPin] = useState("");
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const [sklPreviewOpen, setSklPreviewOpen] = useState(false);
  const [bkModalOpen, setBkModalOpen] = useState(false);
  const [bkForm, setBkForm] = useState({ preferredDate: date, topic: "", notes: "" });

  // Ekskul filters
  const [ekskulSearch, setEkskulSearch] = useState("");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [reqAgreed, setReqAgreed] = useState<Record<string, boolean>>({});
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});

  function showToast(text: string, type: "ok" | "err" = "ok") {
    setToast({ text, type });
    setTimeout(() => setToast(null), 4000);
  }

  async function load() {
    const res = await fetch("/api/siswa");
    if (res.ok) {
      const json = await res.json();
      setData(json);
      const todayLog = json.student?.habit7Logs?.find((l: any) => l.date === date);
      if (todayLog) {
        setHabits({
          bangunPagi: todayLog.bangunPagi,
          beribadah: todayLog.beribadah,
          berolahraga: todayLog.berolahraga,
          makanSehat: todayLog.makanSehat,
          gemarBelajar: todayLog.gemarBelajar,
          bermasyarakat: todayLog.bermasyarakat,
          tidurCepat: todayLog.tidurCepat,
        });
        setNotes(todayLog.notes || "");
      } else {
        setHabits({});
        setNotes("");
      }
    }
  }

  useEffect(() => {
    load();
  }, [date]);

  async function saveHabit() {
    setSaving(true);
    try {
      const res = await fetch("/api/siswa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SAVE_HABIT", date, ...habits, notes }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || "Gagal menyimpan jurnal", "err");
        return;
      }
      showToast("Jurnal 7 Kebiasaan berhasil disimpan!");
      await load();
    } catch {
      showToast("Gagal terhubung ke server. Periksa koneksi internet Anda.", "err");
    } finally {
      setSaving(false);
    }
  }

  async function verifyParentBulk(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/siswa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "VERIFY_PARENT_BULK",
        pin: parentPin,
        newPin: data?.student?.isDefaultPin ? newParentPin : undefined,
        logIds: selectedLogIds,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "PIN salah", "err");
      return;
    }
    showToast(
      d.pinChanged
        ? `${d.count} jurnal diverifikasi & PIN baru Orang Tua berhasil disimpan!`
        : `${d.count} jurnal berhasil diverifikasi Orang Tua!`
    );
    setPinModalOpen(false);
    setParentPin("");
    setNewParentPin("");
    setSelectedLogIds([]);
    await load();
  }

  async function registerEkskul(ex: any) {
    if (ex.requirements && !reqAgreed[ex.id]) {
      showToast("Harap centang persetujuan syarat ekskul terlebih dahulu.", "err");
      return;
    }
    const res = await fetch("/api/siswa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REGISTER_EKSKUL", extracurricularId: ex.id }),
    });
    const d = await res.json();
    if (!res.ok) {
      showToast(d.error || "Gagal mendaftar", "err");
      return;
    }
    showToast(
      d.status === "AKTIF"
        ? `Berhasil mendaftar ${ex.name}!`
        : d.status === "WAITING_LIST"
        ? `Masuk Daftar Tunggu ${ex.name}.`
        : `Pendaftaran ${ex.name} menunggu seleksi Pelatih.`
    );
    await load();
  }

  async function leaveEkskul(extracurricularId: string) {
    if (!confirm("Yakin ingin keluar atau membatalkan antrean ekskul ini?")) return;
    await fetch("/api/siswa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "LEAVE_EKSKUL", extracurricularId }),
    });
    showToast("Status keanggotaan ekskul diperbarui.");
    await load();
  }

  async function requestBk(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/siswa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "REQUEST_BK", ...bkForm }),
    });
    if (res.ok) {
      showToast("Pengajuan jadwal konsultasi BK berhasil dikirim!");
      setBkModalOpen(false);
      setBkForm({ preferredDate: date, topic: "", notes: "" });
      await load();
    }
  }

  async function markAnnRead(announcementId: string) {
    await fetch("/api/siswa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "MARK_ANN_READ", announcementId }),
    });
    showToast("Terima kasih, pengumuman ditandai sudah dibaca.");
    await load();
  }

  function downloadSklPdf() {
    if (!data?.student?.graduationSkl) return;
    const skl = data.student.graduationSkl;
    const st = data.student;
    const set = data.settings;
    const doc = new jsPDF();

    if (set?.pemkotLogoDataUrl) {
      try {
        doc.addImage(set.pemkotLogoDataUrl, "PNG", 14, 8.5, 19, 21);
      } catch {}
    }
    if (set?.schoolLogoDataUrl) {
      try {
        doc.addImage(set.schoolLogoDataUrl, "PNG", 176, 9, 20, 20);
      } catch {}
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    doc.text((set?.governmentHeader || "PEMERINTAH KOTA SEMARANG").toUpperCase(), 105, 12.5, {
      align: "center",
    });
    doc.text((set?.departmentHeader || "DINAS PENDIDIKAN").toUpperCase(), 105, 17.5, {
      align: "center",
    });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text((set?.schoolName || "SMP NEGERI 35 SEMARANG").toUpperCase(), 105, 23.5, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const rawAddr = (set?.address || "Jl. Pendidikan No. 1").trim();
    doc.text(/^alamat\s*:/i.test(rawAddr) ? rawAddr : `Alamat : ${rawAddr}`, 105, 28, {
      align: "center",
    });
    doc.text(
      `Email : ${set?.schoolEmail || "smpn35semarang@gmail.com"}  Website: ${set?.schoolWebsite || "smpn35.semarangkota.go.id"}`,
      105,
      31.8,
      { align: "center" }
    );
    doc.setLineWidth(1.1);
    doc.line(14, 34.2, 196, 34.2);
    doc.setLineWidth(0.35);
    doc.line(14, 35.4, 196, 35.4);

    doc.setFontSize(13);
    doc.text("SURAT KETERANGAN LULUS (SKL)", 105, 50, { align: "center" });
    doc.setFontSize(10);
    doc.text(`Nomor: ${skl.letterNumber}`, 105, 57, { align: "center" });

    doc.setFontSize(11);
    doc.text("Kepala Sekolah menerangkan bahwa peserta didik berikut:", 25, 74);
    doc.text(`Nama Lengkap   : ${st.name}`, 30, 86);
    doc.text(`NIS / NISN     : ${st.nis} / ${st.nisn}`, 30, 94);
    doc.text(`Kelas          : ${st.classroom?.name || "-"}`, 30, 102);

    doc.setFontSize(15);
    doc.text(
      `DINYATAKAN: ${skl.status === "LULUS" ? "LULUS" : "TIDAK LULUS"}`,
      105,
      124,
      { align: "center" }
    );

    doc.setFontSize(10);
    doc.text(`Ditetapkan pada: ${skl.releasedDate}`, 125, 145);
    doc.text("Kepala Sekolah,", 125, 152);
    if (set?.schoolStampDataUrl) {
      try {
        doc.addImage(set.schoolStampDataUrl, "PNG", 112, 154, 24, 24);
      } catch {}
    }
    if (set?.principalSignDataUrl) {
      try {
        doc.addImage(set.principalSignDataUrl, "PNG", 125, 154, 38, 20);
      } catch {}
    }
    doc.text(set?.principalName || "Kepala Sekolah", 125, 180);
    doc.text(`NIP. ${set?.principalNip || "-"}`, 125, 186);

    doc.save(`SKL_${st.nis}_${st.name}.pdf`);
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat portal siswa...</div>;

  const { student, announcements, allEkskul, quickStats, sklOpen, settings } = data;
  const unverifiedLogs = student.habit7Logs.filter((l: any) => !l.parentVerified);
  const myMandatoryEkskul = student.ekskulMembers.filter(
    (m: any) => m.extracurricular.isMandatory && m.status === "AKTIF"
  );
  const myElectiveEkskul = student.ekskulMembers.filter(
    (m: any) => !m.extracurricular.isMandatory && ["AKTIF", "WAITING_LIST", "SELEKSI"].includes(m.status)
  );
  const needsElectiveBanner = myElectiveEkskul.filter((m: any) => m.status === "AKTIF").length === 0;
  const isCriticalPoints = student.creditPoints <= (settings?.tatibCriticalThreshold ?? 50);

  const filteredCatalog = allEkskul.filter((ex: any) => {
    const matchName = ex.name.toLowerCase().includes(ekskulSearch.toLowerCase());
    const matchAvail = !onlyAvailable || ex.activeCount < ex.maxQuota;
    return matchName && matchAvail;
  });

  return (
    <div className="space-y-6">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold border ${
            toast.type === "err"
              ? "bg-rose-600 text-white border-rose-700"
              : "bg-emerald-600 text-white border-emerald-700"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Satu Pulau Terpadu: Identitas Lengkap + 3 Angka Ringkas + Navigasi Tab */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">{student.name}</h1>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Siswa & Orang Tua
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
              <span className="px-2.5 py-1 rounded-xl bg-slate-100 font-bold text-slate-800">
                NIS: {student.nis}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 font-bold text-emerald-800">
                Kelas {student.classroom?.name || "-"}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
                Wali Kelas: <b>{student.classroom?.homeroomTeacher?.name || "-"}</b>
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200">
                Guru Wali: <b>{student.guruWali?.name || "-"}</b>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-center">
              <p className="text-[11px] font-semibold text-emerald-700">Kehadiran</p>
              <p className="text-lg sm:text-xl font-extrabold text-emerald-800">{quickStats.attPct}%</p>
            </div>
            <div className="rounded-2xl bg-sky-50 border border-sky-200 px-3 py-2 text-center">
              <p className="text-[11px] font-semibold text-sky-700">7 Kebiasaan</p>
              <p className="text-lg sm:text-xl font-extrabold text-sky-800">{quickStats.habitPct}%</p>
            </div>
            <div
              className={`rounded-2xl border px-3 py-2 text-center ${
                isCriticalPoints
                  ? "bg-rose-50 border-rose-300 text-rose-800"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              <p className="text-[11px] font-semibold">Poin</p>
              <p className="text-lg sm:text-xl font-extrabold">{quickStats.creditPoints}</p>
            </div>
          </div>
        </div>

        {/* Tab Kapsul Desktop (di HP pindah ke Navigasi Bawah) */}
        <div className="hidden flex-wrap gap-2">
          {[
            { id: "beranda", label: "Beranda", icon: Home },
            { id: "habit", label: "7 Kebiasaan", icon: CheckCircle2 },
            { id: "akademik", label: "Presensi & Nilai", icon: Award },
            { id: "ekskul", label: "Ekstrakurikuler", icon: Trophy },
            { id: "tatib", label: "Buku Saku & BK", icon: ShieldAlert },
            { id: "skl", label: "Kelulusan & QR", icon: QrCode },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-semibold transition ${
                  tab === t.id
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Banner Peringatan Penting */}
      {isCriticalPoints && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 text-sm text-rose-900">
          <b>Peringatan Ketertiban:</b> Poin kredit Anda ({student.creditPoints}) menyentuh batas kritis.
          Orang Tua harap menghubungi Wali Kelas atau Guru BK untuk pembinaan bersama.
        </div>
      )}

      {needsElectiveBanner && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-amber-900">
            <b>Tugas Hari Ini:</b> Anda belum memilih minimal 1 Ekstrakurikuler Pilihan.
          </div>
          <button
            onClick={() => setTab("ekskul")}
            className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2 rounded-xl shrink-0"
          >
            Pilih Ekskul Sekarang
          </button>
        </div>
      )}

      {/* TAB 0: BERANDA SISWA & ORANG TUA */}
      {tab === "beranda" && (
        <div className="space-y-4">
          {/* Tombol Pintas 1-Klik */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => setTab("habit")}
              className="p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-left shadow-sm transition"
            >
              <CheckCircle2 className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-xs sm:text-sm">Isi 7 Kebiasaan</p>
              <p className="text-[11px] text-emerald-100">Jurnal hari ini</p>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("habit");
                setPinModalOpen(true);
              }}
              className="p-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-left shadow-sm transition"
            >
              <Lock className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-xs sm:text-sm">Verifikasi PIN Ortu</p>
              <p className="text-[11px] text-amber-100">
                {student.habit7Logs.filter((l: any) => !l.parentVerified).length} tunggu PIN
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTab("akademik")}
              className="p-3.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-left shadow-sm transition"
            >
              <Award className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-xs sm:text-sm">Rekap Nilai &amp; Aktivitas</p>
              <p className="text-[11px] text-sky-100">{student.scores.length} nilai terbit</p>
            </button>
            <button
              type="button"
              onClick={() => setTab("skl")}
              className="p-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-left shadow-sm transition"
            >
              <QrCode className="h-5 w-5 mb-1.5" />
              <p className="font-bold text-xs sm:text-sm">Kartu QR & SKL</p>
              <p className="text-[11px] text-slate-300">Tunjukkan di gerbang</p>
            </button>
          </div>

          {/* Pengingat Harian 7 KAIH jika hari ini belum mengisi */}
          {!student.habit7Logs.some((l: any) => l.date === todayWib()) && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm text-amber-900">
                  Pengingat Harian: Jurnal 7 Kebiasaan Hari Ini Belum Diisi
                </p>
                <p className="text-xs text-amber-800">
                  Yuk catat kebiasaan baikmu hari ini agar terpantau oleh Orang Tua dan Guru Wali.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab("habit")}
                className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl shrink-0"
              >
                Isi Jurnal Sekarang
              </button>
            </div>
          )}

          {/* Status Hari Ini + Grafik Mingguan & Bulanan */}
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Status 7 Kebiasaan & Grafik 7 Hari Terakhir */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              {(() => {
                const todayStr = todayWib();
                const todayLog = student.habit7Logs.find((l: any) => l.date === todayStr);
                const todayDoneCount = todayLog
                  ? HABIT_7_ITEMS.filter((i) => todayLog[i.key]).length
                  : 0;
                const unverifiedCount = student.habit7Logs.filter(
                  (l: any) => !l.parentVerified
                ).length;
                const last7 = student.habit7Logs.slice(0, 7).reverse();

                return (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm sm:text-base text-slate-900">
                        Status & Grafik 7 Kebiasaan (7 Hari)
                      </h3>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                          todayLog
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        Hari Ini: {todayLog ? `${todayDoneCount}/7` : "Belum Diisi"}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500">
                      Menunggu verifikasi PIN Orang Tua: <b>{unverifiedCount} hari</b>.
                    </p>

                    <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                      {(last7.length > 0 ? last7 : [{ date: todayStr, empty: true }]).map(
                        (log: any, idx: number) => {
                          const cnt = log.empty
                            ? 0
                            : HABIT_7_ITEMS.filter((i) => log[i.key]).length;
                          const pct = Math.round((cnt / 7) * 100);
                          return (
                            <div key={log.id || idx} className="flex flex-col items-center gap-1 h-full justify-end">
                              <span className="text-[10px] font-bold text-slate-600">{cnt}/7</span>
                              <div className="w-full bg-slate-100 rounded-t-lg h-16 flex items-end overflow-hidden">
                                <div
                                  className={`w-full rounded-t-lg transition-all ${
                                    pct >= 70 ? "bg-emerald-500" : "bg-amber-400"
                                  }`}
                                  style={{ height: `${Math.max(pct, 6)}%` }}
                                />
                              </div>
                              <span className="text-[10px] text-slate-500">{log.date.slice(5)}</span>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Grafik Kehadiran Bulanan & Nilai Terbaru */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              {(() => {
                const thisMonth = todayWib().slice(0, 7);
                const monthAtt = student.attendances.filter((a: any) =>
                  a.date.startsWith(thisMonth)
                );
                const h = monthAtt.filter(
                  (a: any) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA"
                ).length;
                const s = monthAtt.filter((a: any) => a.status === "SAKIT").length;
                const i = monthAtt.filter((a: any) => a.status === "IZIN").length;
                const al = monthAtt.filter((a: any) => a.status === "ALPA").length;
                const maxVal = Math.max(h, s, i, al, 1);

                return (
                  <>
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm sm:text-base text-slate-900">
                        Statistik Kehadiran Bulan Ini ({thisMonth})
                      </h3>
                      <span className="text-xs font-bold text-emerald-700">
                        Total: {monthAtt.length} sesi
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      {[
                        { label: "Hadir", val: h, color: "bg-emerald-500" },
                        { label: "Sakit", val: s, color: "bg-sky-500" },
                        { label: "Izin", val: i, color: "bg-amber-500" },
                        { label: "Alpa", val: al, color: "bg-rose-500" },
                      ].map((bar) => (
                        <div key={bar.label} className="flex items-center gap-2">
                          <span className="w-12 font-semibold text-slate-600">{bar.label}</span>
                          <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${bar.color} rounded-full`}
                              style={{ width: `${Math.round((bar.val / maxVal) * 100)}%` }}
                            />
                          </div>
                          <span className="w-7 text-right font-bold text-slate-800">{bar.val}</span>
                        </div>
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          {/* Ekskul Terdekat & Nilai Terbaru */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Trophy className="h-4 w-4 text-emerald-600" /> Ekstrakurikuler Saya
                </h3>
                <button
                  type="button"
                  onClick={() => setTab("ekskul")}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  Lihat Semua →
                </button>
              </div>
              {student.ekskulMembers.length === 0 ? (
                <p className="text-xs text-slate-400">Belum terdaftar di ekstrakurikuler.</p>
              ) : (
                student.ekskulMembers.map((m: any) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between items-center gap-2"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{m.extracurricular.name}</p>
                      <p className="text-slate-500">
                        {m.extracurricular.scheduleDay}, {m.extracurricular.scheduleTime} •{" "}
                        {m.extracurricular.location}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {m.status}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-sky-600" /> Nilai Terbaru Diterbitkan
                </h3>
                <button
                  type="button"
                  onClick={() => setTab("akademik")}
                  className="text-xs font-bold text-sky-700 hover:underline"
                >
                  Semua Nilai →
                </button>
              </div>
              {student.scores.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada nilai diterbitkan oleh guru.</p>
              ) : (
                student.scores.slice(0, 3).map((sc: any) => (
                  <div
                    key={sc.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between items-center"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {sc.topic?.teachingAssignment?.subject?.name}
                      </p>
                      <p className="text-slate-500">{sc.topic?.title}</p>
                    </div>
                    <span className="text-base font-extrabold text-emerald-700">
                      {sc.isMakeUp || sc.score == null ? "Susulan (-)" : sc.score}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Pengumuman Sekolah */}
          {announcements.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Megaphone className="h-4 w-4 text-amber-500" /> Pengumuman Sekolah Terbaru
              </h3>
              {announcements.slice(0, 4).map((a: any) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-sm text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{a.content}</p>
                  </div>
                  {a.isReadByMe ? (
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full shrink-0">
                      Sudah Dibaca
                    </span>
                  ) : (
                    <button
                      onClick={() => markAnnRead(a.id)}
                      className="text-xs font-semibold bg-slate-900 text-white px-3.5 py-1.5 rounded-xl shrink-0"
                    >
                      Saya Sudah Membaca
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: 7 KEBIASAAN */}
      {tab === "habit" && (() => {
        const currentLog = student.habit7Logs.find((l: any) => l.date === date);
        const isHabitLocked = Boolean(currentLog?.parentVerified || currentLog?.teacherFeedback);
        return (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Jurnal 7 Kebiasaan Anak Hebat
                </h2>
                <p className="text-xs text-slate-500">
                  Aktif setiap hari (hari ini s.d. maks. 3 hari ke belakang) •{" "}
                  <b className="text-emerald-700">
                    {HABIT_7_ITEMS.filter((i) => habits[i.key]).length} dari 7 terpenuhi
                  </b>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isHabitLocked}
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    HABIT_7_ITEMS.forEach((i) => (all[i.key] = true));
                    setHabits(all);
                  }}
                  className="text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-2 rounded-xl hover:bg-emerald-100 disabled:opacity-50"
                >
                  Centang Semua
                </button>
                <input
                  type="date"
                  value={date}
                  min={daysAgoWib(3)}
                  max={todayWib()}
                  onChange={(e) => setDate(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            {isHabitLocked && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-700 shrink-0" />
                <span>
                  {currentLog?.teacherFeedback ? (
                    <>
                      Jurnal tanggal <b>{date}</b> sudah diverifikasi Orang Tua dan di-ACC Guru Wali sehingga terkunci dan tidak dapat diubah.
                    </>
                  ) : (
                    <>
                      Jurnal tanggal <b>{date}</b> sudah diverifikasi Orang Tua sehingga terkunci dan tidak dapat diubah.
                    </>
                  )}
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              {HABIT_7_ITEMS.map((item) => {
                const checked = Boolean(habits[item.key]);
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border transition ${
                      isHabitLocked ? "opacity-75 cursor-not-allowed" : "cursor-pointer"
                    } ${
                      checked
                        ? "bg-emerald-50 border-emerald-300"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={isHabitLocked}
                      checked={checked}
                      onChange={(e) =>
                        setHabits((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 accent-emerald-600"
                    />
                    <div>
                      <p className="font-semibold text-sm text-slate-900">{item.label}</p>
                      <p className="text-xs text-slate-500">{item.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <textarea
              rows={2}
              disabled={isHabitLocked}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan kegiatan hari ini..."
              className="w-full rounded-2xl border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-100"
            />

            <button
              onClick={saveHabit}
              disabled={saving || isHabitLocked}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-6 py-2.5 rounded-xl text-sm disabled:opacity-50"
            >
              {isHabitLocked ? "Jurnal Terkunci" : saving ? "Menyimpan..." : "Simpan Jurnal"}
            </button>
          </div>

          <div className="space-y-4">
            {/* Verifikasi Massal Orang Tua ber-PIN */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-600" /> Verifikasi Orang Tua (PIN)
              </h3>
              <p className="text-xs text-slate-500">
                Orang Tua dapat mencentang beberapa hari sekaligus untuk diverifikasi dengan PIN.
              </p>
              {unverifiedLogs.length === 0 ? (
                <p className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl">
                  Semua jurnal sudah diverifikasi Orang Tua.
                </p>
              ) : (
                <>
                  <div className="space-y-1.5 max-h-44 overflow-y-auto">
                    {unverifiedLogs.map((l: any) => (
                      <label
                        key={l.id}
                        className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={selectedLogIds.includes(l.id)}
                          onChange={(e) =>
                            setSelectedLogIds((prev) =>
                              e.target.checked
                                ? [...prev, l.id]
                                : prev.filter((x) => x !== l.id)
                            )
                          }
                        />
                        <span>Tanggal {l.date}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    disabled={selectedLogIds.length === 0}
                    onClick={() => setPinModalOpen(true)}
                    className="w-full bg-slate-900 text-white text-xs font-bold py-2.5 rounded-xl disabled:opacity-40"
                  >
                    Verifikasi {selectedLogIds.length} Jurnal dengan PIN
                  </button>
                </>
              )}
            </div>

            {/* Catatan Bimbingan Guru Wali */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-2">
              <h3 className="font-bold text-sm text-slate-900">Bimbingan Guru Wali</h3>
              {student.habitWeeklyNotes.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada catatan mingguan Guru Wali.</p>
              ) : (
                student.habitWeeklyNotes.map((n: any) => (
                  <div key={n.id} className="p-2.5 rounded-xl bg-slate-50 border text-xs">
                    <p className="font-semibold text-slate-700">{n.weekLabel}</p>
                    <p className="text-slate-600 mt-0.5">{n.note}</p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Riwayat & Status Pengisian Jurnal 7 KAIH */}
          <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Riwayat &amp; Status Pengisian Jurnal 7 KAIH
                </h3>
                <p className="text-xs text-slate-500">
                  Pantau status pengiriman jurnal, verifikasi PIN Orang Tua, dan ACC dari Guru Wali.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800">
                  Terkirim: {student.habit7Logs.length} hari
                </span>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Ortu ✓: {student.habit7Logs.filter((l: any) => l.parentVerified).length}
                </span>
                <span className="px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200">
                  ACC Guru Wali ✓: {student.habit7Logs.filter((l: any) => Boolean(l.teacherFeedback)).length}
                </span>
              </div>
            </div>

            {student.habit7Logs.length === 0 ? (
              <p className="text-xs text-slate-400 bg-slate-50 border rounded-2xl p-4">
                Belum ada riwayat pengisian jurnal 7 Kebiasaan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-bold">Tanggal</th>
                      <th className="px-3 py-2.5 font-bold">Capaian</th>
                      <th className="px-3 py-2.5 font-bold">Catatan Kegiatan</th>
                      <th className="px-3 py-2.5 font-bold">Status Pengiriman</th>
                      <th className="px-3 py-2.5 font-bold">Verifikasi Ortu</th>
                      <th className="px-3 py-2.5 font-bold">ACC Guru Wali</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {student.habit7Logs.map((l: any) => {
                      const done = HABIT_7_ITEMS.filter((i) => l[i.key]).length;
                      return (
                        <tr key={l.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-bold text-slate-900 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDate(l.date)}
                              className="hover:underline text-left"
                              title="Klik untuk membuka tanggal ini di form"
                            >
                              {l.date}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-emerald-700 whitespace-nowrap">
                            {done}/7 Kebiasaan
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate">
                            {l.notes || "-"}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                              Terkirim ✓
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {l.parentVerified ? (
                              <span className="px-2 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                                Terverifikasi ✓
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800">
                                Menunggu Ortu
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            {l.teacherFeedback ? (
                              <span className="px-2 py-0.5 rounded-full font-bold bg-sky-100 text-sky-800">
                                Sudah Di-ACC ✓
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full font-semibold bg-slate-100 text-slate-600">
                                Menunggu ACC
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* TAB 2: PRESENSI & NILAI */}
      {tab === "akademik" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <CalendarCheck className="h-5 w-5 text-emerald-600" /> Presensi & Izin Pulang Cepat
            </h2>
            {student.earlyLeaves.map((el: any) => (
              <div key={el.id} className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
                <b>Izin Pulang Cepat ({el.date} • {el.timeLeft}):</b> {el.reason}
              </div>
            ))}
            <div className="space-y-2">
              {student.attendances.map((a: any) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {a.teachingAssignment?.subject?.name || "Presensi Harian"} ({a.sessionHours})
                    </p>
                    <p className="text-xs text-slate-500">
                      {a.date} {a.note ? `• ${a.note}` : ""}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      a.status === "HADIR" || a.status === "DISPENSASI_LOMBA"
                        ? "bg-emerald-100 text-emerald-800"
                        : a.status === "ALPA"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Award className="h-5 w-5 text-emerald-600" /> Nilai Resmi (Diterbitkan Guru)
              </h2>
              {data.gradesOpen ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    Rekap Nilai &amp; Aktivitas Siswa Dibuka
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      downloadRaporDigitalPdf({
                        student,
                        classroomName: student.classroom?.name || "-",
                        homeroomTeacherName: student.classroom?.homeroomTeacher?.name,
                        settings: data.settings,
                        subjectFinalGrades: data.subjectFinalGrades,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Unduh Rekap Nilai &amp; Aktivitas (PDF)
                  </button>
                </div>
              ) : (
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                  Nilai Akhir Mapel menunggu jadwal pembagian
                </span>
              )}
            </div>
            {student.scores.length === 0 ? (
              <p className="text-sm text-slate-400">Belum ada nilai yang diterbitkan oleh guru.</p>
            ) : (
              <div className="space-y-3">
                {(() => {
                  const grouped = new Map<string, { subjectId: string; subjectName: string; items: any[] }>();
                  for (const sc of student.scores) {
                    const subj = sc.topic?.teachingAssignment?.subject;
                    const key = subj?.id || "other";
                    if (!grouped.has(key)) {
                      grouped.set(key, {
                        subjectId: key,
                        subjectName: subj?.name || "Mata Pelajaran",
                        items: [],
                      });
                    }
                    grouped.get(key)!.items.push(sc);
                  }
                  const finalMap = new Map<string, number | null>(
                    (data.subjectFinalGrades || []).map((g: any) => [g.subjectId, g.finalScore])
                  );

                  return Array.from(grouped.values()).map((grp) => {
                    const isOpen = !!expandedSubjects[grp.subjectId];
                    const finalScore = finalMap.get(grp.subjectId) ?? null;
                    return (
                      <div key={grp.subjectId} className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50/70">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSubjects((prev) => ({
                              ...prev,
                              [grp.subjectId]: !prev[grp.subjectId],
                            }))
                          }
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-white hover:bg-slate-50 transition text-left"
                        >
                          <div>
                            <p className="font-bold text-sm text-slate-800">{grp.subjectName}</p>
                            <p className="text-xs text-slate-500">{grp.items.length} penilaian diterbitkan</p>
                          </div>
                          <div className="flex items-center gap-2.5">
                            {data.gradesOpen && finalScore !== null && (
                              <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">
                                Nilai Akhir: {finalScore}
                              </span>
                            )}
                            {isOpen ? (
                              <ChevronUp className="h-4 w-4 text-slate-500" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-slate-500" />
                            )}
                          </div>
                        </button>
                        {isOpen && (
                          <div className="p-3 space-y-2 border-t border-slate-200">
                            {grp.items.map((sc: any) => (
                              <div
                                key={sc.id}
                                className="p-3 rounded-xl bg-white border border-slate-100 flex items-center justify-between gap-3"
                              >
                                <div>
                                  <p className="font-bold text-sm text-slate-800">{sc.topic?.title}</p>
                                  <p className="text-xs text-slate-500">
                                    {sc.topic?.category} • {sc.rubricNote || sc.predicate}
                                    {sc.isRemedial && (
                                      <span className="text-amber-700 font-semibold">
                                        {sc.initialScore != null
                                          ? ` • Awal: ${sc.initialScore} → Remedial: ${sc.score}`
                                          : " • Sudah Remedial"}
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <div className="text-right shrink-0">
                                  <span className="text-lg font-extrabold text-emerald-700">
                                    {sc.isMakeUp || sc.score == null
                                      ? "Susulan (-)"
                                      : `${sc.score} (${sc.gradeLetter || "-"})`}
                                  </span>
                                  <p className="text-[11px] text-slate-500">{sc.predicate}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            {student.attitudeScores.length > 0 && (
              <div className="pt-3 border-t space-y-2">
                <h3 className="font-bold text-sm">Sikap per Mata Pelajaran</h3>
                {student.attitudeScores.map((att: any) => (
                  <div key={att.id} className="text-xs flex justify-between p-2 rounded-xl bg-slate-50">
                    <span>{att.teachingAssignment?.subject?.name}</span>
                    <span className="font-bold text-emerald-700">{att.predicate}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EKSTRAKURIKULER */}
      {tab === "ekskul" && (
        <div className="space-y-6">
          {/* Jadwal Mingguan & Latihan Terdekat */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-emerald-900 text-white rounded-3xl p-5 shadow-sm">
              <p className="text-xs uppercase font-bold text-emerald-300">
                Jadwal Ekskul Mingguan Anda
              </p>
              {[...myMandatoryEkskul, ...myElectiveEkskul.filter((m: any) => m.status === "AKTIF")].length === 0 ? (
                <p className="text-sm mt-2 text-emerald-100">Belum ada ekskul aktif.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {[...myMandatoryEkskul, ...myElectiveEkskul.filter((m: any) => m.status === "AKTIF")].map(
                    (m: any) => (
                      <div key={m.id} className="p-3 rounded-2xl bg-emerald-800/70 text-sm">
                        <p className="font-bold">{m.extracurricular.name}</p>
                        <p className="text-xs text-emerald-200">
                          {m.extracurricular.scheduleDay}, {m.extracurricular.scheduleTime} •{" "}
                          {m.extracurricular.location}
                        </p>
                      </div>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Kartu Penghargaan Prestasi */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm">
              <h3 className="font-bold text-base flex items-center gap-2 mb-3">
                <Sparkles className="h-4 w-4 text-amber-500" /> Kartu Penghargaan Prestasi
              </h3>
              {student.achievementLinks.filter((l: any) => l.achievement.approvalStatus === "APPROVED")
                .length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada catatan prestasi kejuaraan.</p>
              ) : (
                <div className="space-y-2">
                  {student.achievementLinks
                    .filter((l: any) => l.achievement.approvalStatus === "APPROVED")
                    .map((l: any) => (
                      <div
                        key={l.id}
                        className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-sm"
                      >
                        <p className="font-bold text-amber-950">
                          {l.achievement.rank} — {l.achievement.title}
                        </p>
                        <p className="text-xs text-amber-800">
                          Tingkat {l.achievement.level} • {l.achievement.extracurricular.name} (
                          {l.achievement.date})
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>

          {/* Ekskul Wajib vs Pilihan */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-base">Ekskul Wajib Anda</h3>
              {myMandatoryEkskul.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada ekskul wajib untuk tingkat kelas Anda.</p>
              ) : (
                myMandatoryEkskul.map((m: any) => (
                  <div key={m.id} className="p-4 rounded-2xl bg-slate-50 border space-y-2">
                    <div className="flex justify-between">
                      <p className="font-bold">{m.extracurricular.name}</p>
                      <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-semibold">
                        Wajib
                      </span>
                    </div>
                    {m.extracurricular.infoBoards.map((ib: any) => (
                      <p key={ib.id} className="text-xs bg-white p-2 rounded-xl border">
                        <b>{ib.title}:</b> {ib.content}
                      </p>
                    ))}
                  </div>
                ))
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-base">Ekskul Pilihan Anda</h3>
              {myElectiveEkskul.map((m: any) => {
                const atts = student.ekskulAttendance.filter(
                  (a: any) => a.extracurricularId === m.extracurricularId && a.date >= m.joinedAt
                );
                const hadir = atts.filter(
                  (a: any) => a.status === "HADIR" || a.status === "DISPENSASI_LOMBA"
                ).length;
                const pct = atts.length > 0 ? Math.round((hadir / atts.length) * 100) : 100;
                return (
                  <div key={m.id} className="p-4 rounded-2xl bg-slate-50 border space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold">{m.extracurricular.name}</p>
                        <p className="text-xs text-slate-500">
                          Status: <b>{m.status}</b> • Kehadiran: <b>{pct}%</b> ({hadir}/{atts.length})
                        </p>
                      </div>
                      <button
                        onClick={() => leaveEkskul(m.extracurricularId)}
                        className="text-xs text-rose-600 font-semibold hover:underline"
                      >
                        {m.status === "WAITING_LIST" ? "Batalkan Antrean" : "Keluar"}
                      </button>
                    </div>
                    {m.extracurricular.infoBoards.map((ib: any) => (
                      <p key={ib.id} className="text-xs bg-white p-2 rounded-xl border">
                        <b>{ib.title}:</b> {ib.content}
                      </p>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Katalog Pendaftaran Ekskul Urut Abjad */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="font-bold text-base">Daftar Ekstrakurikuler Sekolah</h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={ekskulSearch}
                    onChange={(e) => setEkskulSearch(e.target.value)}
                    placeholder="Cari ekskul..."
                    className="pl-9 pr-3 py-1.5 border rounded-xl text-sm"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-xs font-medium bg-slate-100 px-3 py-2 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyAvailable}
                    onChange={(e) => setOnlyAvailable(e.target.checked)}
                  />
                  Hanya Kursi Tersedia
                </label>
              </div>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCatalog
                .filter((e: any) => !e.isMandatory)
                .map((ex: any) => {
                  const sisa = Math.max(0, ex.maxQuota - ex.activeCount);
                  const already = student.ekskulMembers.find(
                    (m: any) =>
                      m.extracurricularId === ex.id &&
                      ["AKTIF", "WAITING_LIST", "SELEKSI"].includes(m.status)
                  );
                  return (
                    <div
                      key={ex.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex justify-between items-start">
                          <h4 className="font-bold text-base text-slate-900">{ex.name}</h4>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              sisa > 0
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {sisa > 0 ? `Sisa ${sisa} kursi` : "Kuota Penuh"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Pelatih: {ex.coachName} • {ex.scheduleDay}, {ex.scheduleTime}
                        </p>
                        <p className="text-xs text-slate-500">Lokasi: {ex.location}</p>
                        <p className="text-xs text-slate-600 pt-1">{ex.description}</p>
                        {ex.requirements && (
                          <label className="flex items-start gap-2 pt-2 text-[11px] text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(reqAgreed[ex.id])}
                              onChange={(e) =>
                                setReqAgreed({ ...reqAgreed, [ex.id]: e.target.checked })
                              }
                            />
                            <span>Siap mematuhi syarat: {ex.requirements}</span>
                          </label>
                        )}
                      </div>

                      {already ? (
                        <span className="text-center text-xs font-bold py-2 rounded-xl bg-slate-200 text-slate-700">
                          Terdaftar ({already.status})
                        </span>
                      ) : (
                        <button
                          onClick={() => registerEkskul(ex)}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 rounded-xl"
                        >
                          {sisa === 0
                            ? "Masuk Daftar Tunggu"
                            : ex.registrationType === "SELEKSI"
                            ? "Daftar Seleksi"
                            : "Daftar Sekarang"}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BUKU SAKU & BK */}
      {tab === "tatib" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-600" /> Buku Saku Tata Tertib
              </h2>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-900 text-white">
                Sisa Poin Kredit: {student.creditPoints}
              </span>
            </div>
            {student.violations.length === 0 ? (
              <p className="text-sm text-emerald-600">Tidak ada catatan pelanggaran.</p>
            ) : (
              student.violations.map((v: any) => (
                <div
                  key={v.id}
                  className={`p-3.5 rounded-2xl border text-sm ${
                    v.type === "KEBAIKAN"
                      ? "bg-emerald-50 border-emerald-200"
                      : "bg-rose-50/60 border-rose-200"
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span>{v.title}</span>
                    <span className={v.pointsDelta > 0 ? "text-emerald-700" : "text-rose-700"}>
                      {v.pointsDelta > 0 ? `+${v.pointsDelta}` : v.pointsDelta} Poin
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {v.date} • Pencatat: {v.reportedBy}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2">
                <HeartHandshake className="h-5 w-5 text-emerald-600" /> Layanan Konseling BK
              </h2>
              <button
                onClick={() => setBkModalOpen(true)}
                className="bg-emerald-600 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
              >
                Ajukan Konsultasi
              </button>
            </div>
            {student.counselings.length === 0 ? (
              <p className="text-sm text-slate-400">Belum ada jadwal atau riwayat konseling BK.</p>
            ) : (
              student.counselings.map((c: any) => (
                <div key={c.id} className="p-3.5 rounded-2xl bg-slate-50 border text-sm">
                  <div className="flex justify-between">
                    <p className="font-bold">{c.topic}</p>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800">
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {c.date} {c.scheduledTime ? `• Pukul ${c.scheduledTime}` : ""}{" "}
                    {c.room ? `• ${c.room}` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: KELULUSAN (SKL) & KARTU QR */}
      {tab === "skl" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-lg">Pengumuman Kelulusan (SKL)</h2>
            {sklOpen && student.graduationSkl ? (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                  <p className="text-xs font-bold text-emerald-700">STATUS KELULUSAN RESMI</p>
                  <p className="text-3xl font-extrabold text-emerald-800 mt-1">
                    {student.graduationSkl.status === "LULUS" ? "LULUS" : "TIDAK LULUS"}
                  </p>
                  <p className="text-xs text-emerald-700 mt-1">
                    Nomor Surat: {student.graduationSkl.letterNumber}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setSklPreviewOpen(true)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold px-4 py-2.5 rounded-xl"
                  >
                    Pratinjau SKL
                  </button>
                  <button
                    onClick={downloadSklPdf}
                    className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl"
                  >
                    <FileDown className="h-4 w-4" /> Unduh SKL (PDF)
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {settings?.sklOpenFrom && new Date(`${settings.sklOpenFrom}T00:00:00+07:00`).getTime() > Date.now() && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-center">
                    <p className="text-xs font-bold text-amber-800">HITUNG MUNDUR KELULUSAN</p>
                    <p className="text-xl font-extrabold text-amber-900 mt-1">
                      {(() => {
                        const diff = Math.max(
                          0,
                          new Date(`${settings.sklOpenFrom}T00:00:00+07:00`).getTime() - Date.now()
                        );
                        const days = Math.floor(diff / 86400000);
                        const hours = Math.floor((diff % 86400000) / 3600000);
                        return `${days} Hari ${hours} Jam Lagi (${settings.sklOpenFrom})`;
                      })()}
                    </p>
                  </div>
                )}
                <p className="text-sm text-slate-500">
                  Pengumuman & cetak SKL hanya tersedia selama periode resmi yang dibuka oleh Administrator.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm flex items-center gap-5">
            <QrCodeImage value={student.qrToken} size={120} alt="QR Siswa" />
            <div className="space-y-1.5">
              <span className="text-xs font-bold text-emerald-600 uppercase">
                Kartu Pelajar Digital
              </span>
              <h3 className="font-bold text-lg">{student.name}</h3>
              <p className="text-xs text-slate-500">NIS: {student.nis} • {student.qrToken}</p>
              <button
                onClick={() => setQrZoomOpen(true)}
                className="inline-flex items-center gap-1.5 bg-slate-900 text-white text-xs font-semibold px-3.5 py-2 rounded-xl mt-2"
              >
                <Maximize2 className="h-3.5 w-3.5" /> Perbesar QR & Layar Terang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PIN ORANG TUA */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={verifyParentBulk} className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4">
            <h3 className="font-bold text-base">Masukkan PIN Orang Tua</h3>
            <p className="text-xs text-slate-500">
              Verifikasi {selectedLogIds.length} hari jurnal 7 Kebiasaan Anak Hebat.
            </p>
            <input
              type="password"
              required
              value={parentPin}
              onChange={(e) => setParentPin(e.target.value)}
              placeholder={
                student.isDefaultPin ? "PIN Orang Tua (bawaan: 1234)" : "Masukkan PIN Orang Tua"
              }
              className="w-full border rounded-xl px-3.5 py-2.5 text-sm"
            />
            {student.isDefaultPin && (
              <div className="space-y-1.5 bg-amber-50 border border-amber-200 p-3 rounded-2xl">
                <p className="text-[11px] font-semibold text-amber-900">
                  PIN masih bawaan (1234). Wajib buat PIN baru rahasia Orang Tua (4-8 digit angka):
                </p>
                <input
                  type="password"
                  required
                  inputMode="numeric"
                  minLength={4}
                  maxLength={8}
                  value={newParentPin}
                  onChange={(e) => setNewParentPin(e.target.value)}
                  placeholder="Masukkan PIN Baru (bukan 1234)"
                  className="w-full border border-amber-300 bg-white rounded-xl px-3 py-2 text-sm"
                />
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="flex-1 bg-slate-100 py-2.5 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-semibold"
              >
                Verifikasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL PERBESAR QR */}
      {qrZoomOpen && (
        <div
          onClick={() => setQrZoomOpen(false)}
          className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center p-6 text-center"
        >
          <p className="font-bold text-lg text-slate-900 mb-2">{student.name}</p>
          <p className="text-xs text-slate-500 mb-5">NIS: {student.nis}</p>
          <QrCodeImage value={student.qrToken} size={280} alt="QR Besar" />
          <p className="text-xs text-slate-400 mt-5">Ketuk layar di mana saja untuk menutup</p>
        </div>
      )}

      {/* MODAL PRATINJAU SKL */}
      {sklPreviewOpen && student.graduationSkl && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-7 space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">Pratinjau Surat Keterangan Lulus</h3>
              <button onClick={() => setSklPreviewOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="border-2 border-slate-300 rounded-2xl p-5 text-sm space-y-3">
              <div className="text-center border-b pb-3">
                <p className="font-bold uppercase">{settings?.schoolName}</p>
                <p className="text-xs text-slate-500">{settings?.address}</p>
              </div>
              <p className="text-center font-bold underline">SURAT KETERANGAN LULUS</p>
              <p className="text-center text-xs">No: {student.graduationSkl.letterNumber}</p>
              <div className="space-y-1 text-xs pt-2">
                <p>Nama: <b>{student.name}</b></p>
                <p>NIS / NISN: {student.nis} / {student.nisn}</p>
                <p>Kelas: {student.classroom?.name}</p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 text-center font-extrabold text-emerald-800 text-lg">
                DINYATAKAN: {student.graduationSkl.status === "LULUS" ? "LULUS" : "TIDAK LULUS"}
              </div>
            </div>
            <button
              onClick={downloadSklPdf}
              className="w-full bg-emerald-600 text-white font-bold py-2.5 rounded-xl text-sm"
            >
              Unduh PDF Resmi
            </button>
          </div>
        </div>
      )}

      {/* MODAL AJUKAN KONSULTASI BK */}
      {bkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={requestBk} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3">
            <h3 className="font-bold text-base">Ajukan Jadwal Konsultasi BK</h3>
            <input
              type="date"
              value={bkForm.preferredDate}
              onChange={(e) => setBkForm({ ...bkForm, preferredDate: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="Topik yang ingin dikonsultasikan..."
              value={bkForm.topic}
              onChange={(e) => setBkForm({ ...bkForm, topic: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Catatan singkat (rahasia, hanya dibaca Guru BK)..."
              value={bkForm.notes}
              onChange={(e) => setBkForm({ ...bkForm, notes: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setBkModalOpen(false)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Kirim Pengajuan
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
          { id: "habit", label: "7 Kebiasaan", icon: CheckCircle2 },
          { id: "akademik", label: "Nilai", icon: Award },
          { id: "ekskul", label: "Ekskul", icon: Trophy },
          { id: "tatib", label: "Tatib/BK", icon: ShieldAlert },
          { id: "skl", label: "SKL/QR", icon: QrCode },
        ]}
      />
    </div>
  );
}
