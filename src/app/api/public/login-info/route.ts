import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const settings = await prisma.schoolSettings.findUnique({
    where: { id: "default" },
  });

  const announcements = await prisma.announcement.findMany({
    where: { targetAudience: "SEMUA" },
    orderBy: { createdAt: "desc" },
    take: 4,
  });

  return NextResponse.json({ settings, announcements });
}
