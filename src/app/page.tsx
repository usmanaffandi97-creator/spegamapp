"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, Megaphone, ShieldCheck, CheckCircle2 } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState<{ settings: any; announcements: any[] } | null>(null);

  useEffect(() => {
    fetch("/api/public/login-info")
      .then((r) => r.json())
      .then((d) => setInfo(d))
      .catch(() => {});
  }, []);

  async function doLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk");
        return;
      }
      router.push(data.redirectTo || "/siswa");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }

  const settings = info?.settings;

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-3 sm:p-6 md:p-10">
      <div className="max-w-6xl w-full grid lg:grid-cols-12 bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden">
        {/* KOLOM KIRI: Identitas Sekolah, Sambutan & Pengumuman */}
        <div className="lg:col-span-7 bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-7 sm:p-10 md:p-12 flex flex-col justify-between space-y-8">
          <div className="space-y-6">
            {/* Logo Pemkot & Logo Sekolah */}
            <div className="flex flex-wrap items-center gap-3.5">
              {settings?.pemkotLogoDataUrl ? (
                <img
                  src={settings.pemkotLogoDataUrl}
                  alt="Logo Pemkot"
                  className="h-12 w-12 object-contain rounded-xl bg-white/95 p-1 shadow-sm"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center text-[11px] font-bold">
                  PEMKOT
                </div>
              )}
              {settings?.schoolLogoDataUrl ? (
                <img
                  src={settings.schoolLogoDataUrl}
                  alt="Logo Sekolah"
                  className="h-12 w-12 object-contain rounded-xl bg-white/95 p-1 shadow-sm"
                />
              ) : (
                <div className="h-12 w-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-extrabold text-base shadow-sm">
                  SMP
                </div>
              )}
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">
                  {settings?.schoolName || "SMP Negeri 1 Terpadu"}
                </h1>
                <p className="text-xs sm:text-sm text-emerald-200 mt-0.5">
                  NPSN: {settings?.npsn || "20500001"} • TA {settings?.academicYear || "2026/2027"} (
                  {settings?.semester || "GANJIL"})
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <span className="inline-block text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-white/15 text-emerald-100 border border-white/20">
                Portal Sekolah Terpadu
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                Selamat Datang di Layanan Akademik & Kesiswaan Digital
              </h2>
              <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
                Satu pintu untuk Jurnal 7 Kebiasaan Anak Hebat, Presensi KBM, Nilai & e-Rapor
                Digital, Ekstrakurikuler, Bimbingan Konseling, serta Ketertiban Siswa.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 text-xs sm:text-sm text-emerald-100">
              {[
                "Pantauan langsung oleh Orang Tua",
                "Presensi & Jurnal 4F Guru cepat di HP",
                "e-Rapor Digital & SKL Online",
                "Scan QR Kartu Siswa & Ekstrakurikuler",
              ].map((feat) => (
                <div key={feat} className="flex items-center gap-2 bg-white/10 rounded-xl px-3 py-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>

            {/* Papan Pengumuman Sekolah */}
            {info?.announcements && info.announcements.length > 0 && (
              <div className="pt-2 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-200 flex items-center gap-1.5">
                  <Megaphone className="h-4 w-4 text-amber-300" /> Pengumuman Sekolah Terbaru
                </p>
                <div className="space-y-2">
                  {info.announcements.slice(0, 3).map((a) => (
                    <div
                      key={a.id}
                      className="text-xs sm:text-sm bg-white/10 border border-white/15 p-3 rounded-2xl"
                    >
                      <p className="font-bold text-white">{a.title}</p>
                      {a.content && (
                        <p className="text-emerald-100/80 text-xs mt-0.5 line-clamp-2">{a.content}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <p className="text-xs text-emerald-200/70">
            {settings?.address || "Jl. Pendidikan No. 1"} • © {settings?.academicYear || "2026/2027"}
          </p>
        </div>

        {/* KOLOM KANAN: Kotak Masuk Bersih & Aman */}
        <div className="lg:col-span-5 p-7 sm:p-10 md:p-12 flex flex-col justify-center bg-white space-y-6">
          <div>
            <h3 className="text-2xl font-extrabold text-slate-900">Masuk ke Akun Anda</h3>
            <p className="text-sm text-slate-500 mt-1">
              Gunakan NIS (Siswa/Ortu), NIP, atau Username yang diberikan sekolah.
            </p>
          </div>

          <form onSubmit={doLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Username / NIS / NIP
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan NIS, NIP, atau Username"
                className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Kata Sandi
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi Anda"
                className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>

            {error && (
              <div className="text-sm font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base py-3.5 rounded-2xl shadow-md shadow-emerald-600/20 transition disabled:opacity-60"
            >
              <LogIn className="h-5 w-5" />
              {loading ? "Memverifikasi..." : "Masuk Aplikasi"}
            </button>
          </form>

          <p className="text-xs sm:text-sm text-slate-500 flex items-start gap-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Lupa kata sandi atau PIN Orang Tua? Hubungi <b>Wali Kelas</b> atau <b>Operator Sekolah</b>.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
