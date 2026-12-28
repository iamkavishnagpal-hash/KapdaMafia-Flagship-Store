'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';

export default function BarcodeScannerModal({
  onDetected,
  onClose,
}: {
  onDetected: (code: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [manual, setManual] = useState('');
  const [status, setStatus] = useState('Starting camera…');

  useEffect(() => {
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setStatus('Camera unavailable in this browser. Type or scan with USB scanner below.');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
        if (!Detector) {
          setStatus('Camera active. Live BarcodeDetector API not supported here — type or use USB scanner.');
          return;
        }

        const detector = new Detector({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'qr_code'],
        });
        setStatus('Point camera at product barcode…');

        const tick = async () => {
          if (!active || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              onDetected(codes[0].rawValue);
              return;
            }
          } catch {}
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setStatus('Camera permission denied. Type or scan with USB barcode gun below.');
      }
    }

    start();
    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [onDetected]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#111114] border border-[#27272a] p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#232329] pb-2.5">
          <span className="font-bold text-white flex items-center gap-2 text-sm">
            <Camera className="h-4 w-4 text-[#dc2626]" /> Scan Product Barcode
          </span>
          <button onClick={onClose} className="text-[#a1a1aa] hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <video ref={videoRef} muted playsInline className="w-full h-52 bg-black object-cover border border-[#27272a]" />
        <p className="text-[#a1a1aa] text-center">{status}</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) onDetected(manual.trim());
          }}
          className="flex gap-2"
        >
          <input
            autoFocus
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="Or enter/scan barcode or SKU…"
            className="flex-1 bg-[#09090b] border border-[#27272a] px-3 py-2 text-white"
          />
          <button type="submit" className="px-4 py-2 bg-[#dc2626] text-white font-semibold cursor-pointer">
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
