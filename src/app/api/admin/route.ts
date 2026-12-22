import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.roles.includes("ADMIN")) {
    return NextResponse.json({ error: "Akses khusus Administrator" }, { status: 403 });
  }

  const isSuperAdmin = Boolean(
    (session.user as any).isSuperAdmin || session.user.username === "admin"
  );

  const { searchParams } = new URL(req.url);
  if (searchParams.get("backup") === "1") {
    if (!isSuperAdmin) {
      return NextResponse.json({ error: "Backup data khusus Admin Utama." }, { status: 403 });
    }
    const [settings, students, teachers, classrooms, subjects, ekskuls, announcements, skls] =
      await Promise.all([
        prisma.schoolSettings.findUnique({ where: { id: "default" } }),
        prisma.student.findMany({ include: { classroom: true } }),
        prisma.teacher.findMany(),
        prisma.classroom.findMany(),
        prisma.subject.findMany(),
        prisma.extracurricular.findMany(),
        prisma.announcement.findMany(),
        prisma.graduationSkl.findMany(),
      ]);
    return new NextResponse(
      JSON.stringify(
        { exportedAt: new Date().toISOString(), settings, students, teachers, classrooms, subjects, ekskuls, announcements, skls },
        null,
        2
      ),
      {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="Backup_Sekolah_${todayWib()}.json"`,
        },
      }
    );
  }

  const [
    settings,
    students,
    teachers,
    adminUsers,
    classrooms,
    subjects,
    ekskuls,
    announcements,
    skls,
    cancelledViolations,
    auditLogs,
  ] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.student.findMany({
      orderBy: { name: "asc" },
      include: { classroom: true, guruWali: true, user: true },
    }),
    prisma.teacher.findMany({
      orderBy: { name: "asc" },
      include: {
        user: { include: { roles: true } },
        homeroomClassrooms: { select: { id: true, name: true } },
        teachingAssignments: {
          include: {
            subject: { select: { name: true } },
            classroom: { select: { name: true } },
          },
        },
        extracurriculars: { select: { id: true, name: true } },
        _count: { select: { menteeStudents: true } },
      },
    }),
    prisma.user.findMany({
      where: { roles: { some: { role: "ADMIN" } } },
      select: { id: true, username: true, fullName: true, isActive: true, isSuperAdmin: true },
    }),
    prisma.classroom.findMany({
      orderBy: { name: "asc" },
      include: { homeroomTeacher: true },
    }),
    prisma.subject.findMany({ orderBy: { name: "asc" } }),
    prisma.extracurricular.findMany({
      orderBy: { name: "asc" },
      include: { coach: true, members: { where: { status: "AKTIF" } } },
    }),
    prisma.announcement.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.graduationSkl.findMany({ include: { student: true } }),
    prisma.violationRecord.findMany({
      where: { isCancelled: true },
      orderBy: { createdAt: "desc" },
      include: { student: true },
    }),
    isSuperAdmin
      ? prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    isSuperAdmin,
    settings,
    students,
    teachers,
    adminUsers,
    classrooms,
    subjects,
    ekskuls,
    announcements,
    skls,
    cancelledViolations,
    auditLogs,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || !session.roles.includes("ADMIN")) {
    return NextResponse.json({ error: "Akses khusus Administrator" }, { status: 403 });
  }

  const isSuperAdmin = Boolean(
    (session.user as any).isSuperAdmin || session.user.username === "admin"
  );
  const body = await req.json();
  const hashedDefault = await bcrypt.hash("123456", 10);

  const SUPER_ONLY_ACTIONS = new Set([
    "UPDATE_SETTINGS",
    "CREATE_ADMIN_ACCOUNT",
    "TOGGLE_ADMIN_ACTIVE",
    "DELETE_ADMIN_ACCOUNT",
    "PROMOTE_CLASSES",
    "DELETE_TEACHER",
  ]);
  if (SUPER_ONLY_ACTIONS.has(body.action) && !isSuperAdmin) {
    return NextResponse.json(
      { error: "Akses ditolak: aksi ini khusus Admin Utama." },
      { status: 403 }
    );
  }

  if (body.action === "UPDATE_SETTINGS") {
    const updated = await prisma.schoolSettings.upsert({
      where: { id: "default" },
      update: {
        governmentHeader: body.governmentHeader || undefined,
        departmentHeader: body.departmentHeader || undefined,
        schoolName: body.schoolName,
        npsn: body.npsn,
        address: body.address,
        schoolEmail: body.schoolEmail !== undefined ? body.schoolEmail : undefined,
        schoolWebsite: body.schoolWebsite !== undefined ? body.schoolWebsite : undefined,
        principalName: body.principalName,
        principalNip: body.principalNip,
        academicYear: body.academicYear,
        semester: body.semester,
        pemkotLogoDataUrl: body.pemkotLogoDataUrl,
        schoolLogoDataUrl: body.schoolLogoDataUrl,
        principalSignDataUrl: body.principalSignDataUrl,
        schoolStampDataUrl: body.schoolStampDataUrl,
        maxEkskulChoice: Number(body.maxEkskulChoice || 2),
        tatibWarnThreshold: Number(body.tatibWarnThreshold || 80),
        tatibCriticalThreshold: Number(body.tatibCriticalThreshold || 50),
        sklOpenFrom: body.sklOpenFrom || null,
        sklOpenUntil: body.sklOpenUntil || null,
        gradesOpenFrom: body.gradesOpenFrom || null,
        gradesOpenUntil: body.gradesOpenUntil || null,
        ekskulOpenFrom: body.ekskulOpenFrom || null,
        ekskulOpenUntil: body.ekskulOpenUntil || null,
        globalHolidays: body.globalHolidays || "[]",
      },
      create: { id: "default" },
    });
    return NextResponse.json({ ok: true, settings: updated });
  }

  if (body.action === "SYNC_GOOGLE_HOLIDAYS") {
    try {
      const icsRes = await fetch(
        "https://calendar.google.com/calendar/ical/id.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics",
        { cache: "no-store", signal: AbortSignal.timeout(10000) }
      );
      if (!icsRes.ok) {
        return NextResponse.json({ error: "Gagal mengambil kalender Google" }, { status: 502 });
      }
      const rawIcs = (await icsRes.text()).replace(/\r?\n[ \t]/g, "");
      const events = rawIcs.split("BEGIN:VEVENT").slice(1);
      const cy = new Date().getFullYear();
      const validYears = new Set([String(cy), String(cy + 1)]);

      const googleHolidays: { date: string; label: string }[] = [];
      for (const ev of events) {
        const dtMatch = ev.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/);
        const sumMatch = ev.match(/SUMMARY:([^\r\n]+)/);
        if (!dtMatch || !sumMatch) continue;
        const year = dtMatch[1];
        if (!validYears.has(year)) continue;
        const dateStr = `${year}-${dtMatch[2]}-${dtMatch[3]}`;
        const label = sumMatch[1].replace(/\\,/g, ",").replace(/\\n/g, " ").trim();
        googleHolidays.push({ date: dateStr, label });
      }

      const currentSettings = await prisma.schoolSettings.findUnique({ where: { id: "default" } });
      let existing: { date: string; label: string }[] = [];
      try {
        const parsed = JSON.parse(currentSettings?.globalHolidays || "[]");
        if (Array.isArray(parsed)) {
          existing = parsed
            .map((h: any) =>
              typeof h === "string"
                ? { date: h, label: "Hari Libur" }
                : { date: String(h?.date || ""), label: String(h?.label || "Hari Libur") }
            )
            .filter((h) => h.date);
        }
      } catch {}

      const byDate = new Map<string, { date: string; label: string }>();
      for (const h of existing) byDate.set(h.date, h);
      let addedCount = 0;
      for (const h of googleHolidays) {
        if (!byDate.has(h.date)) addedCount++;
        byDate.set(h.date, h);
      }

      const merged = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
      await prisma.schoolSettings.upsert({
        where: { id: "default" },
        update: { globalHolidays: JSON.stringify(merged) },
        create: { id: "default", globalHolidays: JSON.stringify(merged) },
      });

      return NextResponse.json({ ok: true, holidays: merged, addedCount });
    } catch {
      return NextResponse.json(
        { error: "Gagal terhubung ke Google Calendar. Coba lagi nanti." },
        { status: 500 }
      );
    }
  }

  if (body.action === "CREATE_STUDENT") {
    const qrToken = `QR-${body.nis}-${Date.now().toString().slice(-4)}`;
    const user = await prisma.user.create({
      data: {
        username: body.nis,
        password: hashedDefault,
        fullName: body.name,
        mustChangePassword: true,
        roles: { create: [{ role: "SISWA" }] },
      },
    });
    const student = await prisma.student.create({
      data: {
        userId: user.id,
        nis: body.nis,
        nisn: body.nisn,
        name: body.name,
        gender: body.gender || "L",
        entryDate: body.entryDate || todayWib(),
        parentName: body.parentName || "Orang Tua",
        parentPhone: body.parentPhone || "",
        qrToken,
        classroomId: body.classroomId || null,
        guruWaliId: body.guruWaliId || null,
      },
    });
    if (student.classroomId) {
      const cls = await prisma.classroom.findUnique({ where: { id: student.classroomId } });
      if (cls) {
        const mand = await prisma.extracurricular.findMany({
          where: { isActive: true, isMandatory: true, mandatoryGrade: cls.gradeLevel },
        });
        for (const m of mand) {
          await prisma.extracurricularMember.upsert({
            where: { extracurricularId_studentId: { extracurricularId: m.id, studentId: student.id } },
            update: { status: "AKTIF", joinedAt: todayWib() },
            create: { extracurricularId: m.id, studentId: student.id, status: "AKTIF", joinedAt: todayWib() },
          });
        }
      }
    }
    return NextResponse.json({ ok: true, student });
  }

  if (body.action === "IMPORT_STUDENTS_BULK") {
    const rows = body.rows as { nis: string; nisn: string; name: string; classroomName?: string; parentName?: string }[];
    const allClasses = await prisma.classroom.findMany();
    let count = 0;
    for (const r of rows) {
      if (!r.nis || !r.name) continue;
      const exists = await prisma.student.findUnique({ where: { nis: String(r.nis) } });
      if (exists) continue;
      const cls = allClasses.find((c) => c.name.toLowerCase() === (r.classroomName || "").toLowerCase());
      const u = await prisma.user.create({
        data: {
          username: String(r.nis),
          password: hashedDefault,
          fullName: r.name,
          mustChangePassword: true,
          roles: { create: [{ role: "SISWA" }] },
        },
      });
      const createdSt = await prisma.student.create({
        data: {
          userId: u.id,
          nis: String(r.nis),
          nisn: String(r.nisn || r.nis),
          name: r.name,
          parentName: r.parentName || "Orang Tua",
          qrToken: `QR-${r.nis}-${Math.floor(1000 + Math.random() * 8999)}`,
          classroomId: cls?.id || null,
        },
      });
      if (cls) {
        const mand = await prisma.extracurricular.findMany({
          where: { isActive: true, isMandatory: true, mandatoryGrade: cls.gradeLevel },
        });
        for (const m of mand) {
          await prisma.extracurricularMember.upsert({
            where: { extracurricularId_studentId: { extracurricularId: m.id, studentId: createdSt.id } },
            update: { status: "AKTIF", joinedAt: todayWib() },
            create: { extracurricularId: m.id, studentId: createdSt.id, status: "AKTIF", joinedAt: todayWib() },
          });
        }
      }
      count++;
    }
    return NextResponse.json({ ok: true, count });
  }

  if (body.action === "UPDATE_STUDENT_STATUS") {
    const st = await prisma.student.update({
      where: { id: body.studentId },
      data: { status: body.status },
    });
    await prisma.user.update({
      where: { id: st.userId },
      data: { isActive: body.status === "AKTIF" },
    });
    await recordAuditLog({
      actorId: session.user.id,
      actorName: session.user.fullName,
      action: "UPDATE_STUDENT_STATUS",
      target: `${st.name} (${st.nis})`,
      detail: `Status diubah menjadi ${body.status}`,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_STUDENT_SPECIAL") {
    const st = await prisma.student.update({
      where: { id: body.studentId },
      data: {
        isAbk: Boolean(body.isAbk),
        specialSupportNote: body.specialSupportNote || null,
      },
    });
    await recordAuditLog({
      actorId: session.user.id,
      actorName: session.user.fullName,
      action: "UPDATE_STUDENT_SPECIAL",
      target: `${st.name} (${st.nis})`,
      detail: `ABK=${st.isAbk ? "Ya" : "Tidak"}`,
    });
    return NextResponse.json({ ok: true, student: st });
  }

  if (body.action === "BULK_ASSIGN_CLASS") {
    await prisma.student.updateMany({
      where: { id: { in: body.studentIds } },
      data: { classroomId: body.classroomId },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "RESET_STUDENT_QR") {
    const st = await prisma.student.findUnique({ where: { id: body.studentId } });
    if (!st) return NextResponse.json({ error: "Siswa tidak ditemukan" }, { status: 404 });
    const newToken = `QR-${st.nis}-${Date.now().toString().slice(-5)}`;
    await prisma.student.update({ where: { id: st.id }, data: { qrToken: newToken } });
    return NextResponse.json({ ok: true, qrToken: newToken });
  }

  if (body.action === "RESET_PASSWORD_PIN") {
    await prisma.user.update({
      where: { id: body.userId },
      data: { password: hashedDefault, mustChangePassword: true },
    });
    if (body.studentId) {
      await prisma.student.update({ where: { id: body.studentId }, data: { parentPin: "1234" } });
    }
    return NextResponse.json({ ok: true });
  }

  if (body.action === "CREATE_TEACHER") {
    const rolesList: string[] = Array.isArray(body.roles) && body.roles.length > 0 ? body.roles : ["GURU_MAPEL"];
    const uname = String(body.username || body.nip || "").trim();
    const nip = String(body.nip || uname).trim();
    const user = await prisma.user.create({
      data: {
        username: uname,
        password: hashedDefault,
        fullName: body.name,
        email: body.email || null,
        mustChangePassword: true,
        roles: { create: rolesList.map((r) => ({ role: r })) },
      },
    });
    const teacher = await prisma.teacher.create({
      data: {
        userId: user.id,
        nip,
        name: body.name,
        phone: body.phone || "",
        position: body.position || "Guru Mapel",
        address: body.address || null,
        status: "AKTIF",
      },
    });
    return NextResponse.json({ ok: true, teacher });
  }

  if (body.action === "EDIT_TEACHER") {
    const teacher = await prisma.teacher.update({
      where: { id: body.teacherId },
      data: {
        nip: body.nip,
        name: body.name,
        phone: body.phone || "",
        position: body.position || "Guru Mapel",
        address: body.address || null,
      },
    });
    await prisma.user.update({
      where: { id: teacher.userId },
      data: {
        fullName: body.name,
        email: body.email || null,
      },
    });
    return NextResponse.json({ ok: true, teacher });
  }

  if (body.action === "UPDATE_TEACHER_STATUS") {
    const status = String(body.status || "AKTIF");
    const active = status === "AKTIF";
    await prisma.teacher.update({
      where: { id: body.teacherId },
      data: { status, isActive: active },
    });
    await prisma.user.update({
      where: { id: body.userId },
      data: { isActive: active },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "IMPORT_TEACHERS_BULK") {
    const rows = (body.rows || []) as {
      nip: string;
      name: string;
      username?: string;
      phone?: string;
      email?: string;
      position?: string;
      address?: string;
      role?: string;
    }[];
    let count = 0;
    for (const r of rows) {
      const nip = String(r.nip || "").trim();
      const name = String(r.name || "").trim();
      if (!nip || !name) continue;
      const username = String(r.username || nip).trim();
      const dupTeacher = await prisma.teacher.findUnique({ where: { nip } });
      const dupUser = await prisma.user.findUnique({ where: { username } });
      if (dupTeacher || dupUser) continue;

      const VALID_TEACHER_ROLES = new Set([
        "ADMIN",
        "KEPALA_SEKOLAH",
        "KOORDINATOR_EKSKUL",
        "GURU_MAPEL",
        "WALI_KELAS",
        "GURU_WALI",
        "GURU_BK",
        "PELATIH_EKSKUL",
        "PETUGAS_TATIB",
      ]);
      const parsedRoles = Array.from(
        new Set(
          String(r.role || "GURU_MAPEL")
            .split(/[,;|/]+/)
            .map((x) => x.trim().toUpperCase().replace(/[^A-Z_]/g, ""))
            .filter((x) => VALID_TEACHER_ROLES.has(x))
        )
      );
      const rolesToCreate = parsedRoles.length > 0 ? parsedRoles : ["GURU_MAPEL"];
      const user = await prisma.user.create({
        data: {
          username,
          password: hashedDefault,
          fullName: name,
          email: r.email?.trim() || null,
          mustChangePassword: true,
          roles: { create: rolesToCreate.map((role) => ({ role })) },
        },
      });
      await prisma.teacher.create({
        data: {
          userId: user.id,
          nip,
          name,
          phone: r.phone?.trim() || "",
          position: r.position?.trim() || "Guru Mapel",
          address: r.address?.trim() || null,
          status: "AKTIF",
        },
      });
      count++;
    }
    return NextResponse.json({ ok: true, count });
  }

  if (body.action === "DELETE_TEACHER") {
    if (body.userId === session.user.id) {
      return NextResponse.json({ error: "Tidak dapat menghapus akun sendiri." }, { status: 400 });
    }
    await prisma.user.delete({ where: { id: body.userId } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "CREATE_ADMIN_ACCOUNT") {
    const user = await prisma.user.create({
      data: {
        username: body.username,
        password: hashedDefault,
        fullName: body.fullName,
        isSuperAdmin: false,
        mustChangePassword: true,
        roles: { create: [{ role: "ADMIN" }] },
      },
    });
    return NextResponse.json({ ok: true, user });
  }

  if (body.action === "TOGGLE_ADMIN_ACTIVE") {
    if (body.userId === session.user.id) {
      return NextResponse.json({ error: "Tidak dapat menonaktifkan akun sendiri." }, { status: 400 });
    }
    await prisma.user.update({
      where: { id: body.userId },
      data: { isActive: Boolean(body.isActive) },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "DELETE_ADMIN_ACCOUNT") {
    if (body.userId === session.user.id) {
      return NextResponse.json({ error: "Tidak dapat menghapus akun sendiri." }, { status: 400 });
    }
    await prisma.user.delete({ where: { id: body.userId } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_TEACHER_ROLES") {
    const rolesList: string[] = body.roles || ["GURU_MAPEL"];
    await prisma.userRole.deleteMany({ where: { userId: body.userId } });
    await prisma.userRole.createMany({
      data: rolesList.map((r) => ({ userId: body.userId, role: r })),
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "TOGGLE_TEACHER_ACTIVE") {
    await prisma.teacher.update({
      where: { id: body.teacherId },
      data: { isActive: body.isActive, status: body.isActive ? "AKTIF" : "KELUAR" },
    });
    await prisma.user.update({ where: { id: body.userId }, data: { isActive: body.isActive } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "CREATE_CLASSROOM") {
    await prisma.classroom.create({
      data: { name: body.name, gradeLevel: body.gradeLevel },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "PLOT_WALI_KELAS") {
    await prisma.classroom.update({
      where: { id: body.classroomId },
      data: { homeroomTeacherId: body.teacherId || null },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "PLOT_GURU_WALI") {
    await prisma.student.update({
      where: { id: body.studentId },
      data: { guruWaliId: body.teacherId || null },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "PROMOTE_CLASSES") {
    const excludedIds: string[] = body.excludedStudentIds || [];
    const activeStudents = await prisma.student.findMany({
      where: { status: "AKTIF", id: { notIn: excludedIds } },
      include: { classroom: true },
    });
    const classrooms = await prisma.classroom.findMany();

    for (const st of activeStudents) {
      if (!st.classroom) continue;
      if (st.classroom.gradeLevel === "9") {
        await prisma.student.update({ where: { id: st.id }, data: { status: "ALUMNI" } });
      } else if (st.classroom.gradeLevel === "7") {
        const nextName = st.classroom.name.replace(/^7/, "8");
        const nextCls = classrooms.find((c) => c.name === nextName);
        if (nextCls) {
          await prisma.student.update({ where: { id: st.id }, data: { classroomId: nextCls.id } });
          // Lepas Pramuka wajib Kelas 7 saat naik ke Kelas 8
          await prisma.extracurricularMember.updateMany({
            where: { studentId: st.id, extracurricular: { isMandatory: true, mandatoryGrade: "7" } },
            data: { status: "KELUAR", removedReason: "Naik ke Kelas 8" },
          });
        }
      } else if (st.classroom.gradeLevel === "8") {
        const nextName = st.classroom.name.replace(/^8/, "9");
        const nextCls = classrooms.find((c) => c.name === nextName);
        if (nextCls) {
          await prisma.student.update({ where: { id: st.id }, data: { classroomId: nextCls.id } });
        }
      }
    }
    await recordAuditLog({
      actorId: session.user.id,
      actorName: session.user.fullName,
      action: "PROMOTE_CLASSES",
      target: `${activeStudents.length} siswa aktif`,
      detail: "Menjalankan proses naik kelas massal akhir tahun ajaran.",
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "CREATE_SUBJECT") {
    await prisma.subject.create({
      data: { code: body.code.toUpperCase(), name: body.name, kkm: Number(body.kkm || 75) },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "DELETE_SUBJECT") {
    await prisma.subject.delete({ where: { id: body.subjectId } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "CREATE_EKSKUL") {
    await prisma.extracurricular.create({
      data: {
        name: body.name,
        scheduleDay: body.scheduleDay || "Jumat",
        scheduleTime: body.scheduleTime || "15:00 - 17:00",
        location: body.location || "Lapangan Sekolah",
        description: body.description || "",
        requirements: body.requirements || null,
        maxQuota: Number(body.maxQuota || 30),
        registrationType: body.registrationType || "LANGSUNG",
        isMandatory: Boolean(body.isMandatory),
        mandatoryGrade: body.mandatoryGrade || null,
        coachId: body.coachId || null,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "UPDATE_EKSKUL") {
    const updated = await prisma.extracurricular.update({
      where: { id: body.id },
      data: {
        maxQuota: body.maxQuota ? Number(body.maxQuota) : undefined,
        regOpenFrom: body.regOpenFrom !== undefined ? body.regOpenFrom || null : undefined,
        regOpenUntil: body.regOpenUntil !== undefined ? body.regOpenUntil || null : undefined,
        disabledGrades: body.disabledGrades || undefined,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : undefined,
        coachId: body.coachId !== undefined ? body.coachId || null : undefined,
      },
    });
    if (body.coachId) {
      const coachTeacher = await prisma.teacher.findUnique({ where: { id: body.coachId } });
      if (coachTeacher) {
        await prisma.userRole.upsert({
          where: { userId_role: { userId: coachTeacher.userId, role: "PELATIH_EKSKUL" } },
          update: {},
          create: { userId: coachTeacher.userId, role: "PELATIH_EKSKUL" },
        });
      }
    }
    return NextResponse.json({ ok: true, ekskul: updated });
  }

  if (body.action === "CREATE_EXTERNAL_COACH") {
    const username = String(body.username || "").trim();
    const name = String(body.name || "").trim();
    if (!username || !name) {
      return NextResponse.json({ error: "Nama dan username wajib diisi." }, { status: 400 });
    }
    const dup = await prisma.user.findUnique({ where: { username } });
    if (dup) {
      return NextResponse.json({ error: "Username sudah dipakai." }, { status: 400 });
    }
    const user = await prisma.user.create({
      data: {
        username,
        password: hashedDefault,
        fullName: name,
        mustChangePassword: true,
        roles: { create: [{ role: "PELATIH_EKSKUL" }] },
      },
    });
    const coach = await prisma.teacher.create({
      data: {
        userId: user.id,
        nip: `EXT-${Date.now().toString().slice(-6)}`,
        name,
      },
    });
    if (body.extracurricularId) {
      await prisma.extracurricular.update({
        where: { id: body.extracurricularId },
        data: { coachId: coach.id },
      });
    }
    return NextResponse.json({ ok: true, coach });
  }

  if (body.action === "SYNC_MANDATORY_EKSKUL") {
    const mandatoryList = await prisma.extracurricular.findMany({
      where: { isActive: true, isMandatory: true, mandatoryGrade: { not: null } },
    });
    const activeStudents = await prisma.student.findMany({
      where: { status: "AKTIF" },
      include: { classroom: true },
    });
    let count = 0;
    for (const ex of mandatoryList) {
      for (const st of activeStudents) {
        if (st.classroom?.gradeLevel === ex.mandatoryGrade) {
          await prisma.extracurricularMember.upsert({
            where: { extracurricularId_studentId: { extracurricularId: ex.id, studentId: st.id } },
            update: { status: "AKTIF" },
            create: { extracurricularId: ex.id, studentId: st.id, status: "AKTIF", joinedAt: todayWib() },
          });
          count++;
        }
      }
    }
    return NextResponse.json({ ok: true, count });
  }

  if (body.action === "CREATE_ANNOUNCEMENT") {
    await prisma.announcement.create({
      data: {
        title: body.title,
        content: body.content,
        category: body.category || "UMUM",
        targetAudience: body.targetAudience || "SEMUA",
        authorName: session.user.fullName,
      },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "DELETE_ANNOUNCEMENT") {
    await prisma.announcement.delete({ where: { id: body.id } });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "RELEASE_SKL") {
    const skl = await prisma.graduationSkl.upsert({
      where: { studentId: body.studentId },
      update: {
        status: body.status || "LULUS",
        releasedDate: todayWib(),
      },
      create: {
        studentId: body.studentId,
        letterNumber: `421.3/${Math.floor(100 + Math.random() * 899)}/SKL/2026`,
        status: body.status || "LULUS",
        releasedDate: todayWib(),
      },
    });
    return NextResponse.json({ ok: true, skl });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}
