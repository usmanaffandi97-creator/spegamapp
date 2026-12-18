import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      id: session.user.id,
      username: session.user.username,
      fullName: session.user.fullName,
      isSuperAdmin: Boolean((session.user as any).isSuperAdmin || session.user.username === "admin"),
      roles: session.roles,
      activeRole: session.activeRole,
    },
    roles: session.roles,
    activeRole: session.activeRole,
    settings: session.settings
      ? {
          schoolName: session.settings.schoolName,
          academicYear: session.settings.academicYear,
          semester: session.settings.semester,
        }
      : null,
  });
}
