import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session || !session.user.teacher) {
    return NextResponse.json({ error: "Akses khusus Wali Kelas" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const classroomId = searchParams.get("classroomId");
  const format = (searchParams.get("format") || "xlsx").toLowerCase();

  const [settings, classroom] = await Promise.all([
    prisma.schoolSettings.findUnique({ where: { id: "default" } }),
    prisma.classroom.findFirst({
      where: classroomId
        ? { id: classroomId, homeroomTeacherId: session.user.teacher.id }
        : { homeroomTeacherId: session.user.teacher.id },
      include: {
        students: {
          where: { status: "AKTIF" },
          orderBy: { name: "asc" },
          include: {
            attendances: true,
            ekskulMembers: {
              where: { status: "AKTIF" },
              include: { extracurricular: true },
            },
          },
        },
      },
    }),
  ]);

  if (!classroom) {
    return NextResponse.json({ error: "Kelas perwalian tidak ditemukan" }, { status: 404 });
  }

  const rows = classroom.students.map((st, idx) => {
    const h = st.attendances.filter((a) => a.status === "HADIR").length;
    const s = st.attendances.filter((a) => a.status === "SAKIT").length;
    const i = st.attendances.filter((a) => a.status === "IZIN").length;
    const al = st.attendances.filter((a) => a.status === "ALPA").length;
    const allVal = st.attendances.length > 0 && st.attendances.every((a) => a.validatedByHomeroom);
    const ekskulStr =
      st.ekskulMembers
        .map((m) => `${m.extracurricular.name} (${m.finalPredicate || "Belum dinilai"})`)
        .join(", ") || "-";
    return {
      no: idx + 1,
      nis: st.nis,
      name: st.name,
      h,
      s,
      i,
      al,
      ekskul: ekskulStr,
      poin: st.creditPoints,
      validasi: allVal ? "Tervalidasi" : "Belum",
      catatan: st.homeroomNote || "-",
    };
  });

  if (format === "pdf") {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(13);
    doc.text(`${settings?.schoolName || "SMP Negeri"} — Rekap Wali Kelas ${classroom.name}`, 14, 15);
    doc.setFontSize(9.5);
    doc.text(
      `Wali Kelas: ${session.user.teacher.name} • TA ${settings?.academicYear || "-"} (${settings?.semester || "-"})`,
      14,
      22
    );

    autoTable(doc, {
      startY: 28,
      head: [
        [
          "No",
          "NIS",
          "Nama Siswa",
          "H",
          "S",
          "I",
          "A",
          "Ekstrakurikuler & Predikat",
          "Poin",
          "Validasi",
          "Catatan Rapor",
        ],
      ],
      body: rows.map((r) => [
        r.no,
        r.nis,
        r.name,
        r.h,
        r.s,
        r.i,
        r.al,
        r.ekskul,
        r.poin,
        r.validasi,
        r.catatan,
      ]),
      styles: { fontSize: 8 },
    });

    const buf = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Rekap_WaliKelas_${classroom.name}.pdf"`,
      },
    });
  }

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Kelas ${classroom.name}`);
  ws.addRow([
    "No",
    "NIS",
    "Nama Siswa",
    "Hadir",
    "Sakit",
    "Izin",
    "Alpa",
    "Ekstrakurikuler & Predikat",
    "Poin Ketertiban",
    "Validasi Presensi Rapor",
    "Catatan Perkembangan Siswa (Rapor)",
  ]);
  rows.forEach((r) => {
    ws.addRow([r.no, r.nis, r.name, r.h, r.s, r.i, r.al, r.ekskul, r.poin, r.validasi, r.catatan]);
  });

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Rekap_WaliKelas_${classroom.name}.xlsx"`,
    },
  });
}
