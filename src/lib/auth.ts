import { cookies, headers } from "next/headers";
import crypto from "crypto";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "school_app_session";
const SECRET = process.env.SESSION_SECRET || "smp-terpadu-free-secret-key-2026";
export const INACTIVITY_LIMIT_MS = 4 * 60 * 60 * 1000; // 4 jam

export interface SessionData {
  userId: string;
  activeRole: string;
  lastActive: number;
}

export function signSession(data: SessionData): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): SessionData | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
  if (sig !== expected) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionData;
    if (Date.now() - parsed.lastActive > INACTIVITY_LIMIT_MS) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getSession() {
  const cookieStore = await cookies();
  let raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) {
    const hdrs = await headers();
    const authHeader = hdrs.get("authorization");
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      raw = authHeader.slice(7).trim();
    }
  }
  if (!raw) return null;

  const parsed = verifySessionToken(raw);
  if (!parsed) return null;

  const [user, settings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: parsed.userId },
      include: {
        roles: true,
        teacher: true,
        student: {
          include: {
            classroom: { include: { homeroomTeacher: true } },
            guruWali: true,
          },
        },
      },
    }),
    prisma.schoolSettings.findUnique({
      where: { id: "default" },
    }),
  ]);

  if (!user || !user.isActive) return null;

  const userRoles = user.roles.map((r) => r.role);
  const activeRole = userRoles.includes(parsed.activeRole)
    ? parsed.activeRole
    : userRoles[0] ?? "SISWA";

  return {
    user,
    roles: userRoles,
    activeRole,
    settings,
  };
}
