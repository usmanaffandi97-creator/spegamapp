import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const qr = searchParams.get("qr");

  if (qr) {
    const student = await prisma.student.findUnique({
      where: { qrToken: qr.trim() },
      include: {
        classroom: true,
        violations: { where: { isCancelled: false }, orderBy: { date: "desc" } },
      },
    });
    if (!student || student.status !== "AKTIF") {
      return NextResponse.json({ error: "QR Code siswa tidak ditemukan atau siswa nonaktif" }, { status: 404 });
    }
    return NextResponse.json({ student });
  }

  const [settings, violations, students, catalog, referrals, earlyLeaves] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.violationRecord.findMany({
      where: { isCancelled: false },
      orderBy: { createdAt: "desc" },
      include: { student: { include: { classroom: true } } },
    }),
    prisma.student.findMany({
      where: { status: "AKTIF" },
      orderBy: { name: "asc" },
      include: { classroom: true },
    }),
    prisma.violationCatalog.findMany({ orderBy: { title: "asc" } }),
    prisma.tatibReferral.findMany({
      where: { status: "MENUNGGU" },
      orderBy: { createdAt: "desc" },
      include: { student: { include: { classroom: true } } },
    }),
    prisma.earlyLeaveRecord.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { student: { include: { classroom: true } } },
    }),
  ]);

  return NextResponse.json({ settings, violations, students, catalog, referrals, earlyLeaves });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const body = await req.json();
  const today = todayWib();

  if (body.action === "CREATE_RECORD") {
    const isGood = body.type === "KEBAIKAN";
    const absPts = Math.abs(Number(body.points || 5));
    const delta = isGood ? absPts : -absPts;

    const record = await prisma.violationRecord.create({
      data: {
        studentId: body.studentId,
        date: body.date || today,
        type: body.type || "PELANGGARAN",
        category: body.category || (isGood ? "PRESTASI" : "RINGAN"),
        title: body.title,
        pointsDelta: delta,
        reportedBy: session.user.fullName,
        method: body.method || "MANUAL",
        status: isGood ? "SELESAI" : "PROSES",
        followUpNote: body.followUpNote || null,
      },
    });

    const student = await prisma.student.update({
      where: { id: body.studentId },
      data: { creditPoints: { increment: delta } },
    });

    if (body.referralId) {
      await prisma.tatibReferral.update({
        where: { id: body.referralId },
        data: { status: "DIPROSES" },
      });
    }

    // Notify student
    await prisma.notificationItem.create({
      data: {
        userId: student.userId,
        title: isGood ? "Poin Kebaikan Bertambah!" : "Catatan Tata Tertib",
        message: `${body.title} (${delta > 0 ? `+${delta}` : delta} poin). Sisa poin kredit: ${student.creditPoints}.`,
      },
    });

    return NextResponse.json({ ok: true, record, creditPoints: student.creditPoints });
  }

  if (body.action === "CANCEL_RECORD") {
    const existing = await prisma.violationRecord.findUnique({
      where: { id: body.id },
      include: { student: { select: { name: true, nis: true } } },
    });
    if (!existing || existing.isCancelled) {
      return NextResponse.json({ error: "Catatan tidak ditemukan" }, { status: 404 });
    }

    const isAdmin = session.user.roles.some((r) => r.role === "ADMIN");
    const elapsedMs = Date.now() - new Date(existing.createdAt).getTime();
    if (!isAdmin && elapsedMs > 15 * 60 * 1000) {
      return NextResponse.json(
        {
          error:
            "Batas waktu pembatalan (15 menit) telah lewat. Hubungi Admin untuk mengubah catatan ini.",
        },
        { status: 403 }
      );
    }

    await prisma.violationRecord.update({
      where: { id: existing.id },
      data: {
        isCancelled: true,
        cancelReason: body.cancelReason || "Salah input",
        cancelledBy: session.user.fullName,
      },
    });

    // Kembalikan poin kredit siswa
    await prisma.student.update({
      where: { id: existing.studentId },
      data: { creditPoints: { increment: -existing.pointsDelta } },
    });

    await recordAuditLog({
      actorId: session.user.id,
      actorName: session.user.fullName,
      action: "CANCEL_TATIB",
      target: `${existing.student.name} (${existing.student.nis})`,
      detail: `Membatalkan "${existing.title}" (${existing.pointsDelta} poin). Alasan: ${body.cancelReason || "Salah input"}`,
    });

    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_STATUS") {
    const updated = await prisma.violationRecord.update({
      where: { id: body.id },
      data: { status: body.status, followUpNote: body.followUpNote },
    });
    return NextResponse.json({ ok: true, record: updated });
  }

  if (body.action === "ADD_CATALOG") {
    const item = await prisma.violationCatalog.create({
      data: {
        type: body.type,
        title: body.title,
        points: Math.abs(Number(body.points)),
        category: body.category || (body.type === "KEBAIKAN" ? "PRESTASI" : "RINGAN"),
      },
    });
    return NextResponse.json({ ok: true, item });
  }

  if (body.action === "EARLY_LEAVE") {
    const created = await prisma.earlyLeaveRecord.create({
      data: {
        studentId: body.studentId,
        date: today,
        timeLeft: body.timeLeft || new Date().toTimeString().slice(0, 5),
        reason: body.reason,
        recordedBy: session.user.fullName,
      },
      include: { student: { include: { classroom: true } } },
    });
    return NextResponse.json({ ok: true, earlyLeave: created });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
