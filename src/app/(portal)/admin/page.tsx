"use client";

import { useEffect, useState } from "react";
import { TemplateImportBar } from "@/components/TemplateImportBar";
import {
  Settings,
  Users,
  BookOpen,
  Megaphone,
  QrCode,
  Printer,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  ArrowUpCircle,
} from "lucide-react";
import { QrCodeImage } from "@/components/QrCodeImage";
import { ROLE_LABELS } from "@/lib/constants";

const TEACHER_ROLE_OPTIONS = [
  "GURU_MAPEL",
  "WALI_KELAS",
  "GURU_WALI",
  "GURU_BK",
  "PELATIH_EKSKUL",
  "KOORDINATOR_EKSKUL",
  "PETUGAS_TATIB",
];

export default function AdminPage() {
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<"profil" | "siswa" | "guru" | "mapel" | "pengumuman" | "qr">(
    "profil"
  );
  const [toast, setToast] = useState("");
  const [settingsForm, setSettingsForm] = useState<any>({});
  const [holidayInput, setHolidayInput] = useState({ date: "", label: "" });
  const [syncingHolidays, setSyncingHolidays] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [bulkClassId, setBulkClassId] = useState("");
  const [csvText, setCsvText] = useState("");
  const [qrLayout, setQrLayout] = useState<"idcard" | "sticker">("idcard");
  const [qrFilter, setQrFilter] = useState("");
  const [roleEditModal, setRoleEditModal] = useState<any>(null);
  const [roleDraft, setRoleDraft] = useState<string[]>([]);
  const [teacherSearch, setTeacherSearch] = useState("");
  const [teacherStatusFilter, setTeacherStatusFilter] = useState("ALL");
  const [teacherPositionFilter, setTeacherPositionFilter] = useState("ALL");
  const [teacherCsvText, setTeacherCsvText] = useState("");
  const [editTeacherModal, setEditTeacherModal] = useState<any>(null);
  const [editTeacherForm, setEditTeacherForm] = useState({
    nip: "",
    name: "",
    phone: "",
    email: "",
    position: "Guru Mapel",
    address: "",
  });

  // Forms
  const [newStudent, setNewStudent] = useState({
    nis: "",
    nisn: "",
    name: "",
    parentName: "",
    classroomId: "",
    entryDate: new Date().toISOString().slice(0, 10),
  });
  const [newTeacher, setNewTeacher] = useState({
    nip: "",
    name: "",
    username: "",
    phone: "",
    email: "",
    position: "Guru Mapel",
    address: "",
    role: "GURU_MAPEL",
  });
  const [newAdmin, setNewAdmin] = useState({ username: "", fullName: "" });
  const [newSubject, setNewSubject] = useState({ code: "", name: "", kkm: 75 });
  const [newEkskul, setNewEkskul] = useState({
    name: "",
    scheduleDay: "Jumat",
    scheduleTime: "15:00 - 17:00",
    location: "Lapangan Sekolah",
    maxQuota: 30,
    registrationType: "LANGSUNG",
    coachId: "",
  });
  const [extCoach, setExtCoach] = useState({
    name: "",
    username: "",
    extracurricularId: "",
  });
  const [newAnn, setNewAnn] = useState({
    title: "",
    content: "",
    category: "UMUM",
    targetAudience: "SEMUA",
  });

  function showToast(t: string) {
    setToast(t);
    setTimeout(() => setToast(""), 3500);
  }

  async function load() {
    const res = await fetch("/api/admin");
    if (res.ok) {
      const json = await res.json();
      setData(json);
      if (json.settings) setSettingsForm(json.settings);
      if (!newStudent.classroomId && json.classrooms?.length > 0) {
        setNewStudent((p) => ({ ...p, classroomId: json.classrooms[0].id }));
        setBulkClassId(json.classrooms[0].id);
      }
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function postAdmin(payload: any, msg: string) {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast(msg);
      await load();
    }
  }

  function handleImageUpload(field: string, file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSettingsForm((p: any) => ({ ...p, [field]: String(reader.result) }));
    };
    reader.readAsDataURL(file);
  }

  async function importCsvStudents() {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = lines.map((line) => {
      const [nis, nisn, name, classroomName, parentName] = line.split(",").map((s) => s.trim());
      return { nis, nisn, name, classroomName, parentName };
    });
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "IMPORT_STUDENTS_BULK", rows }),
    });
    const d = await res.json();
    if (res.ok) {
      setCsvText("");
      showToast(`${d.count} siswa berhasil diimpor!`);
      await load();
    }
  }

  if (!data) return <div className="p-8 text-slate-500 text-sm">Memuat Panel Administrator...</div>;

  const filteredStudents = (data.students || []).filter((s: any) => {
    const q = studentSearch.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.nis.includes(studentSearch) ||
      (s.user?.username || "").toLowerCase().includes(q)
    );
  });
  const isSuperAdmin = Boolean(data?.isSuperAdmin);

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-lg text-sm font-semibold print:hidden">
          {toast}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <Settings className="h-5 w-5 text-emerald-600" />
              Panel Administrator Sekolah
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  isSuperAdmin ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"
                }`}
              >
                {isSuperAdmin ? "Admin Utama" : "Admin / Staf TU"}
              </span>
            </h1>
            <p className="text-xs text-slate-500">
              {isSuperAdmin
                ? "Akses penuh: Pengaturan Inti, Akun Admin/TU, Data Induk, Kenaikan Kelas, Backup, & QR."
                : "Akses operasional: Data Siswa, Pegawai, Kelas, Mapel, Ekskul, Pengumuman, SKL, & QR."}
            </p>
          </div>
          {isSuperAdmin && (
            <div className="flex flex-wrap gap-2">
              <a
                href="/api/admin/archive"
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl w-fit"
              >
                <Download className="h-4 w-4" /> Pusat Arsip Semester (.XLSX)
              </a>
              <a
                href="/api/admin?backup=1"
                className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl w-fit"
              >
                <Download className="h-4 w-4" /> Backup Data (.JSON)
              </a>
            </div>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            ...(isSuperAdmin
              ? [{ id: "profil", label: "Profil & Pengaturan", icon: Settings }]
              : []),
            { id: "siswa", label: "Siswa, Impor & Naik Kelas", icon: Users },
            { id: "guru", label: "Guru & Plotting Wali", icon: Users },
            { id: "mapel", label: "Mapel & Ekskul", icon: BookOpen },
            { id: "pengumuman", label: "Pengumuman & SKL", icon: Megaphone },
            { id: "qr", label: "Cetak QR Siswa", icon: QrCode },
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
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PROFIL & PENGATURAN SEKOLAH */}
      {tab === "profil" && !isSuperAdmin && (
        <div className="bg-sky-50 border border-sky-200 rounded-3xl p-6 text-sm text-sky-900">
          <p className="font-bold">Mode Admin / Staf TU Biasa</p>
          <p className="text-xs mt-1">
            Pengaturan inti sekolah, kelola akun Admin/TU, kenaikan kelas massal, dan backup data
            hanya dapat diakses oleh <b>Admin Utama</b>. Silakan gunakan tab Siswa, Guru, Mapel,
            Pengumuman, atau Cetak QR.
          </p>
        </div>
      )}
      {tab === "profil" && isSuperAdmin && (
        <div className="grid lg:grid-cols-3 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postAdmin(
                { action: "UPDATE_SETTINGS", ...settingsForm },
                "Profil & Pengaturan Sekolah berhasil disimpan!"
              );
            }}
            className="lg:col-span-2 bg-white rounded-3xl border p-6 shadow-sm space-y-4"
          >
            <h2 className="font-bold text-base">Profil Sekolah, Kop Surat, & Aturan Sistem</h2>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs font-semibold text-slate-600">Nama Sekolah (SMP/MTs)</label>
                <input
                  value={settingsForm.schoolName || ""}
                  onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">NPSN</label>
                <input
                  value={settingsForm.npsn || ""}
                  onChange={(e) => setSettingsForm({ ...settingsForm, npsn: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-600">Alamat Sekolah</label>
                <input
                  value={settingsForm.address || ""}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Nama Kepala Sekolah</label>
                <input
                  value={settingsForm.principalName || ""}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, principalName: e.target.value })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">NIP Kepala Sekolah</label>
                <input
                  value={settingsForm.principalNip || ""}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, principalNip: e.target.value })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Tahun Ajaran</label>
                <input
                  value={settingsForm.academicYear || ""}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, academicYear: e.target.value })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Semester Aktif</label>
                <select
                  value={settingsForm.semester || "GANJIL"}
                  onChange={(e) => setSettingsForm({ ...settingsForm, semester: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                >
                  <option value="GANJIL">GANJIL</option>
                  <option value="GENAP">GENAP</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Maks. Ekskul Pilihan</label>
                <input
                  type="number"
                  value={settingsForm.maxEkskulChoice || 2}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, maxEkskulChoice: Number(e.target.value) })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Batas Kritis Poin Tatib</label>
                <input
                  type="number"
                  value={settingsForm.tatibCriticalThreshold || 50}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      tatibCriticalThreshold: Number(e.target.value),
                    })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Periode SKL Buka</label>
                <input
                  type="datetime-local"
                  value={settingsForm.sklOpenFrom || ""}
                  onChange={(e) => setSettingsForm({ ...settingsForm, sklOpenFrom: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Periode SKL Tutup</label>
                <input
                  type="datetime-local"
                  value={settingsForm.sklOpenUntil || ""}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, sklOpenUntil: e.target.value })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Periode Nilai Akhir Mapel Buka
                </label>
                <input
                  type="datetime-local"
                  value={settingsForm.gradesOpenFrom || ""}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, gradesOpenFrom: e.target.value })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Periode Nilai Akhir Mapel Tutup
                </label>
                <input
                  type="datetime-local"
                  value={settingsForm.gradesOpenUntil || ""}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, gradesOpenUntil: e.target.value })
                  }
                  className="w-full border rounded-xl px-3 py-2 mt-1"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs">
              {[
                { key: "pemkotLogoDataUrl", label: "Logo Pemkot (Kiri)" },
                { key: "schoolLogoDataUrl", label: "Logo Sekolah (Kanan)" },
                { key: "principalSignDataUrl", label: "Tanda Tangan Kepsek (PNG)" },
                { key: "schoolStampDataUrl", label: "Stempel Sekolah (PNG)" },
              ].map((img) => (
                <div key={img.key} className="p-3 rounded-2xl bg-slate-50 border flex items-center gap-3">
                  {settingsForm[img.key] ? (
                    <img
                      src={settingsForm[img.key]}
                      alt={img.label}
                      className="h-12 w-12 object-contain rounded-lg bg-white border p-1 shrink-0"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded-lg bg-white border flex items-center justify-center text-[10px] text-slate-400 shrink-0">
                      Kosong
                    </div>
                  )}
                  <div className="min-w-0">
                    <label className="font-bold block mb-1">{img.label}</label>
                    <input
                      type="file"
                      accept="image/*"
                      className="w-full"
                      onChange={(e) => handleImageUpload(img.key, e.target.files?.[0])}
                    />
                  </div>
                </div>
              ))}
            </div>

            {(() => {
              let holidayList: { date: string; label: string }[] = [];
              try {
                const parsed = JSON.parse(settingsForm.globalHolidays || "[]");
                if (Array.isArray(parsed)) {
                  holidayList = parsed
                    .map((h: any) =>
                      typeof h === "string"
                        ? { date: h, label: "Hari Libur" }
                        : { date: String(h?.date || ""), label: String(h?.label || "Hari Libur") }
                    )
                    .filter((h) => h.date)
                    .sort((a, b) => a.date.localeCompare(b.date));
                }
              } catch {}

              const updateHolidays = (next: { date: string; label: string }[]) => {
                setSettingsForm({
                  ...settingsForm,
                  globalHolidays: JSON.stringify(
                    next.sort((a, b) => a.date.localeCompare(b.date))
                  ),
                });
              };

              return (
                <div className="p-4 rounded-2xl bg-slate-50 border space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">
                        Hari Libur Nasional &amp; Sekolah (Blokir Presensi)
                      </h4>
                      <p className="text-xs text-slate-500">
                        Tanggal pada daftar ini otomatis memblokir presensi KBM &amp; Ekskul.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={syncingHolidays}
                      onClick={async () => {
                        setSyncingHolidays(true);
                        try {
                          const res = await fetch("/api/admin", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "SYNC_GOOGLE_HOLIDAYS" }),
                          });
                          const json = await res.json();
                          if (res.ok && json.holidays) {
                            setSettingsForm((p: any) => ({
                              ...p,
                              globalHolidays: JSON.stringify(json.holidays),
                            }));
                            setToast(
                              `Sinkronisasi Google Calendar berhasil (${json.addedCount} libur baru ditambahkan).`
                            );
                          } else {
                            setToast(json.error || "Gagal sinkron Google Calendar");
                          }
                        } finally {
                          setSyncingHolidays(false);
                        }
                      }}
                      className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold px-3.5 py-2 rounded-xl text-xs"
                    >
                      {syncingHolidays ? "Menyinkronkan..." : "📅 Sinkron Libur Nasional (Google Calendar)"}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2 items-center">
                    <input
                      type="date"
                      value={holidayInput.date}
                      onChange={(e) => setHolidayInput({ ...holidayInput, date: e.target.value })}
                      className="border rounded-xl px-3 py-1.5 text-xs bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Keterangan libur (mis. Libur Semester)"
                      value={holidayInput.label}
                      onChange={(e) => setHolidayInput({ ...holidayInput, label: e.target.value })}
                      className="border rounded-xl px-3 py-1.5 text-xs bg-white flex-1 min-w-[180px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!holidayInput.date) return;
                        const filtered = holidayList.filter((h) => h.date !== holidayInput.date);
                        updateHolidays([
                          ...filtered,
                          { date: holidayInput.date, label: holidayInput.label.trim() || "Libur Sekolah" },
                        ]);
                        setHolidayInput({ date: "", label: "" });
                      }}
                      className="bg-slate-800 text-white font-bold px-3.5 py-1.5 rounded-xl text-xs"
                    >
                      + Tambah Libur
                    </button>
                  </div>

                  {holidayList.length > 0 ? (
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {holidayList.map((h) => (
                        <div
                          key={h.date}
                          className="flex items-center justify-between gap-2 bg-white border rounded-xl px-3 py-1.5 text-xs"
                        >
                          <span>
                            <strong className="font-mono text-slate-800">{h.date}</strong> — {h.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateHolidays(holidayList.filter((x) => x.date !== h.date))}
                            className="text-rose-600 font-bold hover:underline shrink-0"
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">Belum ada tanggal libur tercatat.</p>
                  )}
                  <p className="text-[11px] text-amber-700">
                    Catatan: Setelah menambah atau menghapus libur manual, klik{" "}
                    <strong>Simpan Profil &amp; Pengaturan</strong> di bawah.
                  </p>
                </div>
              );
            })()}

            <button
              type="submit"
              className="bg-emerald-600 text-white font-bold px-6 py-2.5 rounded-xl text-sm"
            >
              Simpan Profil & Pengaturan
            </button>
          </form>

          {/* Multi-Akun Admin (Operator & TU) */}
          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-base">Akun Administrator & Staf TU</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await postAdmin(
                  { action: "CREATE_ADMIN_ACCOUNT", ...newAdmin },
                  "Akun Admin/TU ditambahkan (Password: 123456)."
                );
                setNewAdmin({ username: "", fullName: "" });
              }}
              className="space-y-2.5"
            >
              <input
                required
                placeholder="Username Admin/TU"
                value={newAdmin.username}
                onChange={(e) => setNewAdmin({ ...newAdmin, username: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Nama Lengkap"
                value={newAdmin.fullName}
                onChange={(e) => setNewAdmin({ ...newAdmin, fullName: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <button type="submit" className="w-full bg-slate-900 text-white py-2 rounded-xl text-xs font-bold">
                Tambah Akun Admin/TU
              </button>
            </form>
            <div className="space-y-2">
              {(data.adminUsers || []).map((a: any) => {
                const isMain = Boolean(a.isSuperAdmin || a.username === "admin");
                return (
                  <div key={a.id} className="p-2.5 rounded-xl bg-slate-50 border text-xs flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {a.fullName}{" "}
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isMain ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"}`}>
                          {isMain ? "Admin Utama" : "Admin/TU"}
                        </span>
                      </p>
                      <p className="text-slate-500">
                        Username: {a.username} • {a.isActive ? "Aktif" : "Nonaktif"}
                      </p>
                    </div>
                    {!isMain && (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            postAdmin(
                              { action: "TOGGLE_ADMIN_ACTIVE", userId: a.id, isActive: !a.isActive },
                              `Status ${a.fullName} diperbarui.`
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-white border font-semibold"
                        >
                          {a.isActive ? "Nonaktif" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!confirm(`Hapus akun Admin/TU "${a.fullName}"?`)) return;
                            postAdmin(
                              { action: "DELETE_ADMIN_ACCOUNT", userId: a.id },
                              `Akun ${a.fullName} dihapus.`
                            );
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold"
                        >
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Panel Audit Log Admin Utama */}
          <div className="lg:col-span-2 bg-white rounded-3xl border p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base">Riwayat Aktivitas Penting (Audit Log)</h2>
            {(data.auditLogs || []).length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada catatan aktivitas sensitif.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
                {(data.auditLogs || []).map((log: any) => (
                  <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{log.actorName}</span>{" "}
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                        {log.action}
                      </span>{" "}
                      • <span className="font-semibold">{log.target}</span>
                      {log.detail && <span className="text-slate-500"> — {log.detail}</span>}
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(log.createdAt).toLocaleString("id-ID")}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DATA SISWA, IMPOR GOOGLE SHEETS/CSV, & NAIK KELAS */}
      {tab === "siswa" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await postAdmin(
                  { action: "CREATE_STUDENT", ...newStudent },
                  "Siswa baru ditambahkan (Sandi: 123456, PIN: 1234)."
                );
                setNewStudent({ ...newStudent, nis: "", nisn: "", name: "", parentName: "" });
              }}
              className="bg-white rounded-3xl border p-6 shadow-sm space-y-2.5"
            >
              <h2 className="font-bold text-base">Tambah Siswa Baru</h2>
              <input
                required
                placeholder="NIS"
                value={newStudent.nis}
                onChange={(e) => setNewStudent({ ...newStudent, nis: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="NISN"
                value={newStudent.nisn}
                onChange={(e) => setNewStudent({ ...newStudent, nisn: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Nama Lengkap"
                value={newStudent.name}
                onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <input
                placeholder="Nama Orang Tua"
                value={newStudent.parentName}
                onChange={(e) => setNewStudent({ ...newStudent, parentName: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={newStudent.entryDate}
                onChange={(e) => setNewStudent({ ...newStudent, entryDate: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              />
              <select
                value={newStudent.classroomId}
                onChange={(e) => setNewStudent({ ...newStudent, classroomId: e.target.value })}
                className="w-full border rounded-xl px-3 py-2 text-sm"
              >
                {data.classrooms.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>
              <button type="submit" className="w-full bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-bold">
                Simpan Siswa
              </button>
            </form>

            {/* Impor CSV / Google Sheets & Naik Kelas Massal */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Upload className="h-4 w-4 text-emerald-600" /> Impor Massal dari Excel / Google Sheets / CSV
                </h2>
                <TemplateImportBar
                  type="siswa"
                  label="Unduh Template Resmi atau Upload File Excel (.xlsx) / CSV Siswa:"
                  onParsedRows={async (parsed) => {
                    const rows = parsed
                      .map(([nis, nisn, name, classroomName, parentName]) => ({
                        nis,
                        nisn: nisn || nis,
                        name,
                        classroomName,
                        parentName,
                      }))
                      .filter((r) => r.nis && r.name);
                    if (rows.length === 0) return;
                    await postAdmin(
                      { action: "IMPORT_STUDENTS_BULK", rows },
                      `Berhasil impor ${rows.length} baris siswa dari file!`
                    );
                  }}
                />
                <p className="text-xs text-slate-500">
                  Atau tempel teks CSV per baris: <code>NIS,NISN,Nama Siswa,Nama Kelas,Nama Orang Tua</code>
                </p>
                <textarea
                  rows={3}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="26010,01199910,Dina Mariana,7A,Ibu Sari"
                  className="w-full border rounded-xl px-3 py-2 text-xs font-mono"
                />
                <button
                  onClick={importCsvStudents}
                  className="bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  Impor Sekarang
                </button>
              </div>

              {isSuperAdmin && (
                <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-amber-950">
                      Naik Kelas Massal (7→8→9 & Lulusan ke Alumni)
                    </h3>
                    <p className="text-xs text-amber-800">
                      Centang siswa pada tabel di bawah jika ada yang tinggal kelas (dikecualikan).
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (!confirm("Yakin jalankan Naik Kelas Massal untuk seluruh siswa aktif?")) return;
                      postAdmin(
                        { action: "PROMOTE_CLASSES", excludedStudentIds: selectedStudentIds },
                        "Proses Naik Kelas Massal selesai!"
                      );
                    }}
                    className="flex items-center gap-1.5 bg-amber-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shrink-0"
                  >
                    <ArrowUpCircle className="h-4 w-4" /> Jalankan Naik Kelas
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Tabel Siswa */}
          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Cari Nama / NIS siswa..."
                className="border rounded-xl px-3.5 py-2 text-sm w-64"
              />
              <div className="flex items-center gap-2">
                <select
                  value={bulkClassId}
                  onChange={(e) => setBulkClassId(e.target.value)}
                  className="border rounded-xl px-3 py-2 text-xs"
                >
                  {data.classrooms.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      Masukkan ke Kelas {c.name}
                    </option>
                  ))}
                </select>
                <button
                  disabled={selectedStudentIds.length === 0}
                  onClick={() =>
                    postAdmin(
                      {
                        action: "BULK_ASSIGN_CLASS",
                        studentIds: selectedStudentIds,
                        classroomId: bulkClassId,
                      },
                      "Pembagian kelas massal berhasil!"
                    )
                  }
                  className="bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-xl disabled:opacity-40"
                >
                  Terapkan ke {selectedStudentIds.length} Siswa
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2.5 border">Pilih</th>
                    <th className="p-2.5 border">NIS</th>
                    <th className="p-2.5 border">Nama</th>
                    <th className="p-2.5 border">Kelas</th>
                    <th className="p-2.5 border">Status</th>
                    <th className="p-2.5 border">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s: any, idx: number) => (
                    <tr key={s.id} className={idx % 2 === 1 ? "bg-slate-50" : "bg-white"}>
                      <td className="p-2.5 border text-center">
                        <input
                          type="checkbox"
                          checked={selectedStudentIds.includes(s.id)}
                          onChange={(e) =>
                            setSelectedStudentIds((p) =>
                              e.target.checked ? [...p, s.id] : p.filter((x) => x !== s.id)
                            )
                          }
                        />
                      </td>
                      <td className="p-2.5 border text-xs">
                        <div>{s.nis}</div>
                        <div className="text-[11px] text-slate-500">
                          User: {s.user?.username || s.nis}
                        </div>
                      </td>
                      <td className="p-2.5 border font-semibold">{s.name}</td>
                      <td className="p-2.5 border">{s.classroom?.name || "-"}</td>
                      <td className="p-2.5 border">
                        <select
                          value={s.status}
                          onChange={(e) =>
                            postAdmin(
                              {
                                action: "UPDATE_STUDENT_STATUS",
                                studentId: s.id,
                                status: e.target.value,
                              },
                              `Status ${s.name} diubah.`
                            )
                          }
                          className="border rounded-lg px-2 py-1 text-xs"
                        >
                          <option value="AKTIF">AKTIF</option>
                          <option value="PINDAH">PINDAH (Mutasi)</option>
                          <option value="ALUMNI">ALUMNI</option>
                        </select>
                      </td>
                      <td className="p-2.5 border flex flex-wrap gap-1.5">
                        <button
                          onClick={() =>
                            postAdmin(
                              { action: "RESET_STUDENT_QR", studentId: s.id },
                              `QR Baru dibuat untuk ${s.name}!`
                            )
                          }
                          className="text-xs bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1 rounded-lg font-semibold"
                        >
                          Buat Ulang QR
                        </button>
                        <button
                          onClick={() =>
                            postAdmin(
                              {
                                action: "RESET_PASSWORD_PIN",
                                userId: s.userId,
                                studentId: s.id,
                              },
                              `Sandi & PIN ${s.name} direset!`
                            )
                          }
                          className="text-xs bg-slate-100 border px-2.5 py-1 rounded-lg font-semibold"
                        >
                          Reset Sandi/PIN
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* TAB 3: DATA PEGAWAI (GTK) & PLOTTING */}
      {tab === "guru" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await postAdmin(
                    { action: "CREATE_TEACHER", ...newTeacher, roles: [newTeacher.role] },
                    "Pegawai baru ditambahkan!"
                  );
                  setNewTeacher({
                    nip: "",
                    name: "",
                    username: "",
                    phone: "",
                    email: "",
                    position: "Guru Mapel",
                    address: "",
                    role: "GURU_MAPEL",
                  });
                }}
                className="bg-white rounded-3xl border p-6 shadow-sm space-y-3"
              >
                <h2 className="font-bold text-base">Tambah Pegawai (GTK)</h2>
                <input
                  required
                  placeholder="NIP / NIK"
                  value={newTeacher.nip}
                  onChange={(e) => setNewTeacher({ ...newTeacher, nip: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Nama Lengkap & Gelar"
                  value={newTeacher.name}
                  onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Username Login"
                  value={newTeacher.username}
                  onChange={(e) => setNewTeacher({ ...newTeacher, username: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <select
                  value={newTeacher.position}
                  onChange={(e) => setNewTeacher({ ...newTeacher, position: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                >
                  {[
                    "Guru Mapel",
                    "TU / Admin",
                    "Pustakawan",
                    "Laboran",
                    "Operator",
                    "Satpam",
                    "Kebersihan",
                    "Pelatih Ekskul",
                  ].map((pos) => (
                    <option key={pos} value={pos}>
                      Jabatan: {pos}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="No. HP / WhatsApp"
                  value={newTeacher.phone}
                  onChange={(e) => setNewTeacher({ ...newTeacher, phone: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={newTeacher.email}
                  onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <input
                  placeholder="Alamat"
                  value={newTeacher.address}
                  onChange={(e) => setNewTeacher({ ...newTeacher, address: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                />
                <select
                  value={newTeacher.role}
                  onChange={(e) => setNewTeacher({ ...newTeacher, role: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-sm"
                >
                  {TEACHER_ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      Peran: {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <button type="submit" className="w-full bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-bold">
                  Simpan Pegawai
                </button>
              </form>

              <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
                <h2 className="font-bold text-base">Import Pegawai Massal (Excel / CSV)</h2>
                <TemplateImportBar
                  type="pegawai"
                  label="Unduh Template Resmi atau Upload File Excel (.xlsx) / CSV Pegawai:"
                  onParsedRows={async (parsed) => {
                    const rows = parsed
                      .map(([nip, name, position, phone, email, address, role]) => ({
                        nip,
                        name,
                        position,
                        phone,
                        email,
                        address,
                        role,
                      }))
                      .filter((r) => r.nip && r.name);
                    if (rows.length === 0) return;
                    await postAdmin(
                      { action: "IMPORT_TEACHERS_BULK", rows },
                      `Berhasil impor ${rows.length} baris pegawai dari file!`
                    );
                  }}
                />
                <p className="text-xs text-slate-500">
                  Atau tempel teks CSV: <code>NIP, Nama, Jabatan, NoHP, Email, Alamat, Peran</code>
                </p>
                <textarea
                  rows={4}
                  value={teacherCsvText}
                  onChange={(e) => setTeacherCsvText(e.target.value)}
                  placeholder="19850101, Siti Aminah S.Pd, Guru Mapel, 08123456, siti@sekolah.sch.id, Semarang, GURU_MAPEL"
                  className="w-full border rounded-xl px-3 py-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const rows = teacherCsvText
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .map((line) => {
                        const [nip, name, position, phone, email, address, role] = line
                          .split(",")
                          .map((x) => x.trim());
                        return { nip, name, position, phone, email, address, role };
                      })
                      .filter((r) => r.nip && r.name);
                    if (rows.length === 0) return;
                    await postAdmin(
                      { action: "IMPORT_TEACHERS_BULK", rows },
                      `Berhasil import pegawai (${rows.length} baris diproses)!`
                    );
                    setTeacherCsvText("");
                  }}
                  className="w-full bg-slate-900 text-white py-2.5 rounded-xl text-sm font-bold"
                >
                  Import CSV Pegawai
                </button>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white rounded-3xl border p-6 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-bold text-base">
                  Daftar Pegawai & Beban Tugas ({data.teachers.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    placeholder="Cari nama / NIP / jabatan..."
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    className="border rounded-xl px-3 py-1.5 text-xs"
                  />
                  <select
                    value={teacherStatusFilter}
                    onChange={(e) => setTeacherStatusFilter(e.target.value)}
                    className="border rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Semua Status</option>
                    {["AKTIF", "MUTASI", "PENSIUN", "KELUAR"].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <select
                    value={teacherPositionFilter}
                    onChange={(e) => setTeacherPositionFilter(e.target.value)}
                    className="border rounded-xl px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Semua Jabatan</option>
                    {[
                      "Guru Mapel",
                      "TU / Admin",
                      "Pustakawan",
                      "Laboran",
                      "Operator",
                      "Satpam",
                      "Kebersihan",
                      "Pelatih Ekskul",
                    ].map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {data.teachers
                .filter((t: any) => {
                  const q = teacherSearch.toLowerCase();
                  const matchQ =
                    !q ||
                    t.name.toLowerCase().includes(q) ||
                    (t.nip || "").toLowerCase().includes(q) ||
                    (t.user?.username || "").toLowerCase().includes(q) ||
                    (t.position || "").toLowerCase().includes(q);
                  const st = t.status || (t.isActive ? "AKTIF" : "KELUAR");
                  const matchSt = teacherStatusFilter === "ALL" || st === teacherStatusFilter;
                  const matchPos =
                    teacherPositionFilter === "ALL" ||
                    (t.position || "Guru Mapel") === teacherPositionFilter;
                  return matchQ && matchSt && matchPos;
                })
                .map((t: any) => {
                  const statusLabel = t.status || (t.isActive ? "AKTIF" : "KELUAR");
                  const homerooms = (t.homeroomClassrooms || []).map((c: any) => c.name).join(", ");
                  const subjects = (t.teachingAssignments || [])
                    .map((ta: any) => `${ta.subject?.name} (${ta.classroom?.name})`)
                    .join(", ");
                  const ekskuls = (t.extracurriculars || []).map((ex: any) => ex.name).join(", ");
                  const menteeCount = t._count?.menteeStudents || 0;

                  return (
                    <div
                      key={t.id}
                      className="p-4 rounded-2xl bg-slate-50 border space-y-2 text-sm"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold text-slate-900">{t.name}</p>
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              {t.position || "Guru Mapel"}
                            </span>
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                statusLabel === "AKTIF"
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            NIP: {t.nip} • User: {t.user?.username || "-"}
                            {t.phone ? ` • HP: ${t.phone}` : ""}
                            {t.user?.email ? ` • ${t.user.email}` : ""}
                          </p>
                          {t.address ? (
                            <p className="text-xs text-slate-500">Alamat: {t.address}</p>
                          ) : null}
                          <p className="text-xs text-slate-600 mt-0.5">
                            Peran: {t.user?.roles?.map((r: any) => r.role).join(", ")}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            onClick={() => {
                              setEditTeacherModal(t);
                              setEditTeacherForm({
                                nip: t.nip || "",
                                name: t.name || "",
                                phone: t.phone || "",
                                email: t.user?.email || "",
                                position: t.position || "Guru Mapel",
                                address: t.address || "",
                              });
                            }}
                            className="text-xs bg-white border px-2.5 py-1.5 rounded-xl font-semibold"
                          >
                            Edit Profil
                          </button>
                          <button
                            onClick={() => {
                              setRoleEditModal(t);
                              const normalized = Array.from(
                                new Set(
                                  (t.user?.roles || [])
                                    .flatMap((r: any) =>
                                      String(r.role || "")
                                        .split(/[,;|/]+/)
                                        .map((x) => x.trim().toUpperCase().replace(/[^A-Z_]/g, ""))
                                    )
                                    .filter((x: string) => TEACHER_ROLE_OPTIONS.includes(x))
                                )
                              ) as string[];
                              setRoleDraft(normalized);
                            }}
                            className="text-xs bg-white border px-2.5 py-1.5 rounded-xl font-semibold flex items-center gap-1"
                          >
                            <RefreshCw className="h-3 w-3" /> Peran
                          </button>
                          <select
                            value={statusLabel}
                            onChange={(e) =>
                              postAdmin(
                                {
                                  action: "UPDATE_TEACHER_STATUS",
                                  teacherId: t.id,
                                  userId: t.userId,
                                  status: e.target.value,
                                },
                                `Status ${t.name} diubah ke ${e.target.value}.`
                              )
                            }
                            className="text-xs bg-white border px-2 py-1.5 rounded-xl font-semibold"
                          >
                            {["AKTIF", "MUTASI", "PENSIUN", "KELUAR"].map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() =>
                              postAdmin(
                                { action: "RESET_PASSWORD_PIN", userId: t.userId },
                                `Password ${t.name} direset ke 123456.`
                              )
                            }
                            className="text-xs bg-amber-50 border border-amber-200 text-amber-800 px-2.5 py-1.5 rounded-xl font-semibold"
                          >
                            Reset Pass
                          </button>
                          {isSuperAdmin && (
                            <button
                              onClick={() => {
                                if (!confirm(`Hapus permanen data pegawai "${t.name}"?`)) return;
                                postAdmin(
                                  { action: "DELETE_TEACHER", userId: t.userId },
                                  `Pegawai ${t.name} dihapus.`
                                );
                              }}
                              className="text-xs bg-rose-50 border border-rose-200 text-rose-700 px-2.5 py-1.5 rounded-xl font-semibold"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-lg bg-white border text-slate-700">
                          Wali Kelas: <b>{homerooms || "-"}</b>
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-white border text-slate-700">
                          Guru Wali: <b>{menteeCount} siswa</b>
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-white border text-slate-700">
                          Pembina Ekskul: <b>{ekskuls || "-"}</b>
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-white border text-slate-700">
                          Mapel Diampu: <b>{subjects || "-"}</b>
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Plotting Wali Kelas</h2>
                <button
                  type="button"
                  onClick={() => {
                    const name = prompt("Nama kelas baru (contoh: 7B, 8B, 9B):");
                    if (!name) return;
                    const gradeLevel = name.trim().charAt(0);
                    postAdmin(
                      { action: "CREATE_CLASSROOM", name: name.trim(), gradeLevel },
                      `Kelas ${name.trim()} berhasil ditambahkan!`
                    );
                  }}
                  className="text-xs bg-slate-900 text-white px-3 py-1.5 rounded-xl font-bold"
                >
                  + Tambah Kelas
                </button>
              </div>
              {data.classrooms.map((c: any) => (
                <div key={c.id} className="flex justify-between items-center p-3 rounded-2xl bg-slate-50 border">
                  <span className="font-bold text-sm">Kelas {c.name}</span>
                  <select
                    value={c.homeroomTeacherId || ""}
                    onChange={(e) =>
                      postAdmin(
                        { action: "PLOT_WALI_KELAS", classroomId: c.id, teacherId: e.target.value },
                        `Wali kelas ${c.name} diperbarui.`
                      )
                    }
                    className="border rounded-xl px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="">-- Pilih --</option>
                    {data.teachers.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3 max-h-96 overflow-y-auto">
              <h2 className="font-bold text-base">Plotting Guru Wali (Lintas Kelas)</h2>
              {data.students
              .filter((s: any) => {
                const q = qrFilter.trim().toLowerCase();
                if (!q) return true;
                return (
                  s.name.toLowerCase().includes(q) ||
                  s.nis.toLowerCase().includes(q) ||
                  (s.classroom?.name || "").toLowerCase().includes(q)
                );
              })
              .map((s: any) => (
                <div key={s.id} className="flex justify-between items-center p-3 rounded-2xl bg-slate-50 border">
                  <span className="text-sm font-semibold">{s.name} ({s.classroom?.name || "-"})</span>
                  <select
                    value={s.guruWaliId || ""}
                    onChange={(e) =>
                      postAdmin(
                        { action: "PLOT_GURU_WALI", studentId: s.id, teacherId: e.target.value },
                        `Guru wali ${s.name} diperbarui.`
                      )
                    }
                    className="border rounded-xl px-2.5 py-1.5 text-xs bg-white"
                  >
                    <option value="">-- Pilih --</option>
                    {data.teachers.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* TAB 4: MAPEL & EKSKUL */}
      {tab === "mapel" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-base">Mata Pelajaran & KKM</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await postAdmin({ action: "CREATE_SUBJECT", ...newSubject }, "Mapel ditambahkan!");
                setNewSubject({ code: "", name: "", kkm: 75 });
              }}
              className="flex gap-2"
            >
              <input
                required
                placeholder="Kode"
                value={newSubject.code}
                onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
                className="w-20 border rounded-xl px-2.5 py-2 text-xs"
              />
              <input
                required
                placeholder="Nama Mapel"
                value={newSubject.name}
                onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
                className="flex-1 border rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="number"
                value={newSubject.kkm}
                onChange={(e) => setNewSubject({ ...newSubject, kkm: Number(e.target.value) })}
                className="w-16 border rounded-xl px-2 py-2 text-xs"
              />
              <button type="submit" className="bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold">
                Tambah
              </button>
            </form>
            <div className="space-y-2">
              {data.subjects.map((sub: any) => (
                <div key={sub.id} className="p-3 rounded-2xl bg-slate-50 border flex justify-between text-sm">
                  <span>
                    <b>{sub.name}</b> ({sub.code}) — KKM {sub.kkm}
                  </span>
                  <button
                    onClick={() =>
                      postAdmin({ action: "DELETE_SUBJECT", subjectId: sub.id }, "Mapel dihapus.")
                    }
                    className="text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
            <h2 className="font-bold text-base">Kelola Ekstrakurikuler</h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await postAdmin({ action: "CREATE_EKSKUL", ...newEkskul }, "Ekskul baru dibuat!");
                setNewEkskul({ ...newEkskul, name: "" });
              }}
              className="grid grid-cols-2 gap-2 text-xs"
            >
              <input
                required
                placeholder="Nama Ekskul"
                value={newEkskul.name}
                onChange={(e) => setNewEkskul({ ...newEkskul, name: e.target.value })}
                className="border rounded-xl px-3 py-2"
              />
              <select
                value={newEkskul.scheduleDay}
                onChange={(e) => setNewEkskul({ ...newEkskul, scheduleDay: e.target.value })}
                className="border rounded-xl px-3 py-2 bg-white"
              >
                {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <div className="col-span-2 flex items-center gap-2">
                <label className="text-xs text-slate-600 font-semibold shrink-0">Jam Latihan:</label>
                <input
                  type="time"
                  value={(newEkskul.scheduleTime.split("-")[0] || "15:00").trim()}
                  onChange={(e) => {
                    const end = (newEkskul.scheduleTime.split("-")[1] || "17:00").trim();
                    setNewEkskul({ ...newEkskul, scheduleTime: `${e.target.value} - ${end}` });
                  }}
                  className="border rounded-xl px-2.5 py-1.5 text-xs bg-white flex-1"
                />
                <span className="text-xs text-slate-400">s/d</span>
                <input
                  type="time"
                  value={(newEkskul.scheduleTime.split("-")[1] || "17:00").trim()}
                  onChange={(e) => {
                    const start = (newEkskul.scheduleTime.split("-")[0] || "15:00").trim();
                    setNewEkskul({ ...newEkskul, scheduleTime: `${start} - ${e.target.value}` });
                  }}
                  className="border rounded-xl px-2.5 py-1.5 text-xs bg-white flex-1"
                />
              </div>
              <input
                type="number"
                placeholder="Kuota"
                value={newEkskul.maxQuota}
                onChange={(e) => setNewEkskul({ ...newEkskul, maxQuota: Number(e.target.value) })}
                className="border rounded-xl px-3 py-2"
              />
              <select
                value={newEkskul.registrationType}
                onChange={(e) => setNewEkskul({ ...newEkskul, registrationType: e.target.value })}
                className="border rounded-xl px-3 py-2"
              >
                <option value="LANGSUNG">Langsung Aktif</option>
                <option value="SELEKSI">Perlu Seleksi Pelatih</option>
              </select>
              <select
                value={newEkskul.coachId}
                onChange={(e) => setNewEkskul({ ...newEkskul, coachId: e.target.value })}
                className="col-span-2 border rounded-xl px-3 py-2 bg-white"
              >
                <option value="">-- Pilih Pelatih (Opsional) --</option>
                {(data.teachers || []).map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.name} {String(t.nip || "").startsWith("EXT-") ? "[Pelatih Luar]" : `(${t.nip})`}
                  </option>
                ))}
              </select>
              <button type="submit" className="col-span-2 bg-slate-900 text-white py-2 rounded-xl font-bold">
                Tambah Ekskul
              </button>
            </form>

            {/* Tambah Pelatih Luar (Non-Pegawai) & Sinkron Ekskul Wajib */}
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-sky-900">
                  Tambah Pelatih Luar (Non-Pegawai / Tanpa NIP)
                </p>
                <button
                  type="button"
                  onClick={() =>
                    postAdmin(
                      { action: "SYNC_MANDATORY_EKSKUL" },
                      "Siswa tingkat wajib berhasil disinkronkan ke ekskul wajib!"
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold text-[11px]"
                >
                  Sinkron Ekskul Wajib
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await postAdmin(
                    { action: "CREATE_EXTERNAL_COACH", ...extCoach },
                    `Pelatih luar ${extCoach.name} berhasil ditambahkan! Sandi awal: 123456`
                  );
                  setExtCoach({ name: "", username: "", extracurricularId: "" });
                }}
                className="grid sm:grid-cols-4 gap-2"
              >
                <input
                  required
                  placeholder="Nama Pelatih"
                  value={extCoach.name}
                  onChange={(e) => setExtCoach({ ...extCoach, name: e.target.value })}
                  className="border rounded-xl px-2.5 py-1.5 bg-white"
                />
                <input
                  required
                  placeholder="Username Login"
                  value={extCoach.username}
                  onChange={(e) => setExtCoach({ ...extCoach, username: e.target.value })}
                  className="border rounded-xl px-2.5 py-1.5 bg-white"
                />
                <select
                  value={extCoach.extracurricularId}
                  onChange={(e) =>
                    setExtCoach({ ...extCoach, extracurricularId: e.target.value })
                  }
                  className="border rounded-xl px-2.5 py-1.5 bg-white"
                >
                  <option value="">-- Langsung Tugaskan Ekskul --</option>
                  {data.ekskuls.map((ex: any) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="bg-sky-700 text-white font-bold rounded-xl px-3 py-1.5"
                >
                  Buat Akun Pelatih
                </button>
              </form>
            </div>

            <div className="space-y-2">
              {data.ekskuls.map((ex: any) => (
                <div key={ex.id} className="p-3 rounded-2xl bg-slate-50 border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-sm">
                      {ex.name}{" "}
                      {!ex.isActive && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                          Nonaktif
                        </span>
                      )}
                    </p>
                    <p className="text-slate-500">
                      {ex.members.length}/{ex.maxQuota} peserta • {ex.registrationType} • Pelatih:{" "}
                      <b>{ex.coach?.name || "Belum ditunjuk"}</b>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={ex.coachId || ""}
                      onChange={(e) =>
                        postAdmin(
                          { action: "UPDATE_EKSKUL", id: ex.id, coachId: e.target.value },
                          `Pelatih ${ex.name} diperbarui.`
                        )
                      }
                      className="border rounded-lg px-2 py-1 bg-white text-xs"
                    >
                      <option value="">-- Pilih Pelatih --</option>
                      {(data.teachers || []).map((t: any) => (
                        <option key={t.id} value={t.id}>
                          {t.name} {String(t.nip || "").startsWith("EXT-") ? "[Luar]" : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() =>
                        postAdmin(
                          { action: "UPDATE_EKSKUL", id: ex.id, maxQuota: ex.maxQuota + 5 },
                          `Kuota ${ex.name} ditambah +5.`
                        )
                      }
                      className="bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-lg font-bold"
                    >
                      +5 Kuota
                    </button>
                    <button
                      onClick={() =>
                        postAdmin(
                          { action: "UPDATE_EKSKUL", id: ex.id, isActive: !ex.isActive },
                          `Status ${ex.name} diubah.`
                        )
                      }
                      className="bg-slate-200 text-slate-800 px-2.5 py-1 rounded-lg font-bold"
                    >
                      {ex.isActive ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>
      )}

      {/* TAB 5: PENGUMUMAN & SKL */}
      {tab === "pengumuman" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await postAdmin(
                { action: "CREATE_ANNOUNCEMENT", ...newAnn },
                "Pengumuman diterbitkan!"
              );
              setNewAnn({ title: "", content: "", category: "UMUM", targetAudience: "SEMUA" });
            }}
            className="bg-white rounded-3xl border p-6 shadow-sm space-y-3"
          >
            <h2 className="font-bold text-base">Buat Pengumuman Bertarget</h2>
            <input
              required
              placeholder="Judul Pengumuman"
              value={newAnn.title}
              onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <select
              value={newAnn.targetAudience}
              onChange={(e) => setNewAnn({ ...newAnn, targetAudience: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              <option value="SEMUA">Semua Pengguna</option>
              <option value="GURU">Khusus Guru</option>
              <option value="KELAS_7">Khusus Kelas 7</option>
              <option value="KELAS_8">Khusus Kelas 8</option>
              <option value="KELAS_9">Khusus Kelas 9</option>
            </select>
            <textarea
              required
              rows={3}
              placeholder="Isi pengumuman..."
              value={newAnn.content}
              onChange={(e) => setNewAnn({ ...newAnn, content: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <button type="submit" className="bg-emerald-600 text-white font-bold px-5 py-2 rounded-xl text-sm">
              Terbitkan
            </button>
          </form>

          <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-3">
            <h2 className="font-bold text-base">Rilis Status SKL Kelas 9 (LULUS / TIDAK LULUS)</h2>
            {data.students
              .filter((s: any) => s.classroom?.gradeLevel === "9")
              .map((s: any) => (
                <div key={s.id} className="p-3 rounded-2xl bg-slate-50 border flex justify-between items-center text-xs">
                  <span className="font-bold">{s.name} ({s.nis})</span>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() =>
                        postAdmin(
                          { action: "RELEASE_SKL", studentId: s.id, status: "LULUS" },
                          `SKL ${s.name}: LULUS`
                        )
                      }
                      className="bg-emerald-600 text-white px-2.5 py-1 rounded-lg font-bold"
                    >
                      Set LULUS
                    </button>
                    <button
                      onClick={() =>
                        postAdmin(
                          { action: "RELEASE_SKL", studentId: s.id, status: "TIDAK_LULUS" },
                          `SKL ${s.name}: TIDAK LULUS`
                        )
                      }
                      className="bg-rose-600 text-white px-2.5 py-1 rounded-lg font-bold"
                    >
                      Tidak Lulus
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 6: CETAK QR 2 OPSI A4 */}
      {tab === "qr" && (
        <div className="bg-white rounded-3xl border p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <div className="flex gap-2">
              <button
                onClick={() => setQrLayout("idcard")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                  qrLayout === "idcard" ? "bg-emerald-600 text-white" : "bg-slate-100"
                }`}
              >
                Opsi 1: ID Card (8 Kartu / A4)
              </button>
              <button
                onClick={() => setQrLayout("sticker")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                  qrLayout === "sticker" ? "bg-emerald-600 text-white" : "bg-slate-100"
                }`}
              >
                Opsi 2: Stiker QR Kecil (16 / A4)
              </button>
              <input
                value={qrFilter}
                onChange={(e) => setQrFilter(e.target.value)}
                placeholder="Filter 1 siswa (Nama/NIS) atau Kelas..."
                className="border rounded-xl px-3 py-1.5 text-xs w-56"
              />
            </div>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold"
            >
              <Printer className="h-4 w-4" /> Cetak Kertas A4
            </button>
          </div>

          <div
            className={
              qrLayout === "idcard"
                ? "grid grid-cols-2 gap-4"
                : "grid grid-cols-4 gap-3"
            }
          >
            {data.students
              .filter((s: any) => {
                const q = qrFilter.trim().toLowerCase();
                if (!q) return true;
                return (
                  s.name.toLowerCase().includes(q) ||
                  s.nis.toLowerCase().includes(q) ||
                  (s.classroom?.name || "").toLowerCase().includes(q)
                );
              })
              .map((s: any) => (
              <div
                key={s.id}
                className={`border-2 border-dashed border-slate-300 rounded-2xl p-3 flex items-center gap-3 bg-white ${
                  qrLayout === "sticker" ? "flex-col text-center" : ""
                }`}
              >
                <QrCodeImage value={s.qrToken} size={qrLayout === "idcard" ? 88 : 76} alt={s.name} />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold text-emerald-700 uppercase">
                    {data.settings?.schoolName}
                  </p>
                  <p className="font-bold text-xs truncate">{s.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {s.nis} • {s.classroom?.name || "-"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL EDIT PROFIL PEGAWAI */}
      {editTeacherModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3">
            <h3 className="font-bold text-base">Edit Profil Pegawai — {editTeacherModal.name}</h3>
            <input
              placeholder="NIP / NIK"
              value={editTeacherForm.nip}
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, nip: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              placeholder="Nama Lengkap & Gelar"
              value={editTeacherForm.name}
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, name: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <select
              value={editTeacherForm.position}
              onChange={(e) =>
                setEditTeacherForm({ ...editTeacherForm, position: e.target.value })
              }
              className="w-full border rounded-xl px-3 py-2 text-sm"
            >
              {[
                "Guru Mapel",
                "TU / Admin",
                "Pustakawan",
                "Laboran",
                "Operator",
                "Satpam",
                "Kebersihan",
                "Pelatih Ekskul",
              ].map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
            <input
              placeholder="No. HP / WhatsApp"
              value={editTeacherForm.phone}
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, phone: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Email"
              value={editTeacherForm.email}
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, email: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <input
              placeholder="Alamat"
              value={editTeacherForm.address}
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, address: e.target.value })}
              className="w-full border rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setEditTeacherModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  await postAdmin(
                    {
                      action: "EDIT_TEACHER",
                      teacherId: editTeacherModal.id,
                      ...editTeacherForm,
                    },
                    "Profil pegawai berhasil diperbarui!"
                  );
                  setEditTeacherModal(null);
                }}
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>

        </div>
      )}

      {/* MODAL UBAH PERAN GURU */}
      {roleEditModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4">
            <h3 className="font-bold text-base">Ubah Peran — {roleEditModal.name}</h3>
            <div className="space-y-2">
              {TEACHER_ROLE_OPTIONS.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roleDraft.includes(r)}
                    onChange={(e) =>
                      setRoleDraft((p) =>
                        e.target.checked ? [...p, r] : p.filter((x) => x !== r)
                      )
                    }
                  />
                  <span>{ROLE_LABELS[r]}</span>
                </label>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setRoleEditModal(null)}
                className="flex-1 bg-slate-100 py-2 rounded-xl text-sm font-semibold"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  await postAdmin(
                    {
                      action: "UPDATE_TEACHER_ROLES",
                      userId: roleEditModal.userId,
                      roles: roleDraft,
                    },
                    "Peran guru diperbarui!"
                  );
                  setRoleEditModal(null);
                }}
                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-sm font-semibold"
              >
                Simpan Peran
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
