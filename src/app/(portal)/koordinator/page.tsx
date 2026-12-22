"use client";

import { useEffect, useState } from "react";
import { PdfPreviewModal } from "@/components/PdfPreviewModal";
import { TemplateImportBar } from "@/components/TemplateImportBar";
import {
  Compass,
  Check,
  X,
  Calendar,
  Award,
  Users,
  AlertTriangle,
  FileDown,
  FileSpreadsheet,
  Search,
  Bell,
  Clock,
  ClipboardCheck,
} from "lucide-react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { todayWib } from "@/lib/date";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export default function KoordinatorPage() {
  const [pdfPreview, setPdfPreview] = useState<{ pdfUrl: string; xlsxUrl?: string; title: string } | null>(null);
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"radar" | "persetujuan" | "peserta" | "rekap">("radar");
  const [toast, setToast] = useState("");

  // Penempatan manual & pencarian
  const [assignForm, setAssignForm] = useState({ studentId: "", extracurricularId: "" });
  const [studentSearch, setStudentSearch] = useState("");
  const [onlyWithoutEkskul, setOnlyWithoutEkskul] = useState(false);

  // Modals
  const [noEkskulModalOpen, setNoEkskulModalOpen] = useState(false);
  const [noEkskulTargetMap, setNoEkskulTargetMap] = useState<Record<string, string>>({});
  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [quotaDraft, setQuotaDraft] = useState<Record<string, string>>({});

  const [rejectDispModal, setRejectDispModal] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [schedModal, setSchedModal] = useState<any>(null);
  const [schedConflict, setSchedConflict] = useState<string[] | null>(null);

  const [absenModal, setAbsenModal] = useState<any>(null);
  const [absenDate, setAbsenDate] = useState(() => todayWib());
  const [absenMap, setAbsenMap] = useState<Record<string, string>>({});

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3800);
  }

  async function load() {
    const res = await fetch("/api/koordinator");
    if (res.ok) {
      const json = await res.json();
      setData(json);
      if (!assignForm.studentId && json.allStudents?.length > 0 && json.ekskuls?.length > 0) {
        setAssignForm({
          studentId: json.allStudents[0].id,
          extracurricularId: json.ekskuls[0].id,
        });
      }
    }
  }

  useEffect(() => {
    load();
  }, []);

  function printDispensasiPdf(disp: any) {
    const settings = data?.settings || {};
    const doc = new jsPDF();

    // Kop Surat
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(settings.schoolName || "SMP NEGERI TERPADU", 105, 16, { align: "center" });
    doc.setFontSize(9.5);
    doc.setFont("helvetica", "normal");
    doc.text(
      `${settings.address || "Alamat Sekolah"} • NPSN: ${settings.npsn || "-"}`,
      105,
      22,
      { align: "center" }
    );
    doc.setLineWidth(0.6);
    doc.line(14, 26, 196, 26);

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("SURAT DISPENSASI LOMBA / KEGIATAN EKSTRAKURIKULER", 105, 35, { align: "center" });

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(
      `Dengan ini Koordinator Ekstrakurikuler memberikan izin dispensasi kegiatan belajar mengajar kepada:`,
      14,
      46
    );
    doc.text(`Kegiatan / Lomba : ${disp.eventName}`, 14, 54);
    doc.text(`Ekstrakurikuler    : ${disp.extracurricular?.name || "-"}`, 14, 60);
    doc.text(`Tanggal Kegiatan  : ${disp.startDate} s.d. ${disp.endDate}`, 14, 66);

    autoTable(doc, {
      startY: 73,
      head: [["No", "NIS", "Nama Siswa", "Kelas"]],
      body: (disp.participants || []).map((p: any, idx: number) => [
        idx + 1,
        p.nis,
        p.name,
        p.classroomName,
      ]),
      styles: { fontSize: 9.5 },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 120;
    doc.setFontSize(9.5);
    doc.text(
      "Demikian surat dispensasi ini dibuat agar dapat digunakan sebagaimana mestinya.",
      14,
      finalY + 12
    );
    doc.text("Mengetahui,", 140, finalY + 24);
    doc.text("Koordinator Ekstrakurikuler", 140, finalY + 30);
    doc.setFont("helvetica", "bold");
    doc.text(settings.schoolName || "", 140, finalY + 48);

    doc.save(`Surat_Dispensasi_${disp.eventName.replace(/\s+/g, "_")}.pdf`);
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat Radar Kesiswaan...</div>;

  const pendingAch = data.achievements.filter((a: any) => a.approvalStatus === "PENDING");
  const pendingDisp = data.dispensations.filter((d: any) => d.status === "PENDING");
  const historyDisp = data.dispensations.filter((d: any) => d.status !== "PENDING");
  const totalQueue = data.ekskuls.reduce(
    (a: number, e: any) =>
      a + e.members.filter((m: any) => ["WAITING_LIST", "SELEKSI"].includes(m.status)).length,
    0
  );

  const electiveEkskuls = data.ekskuls.filter((e: any) => !e.isMandatory);

  const filteredManualStudents = (data.allStudents || []).filter((s: any) => {
    const matchText =
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.nis.toLowerCase().includes(studentSearch.toLowerCase()) ||
      (s.classroom?.name || "").toLowerCase().includes(studentSearch.toLowerCase());
    if (!matchText) return false;
    if (onlyWithoutEkskul) {
      return s.ekskulMembers.filter((m: any) => !m.extracurricular.isMandatory).length === 0;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Header & 4 Tab Navigasi */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Compass className="h-5 w-5 text-emerald-600" />
            Radar Kesiswaan — Koordinator Ekstrakurikuler
          </h1>
          <div className="hidden flex-wrap gap-1.5">
            {[
              { id: "radar", label: "Radar & Peringatan", icon: AlertTriangle },
              {
                id: "persetujuan",
                label: `Persetujuan (${pendingAch.length + pendingDisp.length})`,
                icon: Check,
              },
              { id: "peserta", label: "Peserta & Jadwal", icon: Users },
              { id: "rekap", label: "Rekap & Unduh", icon: ClipboardCheck },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                    tab === t.id
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Kartu Radar (Interaktif) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setNoEkskulModalOpen(true)}
            className="text-left p-4 rounded-2xl bg-amber-50 border border-amber-200 hover:bg-amber-100/70 transition"
          >
            <p className="text-xs text-amber-800 font-semibold">Belum Pilih Ekskul</p>
            <p className="text-2xl font-extrabold text-amber-900">
              {data.studentsWithoutElective.length}
            </p>
            <p className="text-[11px] text-amber-700 mt-0.5 underline">Klik untuk lihat & tempatkan</p>
          </button>

          <button
            type="button"
            onClick={() => setQueueModalOpen(true)}
            className="text-left p-4 rounded-2xl bg-sky-50 border border-sky-200 hover:bg-sky-100/70 transition"
          >
            <p className="text-xs text-sky-800 font-semibold">Antrean / Seleksi</p>
            <p className="text-2xl font-extrabold text-sky-900">{totalQueue}</p>
            <p className="text-[11px] text-sky-700 mt-0.5 underline">Klik untuk rincian & kuota</p>
          </button>

          <button
            type="button"
            onClick={() => setTab("persetujuan")}
            className="text-left p-4 rounded-2xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/70 transition"
          >
            <p className="text-xs text-emerald-800 font-semibold">Prestasi Menunggu ACC</p>
            <p className="text-2xl font-extrabold text-emerald-900">{pendingAch.length}</p>
            <p className="text-[11px] text-emerald-700 mt-0.5 underline">Buka tab Persetujuan</p>
          </button>

          <button
            type="button"
            onClick={() => setTab("persetujuan")}
            className="text-left p-4 rounded-2xl bg-rose-50 border border-rose-200 hover:bg-rose-100/70 transition"
          >
            <p className="text-xs text-rose-800 font-semibold">Dispensasi Menunggu ACC</p>
            <p className="text-2xl font-extrabold text-rose-900">{pendingDisp.length}</p>
            <p className="text-[11px] text-rose-700 mt-0.5 underline">Buka tab Persetujuan</p>
          </button>
        </div>
      </div>

      {/* TAB 1: RADAR & PERINGATAN */}
      {tab === "radar" && (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Peringatan Ekskul Belum Absen & Pelatih Berhalangan */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2 text-slate-900">
              <Clock className="h-4 w-4 text-amber-600" />
              Ekskul Belum Absen Minggu Ini & Pelatih Berhalangan
            </h2>

            {data.ekskulMissingWeeklyAttendance.length === 0 ? (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                Semua ekskul aktif sudah mencatat sesi latihan dalam 7 hari terakhir.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-bold text-amber-800">
                  Belum isi absen minggu ini ({data.ekskulMissingWeeklyAttendance.length}):
                </p>
                {data.ekskulMissingWeeklyAttendance.map((ex: any) => (
                  <div
                    key={ex.id}
                    className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{ex.name}</p>
                      <p className="text-slate-600">
                        Pelatih: {ex.coachName} • {ex.scheduleDay} {ex.scheduleTime}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-white border text-[11px] font-semibold text-amber-800">
                      Terakhir: {ex.lastSessionDate || "Belum ada"}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {data.coachAbsentSessions.length > 0 && (
              <div className="space-y-2 pt-2 border-t">
                <p className="text-xs font-bold text-rose-700">
                  Catatan Pelatih Berhalangan Hadir:
                </p>
                {data.coachAbsentSessions.map((s: any) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs flex justify-between"
                  >
                    <span>
                      <strong>{s.extracurricularName}</strong> ({s.date}) — {s.coachName}
                    </span>
                    <span className="text-rose-700 font-semibold">
                      {s.recordedByCoordinator ? "Diabsenkan Koordinator" : "Pelatih Absen"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Siswa Sering Alpa Ekskul (>= 3x) */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2 text-slate-900">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              Siswa Sering Alpa Ekskul (≥ 3x)
            </h2>
            {data.frequentAlpaStudents.length === 0 ? (
              <p className="text-xs text-slate-400">
                Belum ada siswa dengan catatan Alpa ≥ 3 kali pada ekstrakurikuler.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
                {data.frequentAlpaStudents.map((item: any) => (
                  <div
                    key={item.memberId}
                    className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="text-xs">
                      <p className="font-bold text-sm text-slate-900">
                        {item.studentName} ({item.classroomName})
                      </p>
                      <p className="text-slate-600">
                        {item.extracurricularName} •{" "}
                        <span className="font-bold text-rose-700">Alpa {item.alpaCount}x</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/koordinator", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "NOTIFY_ALPA_EKSKUL",
                              ...item,
                            }),
                          });
                          showToast("Notifikasi pembinaan dikirim ke Wali Kelas & Guru BK!");
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <Bell className="h-3 w-3" /> Info Wali Kelas/BK
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (
                            !confirm(
                              `Nonaktifkan ${item.studentName} dari ekskul ${item.extracurricularName}?`
                            )
                          )
                            return;
                          await fetch("/api/koordinator", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "DEACTIVATE_MEMBER",
                              memberId: item.memberId,
                              reason: `Alpa ${item.alpaCount}x pada ekskul`,
                            }),
                          });
                          showToast("Peserta dinonaktifkan dari ekskul.");
                          await load();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                      >
                        Nonaktifkan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PERSETUJUAN (PRESTASI & DISPENSASI LOMBA) */}
      {tab === "persetujuan" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-500" /> Persetujuan Prestasi Ekskul
              </h2>
              {pendingAch.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada prestasi menunggu persetujuan.</p>
              ) : (
                pendingAch.map((a: any) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border flex justify-between gap-3"
                  >
                    <div className="text-sm">
                      <p className="font-bold">
                        {a.rank} — {a.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {a.extracurricular.name} • Tingkat {a.level} • Peserta:{" "}
                        {a.students.map((s: any) => s.student.name).join(", ")}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={async () => {
                          await fetch("/api/koordinator", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "APPROVE_ACHIEVEMENT",
                              achievementId: a.id,
                              approve: true,
                            }),
                          });
                          showToast("Prestasi disetujui & tampil di profil siswa!");
                          await load();
                        }}
                        className="p-2 rounded-xl bg-emerald-600 text-white"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        onClick={async () => {
                          await fetch("/api/koordinator", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "APPROVE_ACHIEVEMENT",
                              achievementId: a.id,
                              approve: false,
                            }),
                          });
                          showToast("Prestasi ditolak.");
                          await load();
                        }}
                        className="p-2 rounded-xl bg-rose-600 text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Calendar className="h-4 w-4 text-emerald-600" /> Persetujuan Dispensasi Lomba
              </h2>
              {pendingDisp.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada pengajuan dispensasi lomba.</p>
              ) : (
                pendingDisp.map((d: any) => (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border space-y-2.5"
                  >
                    <div className="flex justify-between gap-3">
                      <div className="text-sm">
                        <p className="font-bold">{d.eventName}</p>
                        <p className="text-xs text-slate-500">
                          {d.extracurricular.name} • {d.startDate} s.d. {d.endDate}
                        </p>
                      </div>
                      <div className="flex gap-1.5 shrink-0 items-start">
                        <button
                          onClick={async () => {
                            await fetch("/api/koordinator", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "APPROVE_DISPENSASI",
                                dispensasiId: d.id,
                              }),
                            });
                            showToast("Dispensasi disetujui & otomatis tampil di Presensi KBM Guru!");
                            await load();
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-xl"
                        >
                          Setujui
                        </button>
                        <button
                          onClick={() => {
                            setRejectReason("");
                            setRejectDispModal(d);
                          }}
                          className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3 py-2 rounded-xl"
                        >
                          Tolak
                        </button>
                      </div>
                    </div>
                    {d.participants?.length > 0 && (
                      <div className="text-xs bg-white border rounded-xl p-2.5">
                        <p className="font-semibold text-slate-700 mb-1">
                          Daftar Peserta ({d.participants.length} siswa):
                        </p>
                        <div className="hidden md:flex flex-wrap gap-1.5">
                          {d.participants.map((p: any) => (
                            <span
                              key={p.id}
                              className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-medium"
                            >
                              {p.name} ({p.classroomName})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Riwayat Dispensasi + Cetak Surat PDF */}
          {historyDisp.length > 0 && (
            <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
              <h2 className="font-bold text-base">Riwayat Dispensasi Lomba</h2>
              <div className="space-y-2">
                {historyDisp.map((d: any) => (
                  <div
                    key={d.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-sm">{d.eventName}</p>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            d.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {d.status === "APPROVED" ? "Disetujui" : "Ditolak"}
                        </span>
                      </div>
                      <p className="text-slate-500">
                        {d.extracurricular.name} • {d.startDate} s.d. {d.endDate} •{" "}
                        {d.participants?.length || 0} siswa
                      </p>
                      {d.rejectionReason && (
                        <p className="text-rose-700 font-semibold mt-0.5">
                          Alasan Penolakan: {d.rejectionReason}
                        </p>
                      )}
                    </div>
                    {d.status === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => printDispensasiPdf(d)}
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 shrink-0"
                      >
                        <FileDown className="h-3.5 w-3.5" /> Cetak Surat Dispensasi (PDF)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PESERTA & JADWAL */}
      {tab === "peserta" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-600" /> Masukkan / Pindahkan Peserta Ekskul
            </h2>
            <p className="text-xs text-slate-500">
              Berguna untuk siswa pindahan atau siswa yang belum memilih ekskul.
            </p>

            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Cari nama, NIS, atau kelas..."
                  className="w-full border rounded-xl pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyWithoutEkskul}
                  onChange={(e) => setOnlyWithoutEkskul(e.target.checked)}
                />
                Hanya yang belum punya ekskul
              </label>
            </div>

            <select
              value={
                filteredManualStudents.some((s: any) => s.id === assignForm.studentId)
                  ? assignForm.studentId
                  : filteredManualStudents[0]?.id || ""
              }
              onChange={(e) => setAssignForm({ ...assignForm, studentId: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {filteredManualStudents.length === 0 ? (
                <option value="">Tidak ada siswa sesuai pencarian</option>
              ) : (
                filteredManualStudents.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.nis} ({s.classroom?.name || "-"})
                  </option>
                ))
              )}
            </select>

            <select
              value={assignForm.extracurricularId}
              onChange={(e) => setAssignForm({ ...assignForm, extracurricularId: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {data.ekskuls.map((e: any) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <button
              disabled={!filteredManualStudents.length}
              onClick={async () => {
                const targetStudentId =
                  filteredManualStudents.some((s: any) => s.id === assignForm.studentId)
                    ? assignForm.studentId
                    : filteredManualStudents[0]?.id;
                if (!targetStudentId) return;
                await fetch("/api/koordinator", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "MOVE_OR_ASSIGN_STUDENT",
                    studentId: targetStudentId,
                    extracurricularId: assignForm.extracurricularId,
                  }),
                });
                showToast("Peserta berhasil ditempatkan ke ekskul!");
                await load();
              }}
              className="bg-slate-900 disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-sm"
            >
              Simpan Penempatan
            </button>
            <div className="pt-3 border-t border-slate-200">
              <TemplateImportBar
                type="ekskul"
                label={`Import Anggota Massal ke Ekskul Terpilih (${
                  (data.extracurriculars || []).find((e: any) => e.id === assignForm.extracurricularId)?.name || "-"
                }):`}
                onParsedRows={async (parsed) => {
                  const rows = parsed.map(([nis, name]) => ({ nis, name }));
                  const res = await fetch("/api/koordinator", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "IMPORT_MEMBERS_BULK",
                      extracurricularId: assignForm.extracurricularId,
                      rows,
                    }),
                  });
                  const d = await res.json();
                  if (res.ok) {
                    showToast(`${d.count || 0} anggota berhasil diimpor ke ekskul!`);
                    await load();
                  }
                }}
              />
            </div>
          </div>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base">Rekap Sesi Terlaksana & Kelola Jadwal Pelatih</h2>
            {data.ekskuls.map((ex: any) => (
              <div
                key={ex.id}
                className="p-3.5 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-bold">{ex.name}</p>
                  <p className="text-xs text-slate-500">
                    Pelatih: {ex.coach?.name || "-"} • {ex.scheduleDay}, {ex.scheduleTime} ({ex.location})
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={ex.coachId || ""}
                    onChange={async (e) => {
                      await fetch("/api/koordinator", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "ASSIGN_COACH",
                          extracurricularId: ex.id,
                          coachId: e.target.value,
                        }),
                      });
                      showToast(`Pelatih ${ex.name} diperbarui.`);
                      await load();
                    }}
                    className="text-xs bg-white border rounded-xl px-2.5 py-1"
                  >
                    <option value="">-- Tunjuk Pelatih --</option>
                    {(data.coaches || []).map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {String(c.nip || "").startsWith("EXT-") ? "[Pelatih Luar]" : ""}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    {ex.sessions.length} Sesi
                  </span>
                  <button
                    onClick={() => {
                      setSchedConflict(null);
                      setSchedModal({ ...ex });
                    }}
                    className="text-xs font-semibold bg-white border px-2.5 py-1 rounded-xl"
                  >
                    Ubah Jadwal
                  </button>
                  <button
                    onClick={() => {
                      const init: Record<string, string> = {};
                      ex.members
                        .filter((m: any) => m.status === "AKTIF")
                        .forEach((m: any) => (init[m.studentId] = "HADIR"));
                      setAbsenMap(init);
                      setAbsenModal(ex);
                    }}
                    className="text-xs font-semibold bg-slate-900 text-white px-2.5 py-1 rounded-xl"
                  >
                    Absenkan
                  </button>
                </div>
              </div>
            ))}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formEl = e.currentTarget;
                const fd = new FormData(formEl);
                const res = await fetch("/api/koordinator", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "CREATE_EXTERNAL_COACH",
                    name: fd.get("coachName"),
                    username: fd.get("coachUsername"),
                    extracurricularId: fd.get("extracurricularId"),
                  }),
                });
                const d = await res.json();
                if (!res.ok) {
                  showToast(d.error || "Gagal menambah pelatih luar");
                  return;
                }
                formEl.reset();
                showToast("Pelatih luar berhasil dibuat (sandi awal: 123456)!");
                await load();
              }}
              className="p-4 rounded-2xl bg-sky-50 border border-sky-200 grid sm:grid-cols-4 gap-2 text-xs"
            >
              <input
                name="coachName"
                required
                placeholder="Nama Pelatih Luar (Non-Pegawai)"
                className="border rounded-xl px-3 py-2 bg-white"
              />
              <input
                name="coachUsername"
                required
                placeholder="Username Login (cth: pelatih_silat)"
                className="border rounded-xl px-3 py-2 bg-white"
              />
              <select name="extracurricularId" className="border rounded-xl px-3 py-2 bg-white">
                <option value="">-- Tugaskan Ekskul --</option>
                {data.ekskuls.map((ex: any) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="bg-sky-700 text-white font-bold rounded-xl px-3 py-2"
              >
                + Tambah Pelatih Luar
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: REKAP & UNDUH */}
      {tab === "rekap" && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base">Progres Pengisian Predikat Rapor Ekskul</h2>
              <p className="text-xs text-slate-500">
                Pantau kesiapan nilai predikat dari masing-masing pelatih sebelum pembagian rapor.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/api/koordinator/export?format=xlsx"
                className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Unduh Rekap (.XLSX)
              </a>
              <button
                type="button"
                onClick={() =>
                  setPdfPreview({
                    pdfUrl: "/api/koordinator/export?format=pdf",
                    xlsxUrl: "/api/koordinator/export?format=xlsx",
                    title: "Pratinjau Rekap Ekstrakurikuler Sekolah",
                  })
                }
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <FileDown className="h-3.5 w-3.5" /> Preview & Cetak (.PDF)
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            {data.predicateProgress.map((p: any) => {
              const pct = p.activeCount > 0 ? Math.round((p.filledCount / p.activeCount) * 100) : 100;
              return (
                <div key={p.id} className="p-4 rounded-2xl bg-slate-50 border space-y-2">
                  <div className="flex justify-between items-center text-sm">
                    <div>
                      <p className="font-bold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">
                        Pelatih: {p.coachName} • {p.sessionCount} sesi
                      </p>
                    </div>
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        pct === 100
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {p.filledCount}/{p.activeCount} terisi ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${pct === 100 ? "bg-emerald-600" : "bg-amber-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: DAFTAR SISWA BELUM PILIH EKSKUL */}
      {noEkskulModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">
                Siswa Belum Memilih Ekskul Pilihan ({data.studentsWithoutElective.length})
              </h3>
              <button
                type="button"
                onClick={() => setNoEkskulModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {data.studentsWithoutElective.length === 0 ? (
              <p className="text-sm text-emerald-700">Semua siswa aktif sudah memilih ekskul!</p>
            ) : (
              <div className="space-y-2">
                {data.studentsWithoutElective.map((st: any) => {
                  const chosenId = noEkskulTargetMap[st.id] || electiveEkskuls[0]?.id || data.ekskuls[0]?.id;
                  return (
                    <div
                      key={st.id}
                      className="p-3 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-sm">{st.name}</p>
                        <p className="text-slate-500">
                          NIS: {st.nis} • Kelas {st.classroom?.name || "-"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={chosenId}
                          onChange={(e) =>
                            setNoEkskulTargetMap({ ...noEkskulTargetMap, [st.id]: e.target.value })
                          }
                          className="border rounded-xl px-2.5 py-1.5 text-xs bg-white"
                        >
                          {(electiveEkskuls.length ? electiveEkskuls : data.ekskuls).map((ex: any) => (
                            <option key={ex.id} value={ex.id}>
                              {ex.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/koordinator", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "MOVE_OR_ASSIGN_STUDENT",
                                studentId: st.id,
                                extracurricularId: chosenId,
                              }),
                            });
                            showToast(`${st.name} berhasil ditempatkan!`);
                            await load();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold shrink-0"
                        >
                          Tempatkan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: RINCIAN ANTREAN / SELEKSI & UBAH KUOTA CEPAT */}
      {queueModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base">Rincian Antrean / Seleksi & Kuota Ekskul</h3>
              <button
                type="button"
                onClick={() => setQueueModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {data.ekskuls.map((ex: any) => {
                const activeCount = ex.members.filter((m: any) => m.status === "AKTIF").length;
                const queueCount = ex.members.filter((m: any) =>
                  ["WAITING_LIST", "SELEKSI"].includes(m.status)
                ).length;
                const qVal = quotaDraft[ex.id] ?? String(ex.maxQuota);
                return (
                  <div
                    key={ex.id}
                    className="p-3.5 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-sm">{ex.name}</p>
                      <p className="text-slate-600">
                        Aktif: {activeCount}/{ex.maxQuota} •{" "}
                        <span className={queueCount > 0 ? "font-bold text-sky-700" : ""}>
                          Antrean/Seleksi: {queueCount}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-slate-600">Kuota:</label>
                      <input
                        type="number"
                        min={1}
                        value={qVal}
                        onChange={(e) => setQuotaDraft({ ...quotaDraft, [ex.id]: e.target.value })}
                        className="w-16 border rounded-xl px-2 py-1 bg-white font-bold"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/koordinator", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "UPDATE_EKSKUL_QUOTA",
                              extracurricularId: ex.id,
                              maxQuota: Number(qVal),
                            }),
                          });
                          showToast(`Kuota ${ex.name} diperbarui menjadi ${qVal}.`);
                          await load();
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white font-bold"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TOLAK DISPENSASI DENGAN ALASAN */}
      {rejectDispModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await fetch("/api/koordinator", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "REJECT_DISPENSASI",
                  dispensasiId: rejectDispModal.id,
                  reason: rejectReason,
                }),
              });
              setRejectDispModal(null);
              showToast("Dispensasi ditolak & notifikasi dikirim ke Pelatih.");
              await load();
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-3"
          >
            <h3 className="font-bold text-base">Tolak Dispensasi — {rejectDispModal.eventName}</h3>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Tuliskan alasan penolakan untuk Pelatih..."
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectDispModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 bg-rose-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Tolak Dispensasi
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL UBAH JADWAL EKSKUL (+ DETEKSI BENTROK) */}
      {schedModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch("/api/koordinator", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "UPDATE_EKSKUL_SCHEDULE",
                  extracurricularId: schedModal.id,
                  scheduleDay: schedModal.scheduleDay,
                  scheduleTime: schedModal.scheduleTime,
                  location: schedModal.location,
                  force: Boolean(schedConflict),
                }),
              });
              const json = await res.json();
              if (json.conflict) {
                setSchedConflict(json.conflictNames || []);
                return;
              }
              setSchedConflict(null);
              setSchedModal(null);
              showToast("Jadwal & lokasi latihan diperbarui!");
              await load();
            }}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-3"
          >
            <h3 className="font-bold text-base">Ubah Jadwal — {schedModal.name}</h3>
            <select
              required
              value={schedModal.scheduleDay}
              onChange={(e) => {
                setSchedConflict(null);
                setSchedModal({ ...schedModal, scheduleDay: e.target.value });
              }}
              className="w-full border rounded-xl px-3 py-2 text-sm bg-white"
            >
              {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <input
                type="time"
                required
                value={(String(schedModal.scheduleTime || "15:00 - 17:00").split("-")[0] || "15:00").trim().replace(".", ":")}
                onChange={(e) => {
                  setSchedConflict(null);
                  const end = (String(schedModal.scheduleTime || "15:00 - 17:00").split("-")[1] || "17:00").trim().replace(".", ":");
                  setSchedModal({ ...schedModal, scheduleTime: `${e.target.value} - ${end}` });
                }}
                className="flex-1 border rounded-xl px-3 py-2 text-sm bg-white"
              />
              <span className="text-xs text-slate-400">s/d</span>
              <input
                type="time"
                required
                value={(String(schedModal.scheduleTime || "15:00 - 17:00").split("-")[1] || "17:00").trim().replace(".", ":")}
                onChange={(e) => {
                  setSchedConflict(null);
                  const start = (String(schedModal.scheduleTime || "15:00 - 17:00").split("-")[0] || "15:00").trim().replace(".", ":");
                  setSchedModal({ ...schedModal, scheduleTime: `${start} - ${e.target.value}` });
                }}
                className="flex-1 border rounded-xl px-3 py-2 text-sm bg-white"
              />
            </div>
            <input
              required
              placeholder="Lokasi Latihan"
              value={schedModal.location}
              onChange={(e) => {
                setSchedConflict(null);
                setSchedModal({ ...schedModal, location: e.target.value });
              }}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            {schedConflict && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-1">
                <p className="font-bold">Peringatan Bentrok Jadwal & Lokasi!</p>
                <p>Lokasi & jam ini beririsan dengan: {schedConflict.join(", ")}.</p>
                <p>Klik &quot;Tetap Simpan&quot; jika memang disengaja.</p>
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setSchedConflict(null);
                  setSchedModal(null);
                }}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className={`flex-1 text-white py-2 rounded-xl text-sm font-semibold ${
                  schedConflict ? "bg-amber-600" : "bg-emerald-600"
                }`}
              >
                {schedConflict ? "Tetap Simpan" : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ABSENKAN PELATIH */}
      {absenModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <h3 className="font-bold text-base">
              Absenkan {absenModal.name} (Diabsenkan Koordinator)
            </h3>
            <input
              type="date"
              value={absenDate}
              onChange={(e) => setAbsenDate(e.target.value)}
              className="border rounded-xl px-3 py-1.5 text-sm"
            />
            <div className="space-y-2">
              {absenModal.members
                .filter((m: any) => m.status === "AKTIF")
                .map((m: any) => (
                  <div
                    key={m.id}
                    className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border text-xs"
                  >
                    <span className="font-bold">{m.student.name}</span>
                    <div className="flex gap-1">
                      {["HADIR", "SAKIT", "IZIN", "ALPA"].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setAbsenMap({ ...absenMap, [m.studentId]: st })}
                          className={`px-2 py-1 rounded-lg font-bold ${
                            absenMap[m.studentId] === st
                              ? "bg-emerald-600 text-white"
                              : "bg-white border"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAbsenModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  const records = Object.entries(absenMap).map(([studentId, status]) => ({
                    studentId,
                    status,
                  }));
                  await fetch("/api/koordinator", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "RECORD_COORDINATOR_ATTENDANCE",
                      extracurricularId: absenModal.id,
                      date: absenDate,
                      records,
                    }),
                  });
                  setAbsenModal(null);
                  showToast("Absensi tersimpan (Diabsenkan Koordinator).");
                  await load();
                }}
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Simpan Absensi
              </button>
            </div>
          </div>
        </div>
      )}

      <MobileBottomNav
        activeId={tab}
        onChange={(id) => setTab(id as any)}
        items={[
          { id: "radar", label: "Radar", icon: AlertTriangle },
          { id: "persetujuan", label: `ACC (${pendingAch.length + pendingDisp.length})`, icon: Check },
          { id: "peserta", label: "Peserta", icon: Users },
          { id: "rekap", label: "Rekap", icon: ClipboardCheck },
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
