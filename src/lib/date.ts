/**
 * Mengembalikan tanggal hari ini dalam zona waktu WIB (Asia/Jakarta) format YYYY-MM-DD.
 */
export function todayWib(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

/**
 * Mengembalikan tanggal & jam saat ini dalam zona waktu WIB format YYYY-MM-DDTHH:mm
 * untuk pencocokan jadwal buka/tutup (datetime-local).
 */
export function nowIsoWib(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/**
 * Mengembalikan tanggal N hari yang lalu dalam zona waktu WIB format YYYY-MM-DD.
 */
export function daysAgoWib(days: number): string {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
}
