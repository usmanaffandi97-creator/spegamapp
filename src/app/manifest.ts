import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Sistem Informasi Sekolah Terpadu",
    short_name: "Portal Sekolah",
    description:
      "Aplikasi Sekolah Terpadu untuk Siswa, Orang Tua, Guru, Wali Kelas, BK, Tatib, Ekskul, dan Kepala Sekolah.",
    start_url: "/",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#059669",
    orientation: "portrait",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
