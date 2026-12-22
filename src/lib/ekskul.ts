import { prisma } from "@/lib/prisma";

export const EKSKUL_DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const;

export function parseTimeRange(str: string): [number, number] | null {
  const matches = str.match(/(\d{1,2})[:.](\d{2})/g);
  if (!matches || matches.length < 2) return null;
  const toMin = (s: string) => {
    const [h, m] = s.replace(".", ":").split(":").map(Number);
    return h * 60 + m;
  };
  return [toMin(matches[0]), toMin(matches[1])];
}

export function timesOverlap(a: string, b: string): boolean {
  const ra = parseTimeRange(a);
  const rb = parseTimeRange(b);
  if (!ra || !rb) {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }
  return ra[0] < rb[1] && rb[0] < ra[1];
}

export function splitTimeRange(str: string): [string, string] {
  const matches = str.match(/(\d{1,2})[:.](\d{2})/g);
  if (matches && matches.length >= 2) {
    const norm = (s: string) => {
      const [h, m] = s.replace(".", ":").split(":");
      return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
    };
    return [norm(matches[0]), norm(matches[1])];
  }
  return ["15:00", "17:00"];
}

export async function promoteNextWaitingList(extracurricularId: string, today: string) {
  const ekskul = await prisma.extracurricular.findUnique({
    where: { id: extracurricularId },
    include: {
      members: {
        orderBy: { createdAt: "asc" },
        include: { student: true },
      },
    },
  });
  if (!ekskul) return;

  const activeCount = ekskul.members.filter((m) => m.status === "AKTIF").length;
  if (activeCount >= ekskul.maxQuota) return;

  const nextWaiting = ekskul.members.find((m) => m.status === "WAITING_LIST");
  if (!nextWaiting) return;

  await prisma.extracurricularMember.update({
    where: { id: nextWaiting.id },
    data: { status: "AKTIF", joinedAt: today, rejectionReason: null },
  });

  await prisma.notificationItem.create({
    data: {
      userId: nextWaiting.student.userId,
      title: `Naik dari Daftar Tunggu: ${ekskul.name}`,
      message: `Kuota tersedia! Anda resmi aktif menjadi anggota ekstrakurikuler ${ekskul.name}.`,
    },
  });
}
