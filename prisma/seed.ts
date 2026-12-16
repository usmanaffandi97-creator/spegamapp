import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Mengisi data awal SMP/MTs Terpadu...");

  await prisma.announcementRead.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.notificationItem.deleteMany();
  await prisma.graduationSkl.deleteMany();
  await prisma.counselingSession.deleteMany();
  await prisma.tatibReferral.deleteMany();
  await prisma.violationRecord.deleteMany();
  await prisma.violationCatalog.deleteMany();
  await prisma.dispensasiLomba.deleteMany();
  await prisma.extracurricularInfoBoard.deleteMany();
  await prisma.achievementStudent.deleteMany();
  await prisma.extracurricularAchievement.deleteMany();
  await prisma.extracurricularAttendance.deleteMany();
  await prisma.extracurricularSession.deleteMany();
  await prisma.extracurricularMember.deleteMany();
  await prisma.extracurricular.deleteMany();
  await prisma.attitudeScore.deleteMany();
  await prisma.studentScore.deleteMany();
  await prisma.assessmentTopic.deleteMany();
  await prisma.habit7WeeklyNote.deleteMany();
  await prisma.habit7Log.deleteMany();
  await prisma.earlyLeaveRecord.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.kbmJournal4F.deleteMany();
  await prisma.teachingAssignment.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.student.deleteMany();
  await prisma.classroom.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.user.deleteMany();
  await prisma.schoolSettings.deleteMany();

  const hashedDefault = await bcrypt.hash("123456", 10);
  const today = new Date().toISOString().slice(0, 10);

  await prisma.schoolSettings.create({
    data: {
      id: "default",
      schoolName: "SMP Negeri 1 Terpadu",
      npsn: "20500001",
      address: "Jl. Pendidikan No. 1, Kota",
      principalName: "Drs. H. Hendra Kusuma, M.Pd.",
      principalNip: "197001011995031001",
      academicYear: "2026/2027",
      semester: "GANJIL",
      maxEkskulChoice: 2,
      tatibWarnThreshold: 80,
      tatibCriticalThreshold: 50,
      sklOpenFrom: "2026-06-01T08:00",
      sklOpenUntil: "2027-12-31T23:59",
      ekskulOpenFrom: "2026-01-01",
      ekskulOpenUntil: "2027-12-31",
    },
  });

  // Users
  const adminUser = await prisma.user.create({
    data: {
      username: "admin",
      password: hashedDefault,
      fullName: "Admin Operator Sekolah",
      mustChangePassword: false,
      roles: { create: [{ role: "ADMIN" }] },
    },
  });

  const kepsekUser = await prisma.user.create({
    data: {
      username: "kepsek",
      password: hashedDefault,
      fullName: "Drs. H. Hendra Kusuma, M.Pd.",
      mustChangePassword: false,
      roles: { create: [{ role: "KEPALA_SEKOLAH" }] },
    },
  });

  const guru1User = await prisma.user.create({
    data: {
      username: "guru1",
      password: hashedDefault,
      fullName: "Budi Santoso, S.Pd.",
      mustChangePassword: false,
      roles: {
        create: [
          { role: "GURU_MAPEL" },
          { role: "WALI_KELAS" },
          { role: "GURU_WALI" },
          { role: "KOORDINATOR_EKSKUL" },
        ],
      },
    },
  });

  const bkUser = await prisma.user.create({
    data: {
      username: "bk",
      password: hashedDefault,
      fullName: "Siti Rahayu, S.Psi.",
      mustChangePassword: false,
      roles: {
        create: [{ role: "GURU_BK" }, { role: "PETUGAS_TATIB" }],
      },
    },
  });

  const pelatihUser = await prisma.user.create({
    data: {
      username: "pelatih",
      password: hashedDefault,
      fullName: "Andi Wijaya, S.Pd.",
      mustChangePassword: false,
      roles: {
        create: [{ role: "PELATIH_EKSKUL" }, { role: "GURU_MAPEL" }],
      },
    },
  });

  const t1 = await prisma.teacher.create({
    data: {
      userId: guru1User.id,
      nip: "198501012010011001",
      name: guru1User.fullName,
      phone: "081234567890",
    },
  });

  const tBk = await prisma.teacher.create({
    data: {
      userId: bkUser.id,
      nip: "198803122014022003",
      name: bkUser.fullName,
      phone: "081234567891",
    },
  });

  const tPelatih = await prisma.teacher.create({
    data: {
      userId: pelatihUser.id,
      nip: "199007152019031004",
      name: pelatihUser.fullName,
      phone: "081234567892",
    },
  });

  // Classrooms 7A, 8A, 9A
  const class7A = await prisma.classroom.create({
    data: { name: "7A", gradeLevel: "7", homeroomTeacherId: tPelatih.id },
  });
  const class8A = await prisma.classroom.create({
    data: { name: "8A", gradeLevel: "8" },
  });
  const class9A = await prisma.classroom.create({
    data: { name: "9A", gradeLevel: "9", homeroomTeacherId: t1.id },
  });

  // Students
  const stSeeds = [
    {
      username: "siswa1",
      name: "Ahmad Fauzi",
      nis: "24001",
      nisn: "0091234001",
      gender: "L",
      parentName: "Bpk. Ridwan",
      parentPhone: "081311112222",
      qrToken: "QR-SISWA-001",
      classroomId: class9A.id,
      guruWaliId: t1.id,
      creditPoints: 100,
    },
    {
      username: "siswa2",
      name: "Aisyah Putri",
      nis: "24002",
      nisn: "0091234002",
      gender: "P",
      parentName: "Ibu Hartini",
      parentPhone: "081311112223",
      qrToken: "QR-SISWA-002",
      classroomId: class9A.id,
      guruWaliId: t1.id,
      creditPoints: 105,
    },
    {
      username: "siswa3",
      name: "Bima Pratama",
      nis: "24003",
      nisn: "0091234003",
      gender: "L",
      parentName: "Bpk. Suryo",
      parentPhone: "081311112224",
      qrToken: "QR-SISWA-003",
      classroomId: class9A.id,
      guruWaliId: t1.id,
      creditPoints: 75,
    },
    {
      username: "siswa4",
      name: "Citra Lestari",
      nis: "26001",
      nisn: "0111234004",
      gender: "P",
      parentName: "Ibu Dewi",
      parentPhone: "081311112225",
      qrToken: "QR-SISWA-004",
      classroomId: class7A.id,
      guruWaliId: t1.id,
      creditPoints: 100,
    },
  ];

  const students = [];
  for (const s of stSeeds) {
    const u = await prisma.user.create({
      data: {
        username: s.username,
        password: hashedDefault,
        fullName: s.name,
        mustChangePassword: false,
        roles: { create: [{ role: "SISWA" }] },
      },
    });
    const st = await prisma.student.create({
      data: {
        userId: u.id,
        nis: s.nis,
        nisn: s.nisn,
        name: s.name,
        gender: s.gender,
        parentName: s.parentName,
        parentPhone: s.parentPhone,
        parentPin: "1234",
        creditPoints: s.creditPoints,
        qrToken: s.qrToken,
        classroomId: s.classroomId,
        guruWaliId: s.guruWaliId,
      },
    });
    students.push(st);
  }

  // Subjects & Assignments
  const mat = await prisma.subject.create({ data: { code: "MAT", name: "Matematika", kkm: 75 } });
  const bind = await prisma.subject.create({ data: { code: "BIND", name: "Bahasa Indonesia", kkm: 75 } });
  const pjok = await prisma.subject.create({ data: { code: "PJOK", name: "PJOK", kkm: 75 } });

  const taMat9A = await prisma.teachingAssignment.create({
    data: { teacherId: t1.id, subjectId: mat.id, classroomId: class9A.id },
  });
  await prisma.teachingAssignment.create({
    data: { teacherId: tPelatih.id, subjectId: pjok.id, classroomId: class7A.id },
  });

  // Jurnal 4F harian (1x per hari mengajar)
  await prisma.kbmJournal4F.create({
    data: {
      teacherId: t1.id,
      date: today,
      classesSummary: "9A (Matematika JP 1-2)",
      facts: "Siswa mengerjakan latihan persamaan kuadrat secara berkelompok.",
      feelings: "Suasana kelas kondusif dan siswa antusias berdiskusi.",
      findings: "Beberapa siswa masih perlu pendampingan operasi tanda negatif.",
      future: "Memberikan latihan penguatan 5 soal di awal pertemuan berikutnya.",
    },
  });

  // Assessment & Scores
  const topic1 = await prisma.assessmentTopic.create({
    data: {
      teachingAssignmentId: taMat9A.id,
      title: "UH 1 - Persamaan Kuadrat",
      category: "FORMATIF",
      date: today,
      isPublished: true,
    },
  });
  await prisma.studentScore.createMany({
    data: [
      { topicId: topic1.id, studentId: students[0].id, score: 92, predicate: "Sangat Baik", rubricNote: "Runtut & tepat." },
      { topicId: topic1.id, studentId: students[1].id, score: 86, predicate: "Baik", rubricNote: "Memahami konsep." },
      { topicId: topic1.id, studentId: students[2].id, score: 68, predicate: "Perlu Bimbingan", rubricNote: "Perlu remedial pemfaktoran." },
    ],
  });

  // Extracurriculars
  const pramuka = await prisma.extracurricular.create({
    data: {
      name: "Pramuka",
      scheduleDay: "Jumat",
      scheduleTime: "14:30 - 16:30",
      location: "Lapangan Utama",
      description: "Kegiatan kepanduan wajib Kelas 7 untuk melatih kemandirian & kepemimpinan.",
      maxQuota: 100,
      isMandatory: true,
      mandatoryGrade: "7",
      coachId: tPelatih.id,
    },
  });

  const futsal = await prisma.extracurricular.create({
    data: {
      name: "Futsal",
      scheduleDay: "Sabtu",
      scheduleTime: "08:00 - 10:00",
      location: "Lapangan Futsal",
      description: "Latihan teknik dasar, fisik, dan persiapan turnamen antar-SMP.",
      requirements: "Wajib membawa sepatu olahraga dan air minum sendiri.",
      maxQuota: 25,
      registrationType: "LANGSUNG",
      coachId: tPelatih.id,
    },
  });

  const paskibra = await prisma.extracurricular.create({
    data: {
      name: "Paskibra",
      scheduleDay: "Rabu",
      scheduleTime: "15:00 - 17:00",
      location: "Halaman Upacara",
      description: "Pasukan pengibar bendera sekolah.",
      requirements: "Siap mengikuti latihan PBB rutin setiap Rabu.",
      maxQuota: 20,
      registrationType: "SELEKSI",
      coachId: tPelatih.id,
    },
  });

  await prisma.extracurricularMember.createMany({
    data: [
      { extracurricularId: pramuka.id, studentId: students[3].id, status: "AKTIF" },
      { extracurricularId: futsal.id, studentId: students[0].id, status: "AKTIF" },
      { extracurricularId: futsal.id, studentId: students[2].id, status: "AKTIF" },
      { extracurricularId: paskibra.id, studentId: students[1].id, status: "AKTIF" },
    ],
  });

  await prisma.extracurricularInfoBoard.create({
    data: {
      extracurricularId: futsal.id,
      title: "Info Latihan Sabtu Ini",
      content: "Harap bawa kaos olahraga ganti dan botol minum masing-masing.",
    },
  });

  // Violation Catalog & Records
  await prisma.violationCatalog.createMany({
    data: [
      { type: "PELANGGARAN", title: "Terlambat masuk gerbang", points: 5, category: "RINGAN" },
      { type: "PELANGGARAN", title: "Atribut seragam tidak lengkap", points: 5, category: "RINGAN" },
      { type: "PELANGGARAN", title: "Membawa/menggunakan HP saat KBM", points: 15, category: "SEDANG" },
      { type: "PELANGGARAN", title: "Membolos jam pelajaran", points: 25, category: "BERAT" },
      { type: "KEBAIKAN", title: "Juara lomba mewakili sekolah", points: 15, category: "PRESTASI" },
      { type: "KEBAIKAN", title: "Membantu ketertiban / piket teladan", points: 5, category: "PRESTASI" },
    ],
  });

  await prisma.violationRecord.createMany({
    data: [
      {
        studentId: students[2].id,
        date: today,
        type: "PELANGGARAN",
        category: "RINGAN",
        title: "Terlambat masuk gerbang",
        pointsDelta: -5,
        reportedBy: tBk.name,
        method: "QR_SCAN",
        status: "PROSES",
      },
      {
        studentId: students[1].id,
        date: today,
        type: "KEBAIKAN",
        category: "PRESTASI",
        title: "Juara lomba mewakili sekolah",
        pointsDelta: 5,
        reportedBy: tBk.name,
        method: "MANUAL",
        status: "SELESAI",
      },
    ],
  });

  // Habit 7
  await prisma.habit7Log.create({
    data: {
      studentId: students[0].id,
      date: today,
      bangunPagi: true,
      beribadah: true,
      berolahraga: true,
      makanSehat: true,
      gemarBelajar: true,
      bermasyarakat: true,
      tidurCepat: true,
      notes: "Shalat subuh, lari pagi, dan belajar Matematika.",
      parentVerified: true,
      teacherFeedback: "Luar biasa, pertahankan konsistensi 7/7!",
    },
  });

  // SKL (status only, no score)
  await prisma.graduationSkl.create({
    data: {
      studentId: students[0].id,
      letterNumber: "421.3/105/SKL/2026",
      status: "LULUS",
      releasedDate: today,
    },
  });

  // Sample Pending Items for BK, Koordinator, & Tatib
  await prisma.counselingSession.create({
    data: {
      studentId: students[0].id,
      date: today,
      topic: "Konsultasi Persiapan Lomba & Pemilihan SMA",
      summary: "Siswa mengajukan konsultasi mandiri.",
      requestType: "MANDIRI",
      status: "DIAJUKAN",
      isConfidential: true,
    },
  });

  await prisma.extracurricularAchievement.create({
    data: {
      extracurricularId: futsal.id,
      title: "Turnamen Futsal Pelajar SMP Se-Kota",
      level: "Kota",
      rank: "Juara 2",
      date: today,
      approvalStatus: "PENDING",
      students: { create: [{ studentId: students[0].id }, { studentId: students[2].id }] },
    },
  });

  await prisma.dispensasiLomba.create({
    data: {
      extracurricularId: futsal.id,
      eventName: "Babak Penyisihan Liga Futsal Pelajar",
      startDate: today,
      endDate: today,
      studentIds: JSON.stringify([students[0].id]),
      status: "PENDING",
    },
  });

  await prisma.tatibReferral.create({
    data: {
      studentId: students[2].id,
      reportedBy: t1.name,
      description: "Tidak membawa buku paket saat jam pelajaran berlangsung",
      status: "MENUNGGU",
    },
  });

  // Announcements
  await prisma.announcement.createMany({
    data: [
      {
        title: "Selamat Datang di Aplikasi Sekolah Terpadu SMP/MTs",
        content:
          "Siswa dan Orang Tua dapat memantau presensi, nilai yang telah diterbitkan, 7 Kebiasaan Anak Hebat, Ekskul, serta Buku Saku secara langsung.",
        category: "UMUM",
        targetAudience: "SEMUA",
        authorName: adminUser.fullName,
      },
      {
        title: "Pengumuman Kelulusan Kelas 9",
        content: "Siswa Kelas 9 dapat mengecek status kelulusan dan mencetak SKL selama periode buka pengumuman.",
        category: "KELULUSAN",
        targetAudience: "KELAS_9",
        authorName: kepsekUser.fullName,
      },
    ],
  });

  console.log("Seed data SMP/MTs berhasil!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
