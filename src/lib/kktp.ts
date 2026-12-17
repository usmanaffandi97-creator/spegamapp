export type KktpApproach = "RUBRIK" | "INTERVAL" | "SKALA";

export interface KktpConfig {
  approach?: string | null;
  kktpThreshold?: number | null;
  thresholdC?: number | null;
  thresholdB?: number | null;
  thresholdA?: number | null;
}

export interface KktpEvaluation {
  letter: "A" | "B" | "C" | "D" | "-";
  levelLabel: string;
  followUp: string;
  passed: boolean;
}

export function getKktpThresholds(cfg?: KktpConfig) {
  const kktp = Number(cfg?.kktpThreshold ?? cfg?.thresholdB ?? 75);
  const cMin = Number(cfg?.thresholdC ?? Math.max(0, kktp - 10));
  const bMin = kktp;
  const aMin = Number(cfg?.thresholdA ?? Math.min(100, kktp + 13));
  return { kktp, cMin, bMin, aMin };
}

export function evaluateKktp(
  score: number | null | undefined,
  cfg?: KktpConfig,
  isMakeUp?: boolean
): KktpEvaluation {
  if (isMakeUp || score === null || score === undefined || Number.isNaN(Number(score))) {
    return {
      letter: "-",
      levelLabel: "Susulan",
      followUp: "Menunggu nilai susulan (tidak hadir saat asesmen).",
      passed: false,
    };
  }

  const raw = Number(score);
  const approach = (cfg?.approach || "RUBRIK").toUpperCase() as KktpApproach;
  const { kktp, cMin, aMin } = getKktpThresholds(cfg);

  if (approach === "SKALA") {
    // Mendukung input skala 1-4 langsung maupun 0-100
    const scaleVal = raw <= 4 ? raw : raw >= aMin ? 4 : raw >= kktp ? 3 : raw >= cMin ? 2 : 1;
    if (scaleVal >= 3.5) {
      return {
        letter: "A",
        levelLabel: "Skala 4 (Sangat Baik)",
        followUp: "Pengayaan materi lanjutan.",
        passed: true,
      };
    }
    if (scaleVal >= 2.5) {
      return {
        letter: "B",
        levelLabel: "Skala 3 (Baik / Tuntas)",
        followUp: "Tuntas sesuai KKTP.",
        passed: true,
      };
    }
    if (scaleVal >= 1.5) {
      return {
        letter: "C",
        levelLabel: "Skala 2 (Cukup)",
        followUp: "Pendampingan parsial pada indikator belum tuntas.",
        passed: false,
      };
    }
    return {
      letter: "D",
      levelLabel: "Skala 1 (Perlu Bimbingan)",
      followUp: "Bimbingan intensif dan remedial.",
      passed: false,
    };
  }

  if (approach === "INTERVAL") {
    if (raw >= aMin) {
      return {
        letter: "A",
        levelLabel: "Tuntas (Pengayaan)",
        followUp: "Sudah mencapai ketuntasan; diberikan pengayaan.",
        passed: true,
      };
    }
    if (raw >= kktp) {
      return {
        letter: "B",
        levelLabel: "Tuntas (Bebas Remedial)",
        followUp: "Sudah mencapai ketuntasan; tidak perlu remedial.",
        passed: true,
      };
    }
    if (raw >= cMin) {
      return {
        letter: "C",
        levelLabel: "Remedial Parsial",
        followUp: "Remedial pada bagian materi yang belum dikuasai.",
        passed: false,
      };
    }
    return {
      letter: "D",
      levelLabel: "Remedial Total",
      followUp: "Remedial menyeluruh di seluruh bagian topik.",
      passed: false,
    };
  }

  // Default: RUBRIK
  if (raw >= aMin) {
    return {
      letter: "A",
      levelLabel: "Sangat Baik",
      followUp: "Capaian sangat baik; lanjutkan ke tantangan berikutnya.",
      passed: true,
    };
  }
  if (raw >= kktp) {
    return {
      letter: "B",
      levelLabel: "Baik / Tuntas",
      followUp: "Tuntas KKTP; pertahankan capaian.",
      passed: true,
    };
  }
  if (raw >= cMin) {
    return {
      letter: "C",
      levelLabel: "Cukup",
      followUp: "Perlu latihan tambahan pada bagian tertentu.",
      passed: false,
    };
  }
  return {
    letter: "D",
    levelLabel: "Perlu Bimbingan",
    followUp: "Memerlukan bimbingan khusus dan remedial.",
    passed: false,
  };
}
