"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

function playBeep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1046, ctx.currentTime);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Ignore audio context errors
  }
}

export function QrScannerModal({
  open,
  continuous = false,
  onClose,
  onScan,
}: {
  open: boolean;
  continuous?: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}) {
  const [flash, setFlash] = useState(false);
  const [err, setErr] = useState("");
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });

  useEffect(() => {
    if (!open) return;
    let scanner: any = null;
    let cancelled = false;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        scanner = new Html5Qrcode("qr-reader-container");
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText: string) => {
            const now = Date.now();
            if (
              lastScannedRef.current.code === decodedText &&
              now - lastScannedRef.current.time < 2000
            ) {
              return;
            }
            lastScannedRef.current = { code: decodedText, time: now };
            playBeep();
            setFlash(true);
            setTimeout(() => setFlash(false), 450);
            onScan(decodedText);
            if (!continuous) {
              onClose();
            }
          },
          () => {}
        );
      } catch {
        setErr("Kamera tidak tersedia atau izin kamera ditolak. Gunakan input kode QR manual.");
      }
    }

    start();

    return () => {
      cancelled = true;
      if (scanner) {
        scanner.stop().catch(() => {});
      }
    };
  }, [open, continuous]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div
        className={`bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border-4 transition ${
          flash ? "border-emerald-500 bg-emerald-50" : "border-white"
        }`}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <Camera className="h-5 w-5 text-emerald-600" />
            {continuous ? "Scan QR Beruntun (Kamera Aktif)" : "Scan QR Kartu Siswa"}
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          id="qr-reader-container"
          className="w-full rounded-xl overflow-hidden bg-slate-950 min-h-[240px]"
        />

        {err && <p className="text-xs text-rose-600 mt-2">{err}</p>}
        <p className="text-xs text-slate-500 mt-3 text-center">
          Arahkan kamera ke QR Kartu Pelajar. Bunyi <b>Beep</b> & kilatan hijau menandakan QR terbaca.
        </p>
      </div>
    </div>
  );
}
