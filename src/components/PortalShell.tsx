"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  GraduationCap,
  LogOut,
  RefreshCw,
  BookOpen,
  ClipboardCheck,
  ShieldAlert,
  HeartHandshake,
  Trophy,
  BarChart3,
  Settings,
  UserCheck,
  Bell,
  HelpCircle,
  KeyRound,
  Compass,
  X,
  Home,
  UserCircle2,
  CalendarDays,
  ArrowUp,
} from "lucide-react";
import { ROLE_HOME_PATH, ROLE_LABELS } from "@/lib/constants";
import { PortalNavProvider, usePortalNav } from "@/components/PortalNavContext";

interface PortalShellProps {
  user: {
    fullName: string;
    username: string;
    roles: string[];
    activeRole: string;
    mustChangePassword?: boolean;
  };
  settings?: {
    schoolName?: string;
    academicYear?: string;
    semester?: string;
    pemkotLogoDataUrl?: string | null;
    schoolLogoDataUrl?: string | null;
  } | null;
  children: React.ReactNode;
}

const ROLE_MENU: Record<
  string,
  { label: string; href: string; icon: React.ComponentType<{ className?: string }> }[]
> = {
  SISWA: [{ label: "Portal Siswa & Ortu", href: "/siswa", icon: GraduationCap }],
  GURU_MAPEL: [{ label: "KBM, Jurnal 4F & Nilai", href: "/guru", icon: BookOpen }],
  WALI_KELAS: [{ label: "Portal Wali Kelas", href: "/walikelas", icon: UserCheck }],
  GURU_WALI: [{ label: "Bimbingan 7 Kebiasaan", href: "/guru-wali", icon: ClipboardCheck }],
  GURU_BK: [{ label: "Layanan BK", href: "/bk", icon: HeartHandshake }],
  PELATIH_EKSKUL: [{ label: "Absensi Ekskul", href: "/pelatih", icon: Trophy }],
  KOORDINATOR_EKSKUL: [{ label: "Koordinator Ekskul", href: "/koordinator", icon: Compass }],
  PETUGAS_TATIB: [{ label: "Scan QR & Tatib", href: "/tatib", icon: ShieldAlert }],
  KEPALA_SEKOLAH: [{ label: "Dashboard Kepsek", href: "/kepsek", icon: BarChart3 }],
  ADMIN: [{ label: "Panel Administrator", href: "/admin", icon: Settings }],
};

const ROLE_GUIDE: Record<string, string[]> = {
  SISWA: [
    "Isi Jurnal 7 Kebiasaan Anak Hebat setiap hari (maksimal susulan 3 hari ke belakang).",
    "Minta Orang Tua memasukkan PIN Orang Tua untuk verifikasi massal jurnal.",
    "Cek nilai yang sudah diterbitkan guru, unduh e-Rapor Digital, dan ikuti minimal 1 ekstrakurikuler.",
    "Tunjukkan Kartu QR (gunakan tombol Perbesar QR) saat pemeriksaan Petugas Tatib di gerbang.",
  ],
  GURU_MAPEL: [
    "Gunakan tombol 'Klaim Kelas' jika ada kelas/mapel baru yang Anda ampu semester ini.",
    "Isi Presensi KBM sesuai Jam Pelajaran (default semua HADIR, cukup ubah yang sakit/izin/alpa).",
    "Gunakan Asisten Cerdas Jurnal 4F untuk membuat 1 ringkasan refleksi harian.",
    "Ketik nilai di tabel lalu klik 'Simpan Semua Nilai', dan klik 'Terbitkan Nilai' agar tampil ke siswa.",
  ],
  WALI_KELAS: [
    "Catat Izin/Sakit siswa dari WhatsApp Orang Tua dan Izin Pulang Cepat jika ada.",
    "Validasi presensi rapor siswa perwalian Anda (bisa 1 klik untuk seluruh kelas).",
    "Anda dapat mengunduh rekap kelas, mencetak e-Rapor PDF, atau mereset sandi/PIN siswa.",
  ],
  GURU_WALI: [
    "Siswa yang jarang mengisi 7 Kebiasaan otomatis tampil paling atas sebagai prioritas.",
    "Berikan catatan bimbingan mingguan untuk memotivasi siswa bimbingan Anda.",
  ],
  GURU_BK: [
    "Setujui & jadwalkan pengajuan konsultasi mandiri dari siswa.",
    "Catatan isi konseling bersifat rahasia dan hanya dapat dibaca oleh Guru BK.",
    "Cetak Surat Panggilan Orang Tua (PDF) jika poin ketertiban siswa menyentuh batas kritis.",
  ],
  PELATIH_EKSKUL: [
    "Gunakan filter Kelas saat mengabsen ekskul besar seperti Pramuka, atau aktifkan Scan QR Beruntun.",
    "Jika siswa Sakit/Izin di KBM hari itu, absensi ekskul otomatis terisi Sakit/Izin.",
    "Gunakan tombol 'Terapkan Saran Predikat ke Semua' di akhir semester.",
  ],
  KOORDINATOR_EKSKUL: [
    "Pantau Radar Kesiswaan: ekskul belum absen, siswa belum pilih ekskul, dan siswa Alpa 3x.",
    "Setujui Dispensasi Lomba multi-hari, cetak Surat Dispensasi PDF, dan ACC Prestasi Pelatih.",
  ],
  PETUGAS_TATIB: [
    "Klik 'Buka Kamera Scan QR' lalu arahkan ke kartu siswa — bunyi Beep menandakan terbaca.",
    "Pilih pelanggaran atau poin kebaikan dari katalog baku, atau proses laporan dari Guru.",
  ],
  KEPALA_SEKOLAH: [
    "Pantau ringkasan eksekutif, kepatuhan jurnal guru, ketertiban siswa, dan kelulusan.",
    "Cetak Laporan Eksekutif Bulanan (PDF) untuk arsip supervisi.",
  ],
  ADMIN: [
    "Kelola data induk Siswa, Guru, Kelas, Mapel, dan Katalog Pelanggaran.",
    "Atur periode buka/tutup Pengumuman Kelulusan (SKL), e-Rapor/Nilai Akhir, dan Pendaftaran Ekskul.",
    "Cetak Kartu QR Siswa masal dan lakukan Backup Data berkala.",
  ],
};

export function PortalShell(props: PortalShellProps) {
  return (
    <PortalNavProvider>
      <PortalShellInner {...props} />
    </PortalNavProvider>
  );
}

function PortalShellInner({ user, settings, children }: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { items: pageNavItems, activeId: pageNavActive, onChange: onPageNavChange } = usePortalNav();
  const [switching, setSwitching] = useState(false);
  const [switchingRole, setSwitchingRole] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [pwdForm, setPwdForm] = useState({ oldPassword: "", newPassword: "" });
  const [pinForm, setPinForm] = useState({ currentPin: "", newPin: "", parentName: "", parentPhone: "" });
  const [pwdMsg, setPwdMsg] = useState("");
  const [greeting, setGreeting] = useState({ greet: "Selamat Datang", dateLabel: "" });
  const [showScrollTop, setShowScrollTop] = useState(false);

  const menuItems = ROLE_MENU[user.activeRole] || ROLE_MENU.SISWA;
  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const hasPageBottomNav = [
    "/siswa",
    "/guru",
    "/koordinator",
    "/bk",
    "/walikelas",
    "/guru-wali",
    "/tatib",
  ].includes(pathname);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 260);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const now = new Date();
    const hourWib = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        hour: "numeric",
        hour12: false,
      }).format(now)
    );
    const greet =
      hourWib < 11
        ? "Selamat Pagi"
        : hourWib < 15
        ? "Selamat Siang"
        : hourWib < 18
        ? "Selamat Sore"
        : "Selamat Malam";
    const dateLabel = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now);
    setGreeting({ greet, dateLabel });
  }, []);

  // Auto-logout jika tidak aktif 30 menit
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/";
      }, 4 * 60 * 60 * 1000);
    };
    const events = ["mousedown", "keydown", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, []);

  const [fontScale, setFontScale] = useState<"normal" | "large" | "xlarge">("normal");
  const prevUnreadRef = useRef(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("spegama_font_scale") as "normal" | "large" | "xlarge" | null;
      if (saved === "large" || saved === "xlarge" || saved === "normal") {
        setFontScale(saved);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const px = fontScale === "xlarge" ? "19px" : fontScale === "large" ? "17.5px" : "16px";
    document.documentElement.style.fontSize = px;
    try {
      localStorage.setItem("spegama_font_scale", fontScale);
    } catch {
      // ignore
    }
  }, [fontScale]);

  async function loadNotifs() {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const d = await res.json();
        const list = d.notifications || [];
        const unread = list.filter((n: any) => !n.isRead).length;
        if (unread > prevUnreadRef.current && typeof window !== "undefined") {
          try {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = "sine";
              osc.frequency.setValueAtTime(660, ctx.currentTime);
              gain.gain.setValueAtTime(0.08, ctx.currentTime);
              gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.25);
            }
          } catch {
            // ignore audio autoplay restriction
          }
        }
        prevUnreadRef.current = unread;
        setNotifications(list);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    setSwitching(false);
    setSwitchingRole(null);
    loadNotifs();
  }, [pathname]);

  async function handleSwitchRole(newRole: string) {
    if (newRole === user.activeRole || switching) return;
    setSwitching(true);
    setSwitchingRole(newRole);
    try {
      const res = await fetch("/api/auth/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        const target = ROLE_HOME_PATH[newRole] || "/";
        setAccountSheetOpen(false);
        router.push(target);
        router.refresh();
      } else {
        setSwitching(false);
        setSwitchingRole(null);
      }
    } catch {
      setSwitching(false);
      setSwitchingRole(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg("");
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CHANGE_PASSWORD", ...pwdForm }),
    });
    const d = await res.json();
    if (!res.ok) {
      setPwdMsg(d.error || "Gagal mengganti kata sandi.");
      return;
    }
    setPwdMsg("Kata sandi berhasil diperbarui!");
    setPwdForm({ oldPassword: "", newPassword: "" });
    setTimeout(() => setPwdModalOpen(false), 1000);
  }

  const SchoolLogos = (
    <div className="flex items-center gap-2 shrink-0">
      {settings?.pemkotLogoDataUrl ? (
        <img
          src={settings.pemkotLogoDataUrl}
          alt="Logo Pemkot"
          className="h-9 w-9 object-contain rounded-lg bg-slate-50 border border-slate-200 p-0.5"
        />
      ) : (
        <div className="h-9 w-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[9px] font-bold text-slate-600">
          PEMKOT
        </div>
      )}
      {settings?.schoolLogoDataUrl ? (
        <img
          src={settings.schoolLogoDataUrl}
          alt="Logo Sekolah"
          className="h-9 w-9 object-contain rounded-lg bg-slate-50 border border-slate-200 p-0.5"
        />
      ) : (
        <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
          SMP
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row pb-24 md:pb-0">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex w-72 bg-white border-r border-slate-200 shrink-0 flex-col justify-between print:hidden">
        <div className="p-6">
          {/* Logo Pemkot (Kiri) + Logo Sekolah (Kanan) */}
          <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-slate-100">
            {SchoolLogos}
            <div className="min-w-0">
              <h1 className="font-bold text-sm text-slate-900 truncate">
                {settings?.schoolName || "SMP Negeri 1 Terpadu"}
              </h1>
              <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                TA {settings?.academicYear || "2026/2027"} • {settings?.semester || "GANJIL"}
              </span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            {pageNavItems.length > 0 && (
              <div className="pt-2 pb-2 my-2 border-y border-slate-100 space-y-1">
                <p className="px-3.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Menu Halaman
                </p>
                {pageNavItems.map((navItem) => {
                  const NavIcon = navItem.icon;
                  const isNavActive = pageNavActive === navItem.id;
                  return (
                    <button
                      key={navItem.id}
                      type="button"
                      onClick={() => {
                        onPageNavChange?.(navItem.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
                        isNavActive
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <NavIcon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{navItem.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              onClick={() => setGuideOpen(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition"
            >
              <HelpCircle className="h-4 w-4" />
              Panduan Penggunaan
            </button>

            <button
              onClick={() => setPwdModalOpen(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition"
            >
              <KeyRound className="h-4 w-4" />
              Ganti Kata Sandi
            </button>
          </nav>
        </div>

        <div className="p-6 border-t border-slate-100">
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 hover:bg-rose-600 text-slate-700 hover:text-white transition"
          >
            <LogOut className="h-4 w-4" />
            Keluar Aplikasi
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar (Tampil Lengkap Logo Pemkot, Logo Sekolah, Nama Sekolah & TA di HP & Desktop) */}
        <header className="bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-7 py-3 flex items-center justify-between sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2.5 md:hidden min-w-0">
            {SchoolLogos}
            <div className="min-w-0">
              <p className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                {settings?.schoolName || "SMP Negeri 1 Terpadu"}
              </p>
              <p className="text-[10px] text-emerald-700 font-semibold truncate">
                TA {settings?.academicYear || "2026/2027"} ({settings?.semester || "GANJIL"})
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">
              {greeting.greet}, {user.fullName}
            </p>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
              {ROLE_LABELS[user.activeRole] || user.activeRole}
            </span>
            {greeting.dateLabel && (
              <span className="text-xs text-slate-500 flex items-center gap-1 shrink-0">
                <CalendarDays className="h-3.5 w-3.5" />
                {greeting.dateLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 relative">
            <button
              type="button"
              onClick={() =>
                setFontScale((prev) =>
                  prev === "normal" ? "large" : prev === "large" ? "xlarge" : "normal"
                )
              }
              title="Ubah Ukuran Huruf (Normal / Besar / Ekstra Besar)"
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700"
            >
              {fontScale === "xlarge" ? "A++" : fontScale === "large" ? "A+" : "A"}
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="md:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              title="Panduan"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setAccountSheetOpen(true)}
              className="md:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              title="Akun & Peran"
            >
              <UserCircle2 className="h-4 w-4" />
            </button>

            {user.roles.length > 1 && (
              <select
                aria-label="Pilih Peran"
                disabled={switching}
                value={switchingRole || user.activeRole}
                onChange={(e) => handleSwitchRole(e.target.value)}
                className="hidden sm:block border border-slate-200 bg-slate-50 hover:bg-slate-100 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {user.roles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r] || r}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={async () => {
                setNotifOpen(!notifOpen);
                if (!notifOpen && unreadCount > 0) {
                  await fetch("/api/notifications", { method: "POST" });
                  loadNotifs();
                }
              }}
              className="relative p-2 md:p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              title="Notifikasi"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 z-50">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-sm">Notifikasi</h4>
                  <button onClick={() => setNotifOpen(false)}>
                    <X className="h-4 w-4 text-slate-400" />
                  </button>
                </div>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">
                      Belum ada notifikasi baru.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                        <p className="font-bold text-slate-900">{n.title}</p>
                        <p className="text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Pengingat Ganti Password Bawaan */}
        {user.mustChangePassword && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 md:px-7 py-2.5 flex items-center justify-between text-xs text-amber-900 print:hidden">
            <span>
              <b>Keamanan Akun:</b> Anda masih menggunakan kata sandi bawaan. Segera ganti kata sandi Anda.
            </span>
            <button
              onClick={() => setPwdModalOpen(true)}
              className="font-bold underline text-amber-800 ml-3 shrink-0"
            >
              Ganti Sekarang
            </button>
          </div>
        )}

        {switchingRole && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 md:px-7 py-2 text-xs font-bold text-emerald-800 flex items-center gap-2 print:hidden">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
            Membuka Portal {ROLE_LABELS[switchingRole] || switchingRole}...
          </div>
        )}

        <main className="flex-1 p-3.5 sm:p-5 md:p-6 max-w-7xl w-full mx-auto space-y-4">
          {children}
        </main>
      </div>

      {/* Tombol Gulir ke Paling Atas */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Gulir ke paling atas"
          aria-label="Gulir ke paling atas"
          className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 h-11 w-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-900/20 flex items-center justify-center transition print:hidden"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}

      {/* Bottom Navigation Bar HP Default (untuk portal tanpa tab internal) */}
      {!hasPageBottomNav && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-slate-200 px-2 py-2 grid grid-cols-4 gap-1 z-40 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] print:hidden">
        <Link
          href={menuItems[0]?.href || "/"}
          className={`flex flex-col items-center justify-center gap-1 py-1 rounded-2xl text-[11px] font-bold transition ${
            pathname === menuItems[0]?.href
              ? "text-emerald-700 bg-emerald-50"
              : "text-slate-500"
          }`}
        >
          <Home className="h-5 w-5" />
          <span>Beranda</span>
        </Link>

        <button
          type="button"
          onClick={async () => {
            setNotifOpen((v) => !v);
            if (!notifOpen && unreadCount > 0) {
              await fetch("/api/notifications", { method: "POST" });
              loadNotifs();
            }
          }}
          className="relative flex flex-col items-center justify-center gap-1 py-1 rounded-2xl text-[11px] font-bold text-slate-600"
        >
          <div className="relative">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </div>
          <span>Notifikasi</span>
        </button>

        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-1 rounded-2xl text-[11px] font-bold text-slate-600"
        >
          <HelpCircle className="h-5 w-5" />
          <span>Panduan</span>
        </button>

        <button
          type="button"
          onClick={() => setAccountSheetOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-1 rounded-2xl text-[11px] font-bold text-slate-600"
        >
          <UserCircle2 className="h-5 w-5" />
          <span>Akun</span>
        </button>
        </nav>
      )}

      {/* Modal Akun Cepat di HP (Ganti Peran, Ganti Sandi, Keluar) */}
      {accountSheetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
          <div className="bg-white rounded-t-3xl md:rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">{user.fullName}</h3>
                <p className="text-xs text-emerald-700 font-semibold">
                  {ROLE_LABELS[user.activeRole] || user.activeRole}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                className="p-2 rounded-xl bg-slate-100"
              >
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>

            {user.roles.length > 1 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-500">Pindah Peran:</p>
                <div className="flex flex-wrap gap-2">
                  {user.roles.map((r) => (
                    <button
                      key={r}
                      disabled={switching}
                      onClick={() => handleSwitchRole(r)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold ${
                        user.activeRole === r
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {ROLE_LABELS[r] || r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setAccountSheetOpen(false);
                  setPwdModalOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-100 text-slate-800 text-sm font-bold"
              >
                <KeyRound className="h-4 w-4 text-emerald-600" /> Ganti Kata Sandi / PIN
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-rose-50 text-rose-700 text-sm font-bold"
              >
                <LogOut className="h-4 w-4" /> Keluar Aplikasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Panduan Penggunaan */}
      {guideOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-900">
                Panduan Penggunaan — {ROLE_LABELS[user.activeRole]}
              </h3>
              <button onClick={() => setGuideOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-700 list-disc pl-5">
              {(ROLE_GUIDE[user.activeRole] || ROLE_GUIDE.SISWA).map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
            <button
              onClick={() => setGuideOpen(false)}
              className="w-full bg-emerald-600 text-white font-semibold py-2.5 rounded-xl text-sm"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}

      {/* Modal Ganti Kata Sandi & PIN Orang Tua */}
      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg text-slate-900">Ganti Kata Sandi Akun</h3>
                <button type="button" onClick={() => setPwdModalOpen(false)}>
                  <X className="h-5 w-5 text-slate-400" />
                </button>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Kata Sandi Lama</label>
                <input
                  type="password"
                  required
                  value={pwdForm.oldPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, oldPassword: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Kata Sandi Baru (Min. 6 Karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm mt-1"
                />
              </div>
              {pwdMsg && (
                <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 p-2.5 rounded-xl">
                  {pwdMsg}
                </p>
              )}
              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 rounded-xl text-sm"
              >
                Simpan Kata Sandi Baru
              </button>
            </form>

            {user.activeRole === "SISWA" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch("/api/auth/change-password", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "UPDATE_PARENT_INFO", ...pinForm }),
                  });
                  const d = await res.json();
                  setPwdMsg(d.message || d.error || "Selesai");
                  if (res.ok) setPinForm({ currentPin: "", newPin: "", parentName: "", parentPhone: "" });
                }}
                className="pt-4 border-t border-slate-200 space-y-2.5"
              >
                <h4 className="font-bold text-sm text-slate-900">
                  Ubah PIN Orang Tua & Kontak Wali
                </h4>
                <input
                  type="password"
                  required
                  placeholder="PIN Orang Tua Saat Ini (default: 1234)"
                  value={pinForm.currentPin}
                  onChange={(e) => setPinForm({ ...pinForm, currentPin: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  placeholder="PIN Baru (4-6 angka, opsional)"
                  value={pinForm.newPin}
                  onChange={(e) => setPinForm({ ...pinForm, newPin: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-xs"
                />
                <input
                  placeholder="Nama Orang Tua / Wali (opsional)"
                  value={pinForm.parentName}
                  onChange={(e) => setPinForm({ ...pinForm, parentName: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-xs"
                />
                <input
                  placeholder="No. WA Orang Tua / Wali (opsional)"
                  value={pinForm.parentPhone}
                  onChange={(e) => setPinForm({ ...pinForm, parentPhone: e.target.value })}
                  className="w-full border rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full bg-slate-900 text-white font-semibold py-2 rounded-xl text-xs"
                >
                  Perbarui PIN & Kontak Wali
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
