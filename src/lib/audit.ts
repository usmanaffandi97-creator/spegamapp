import { prisma } from "@/lib/prisma";

export async function recordAuditLog(params: {
  actorId?: string | null;
  actorName: string;
  action: string;
  target: string;
  detail?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId || null,
        actorName: params.actorName,
        action: params.action,
        target: params.target,
        detail: params.detail || null,
      },
    });
  } catch {
    // Jangan gagalkan operasi utama jika pencatatan log audit bermasalah
  }
}
