import React, { useEffect, useState } from 'react';
import { BRAND_INFO } from '../../data/residences';

export const LoadingScreen: React.FC = () => {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    return true;
  });
  const [progress, setProgress] = useState(14);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const step1 = window.setTimeout(() => setProgress(54), 160);
    const step2 = window.setTimeout(() => setProgress(88), 380);
    const step3 = window.setTimeout(() => setProgress(100), 560);
    const fadeTimer = window.setTimeout(() => setFading(true), 680);
    const hideTimer = window.setTimeout(() => setVisible(false), 960);
    return () => {
      window.clearTimeout(step1);
      window.clearTimeout(step2);
      window.clearTimeout(step3);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0A0B0E] px-6 text-center transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-live="polite"
    >
      <p className="font-mono text-[11px] tracking-[0.22em] text-[#D4AF37] uppercase">
        {BRAND_INFO.developer}
      </p>
      <h1 className="mt-2 font-serif text-4xl sm:text-5xl font-medium tracking-[0.14em] text-[#F5F5F0]">
        {BRAND_INFO.name}
      </h1>
      <p className="mt-2 text-xs text-[#B8B5AD]">{BRAND_INFO.tagline}</p>

      {/* Architectural progress bar */}
      <div className="mt-7 w-56 max-w-full">
        <div className="h-[2px] w-full overflow-hidden bg-white/10">
          <div
            className="h-full bg-[#D4AF37] transition-transform duration-300 ease-out origin-left"
            style={{ transform: `scaleX(${progress / 100})` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-[#B8B5AD] tabular-nums">
          <span>Preparing 3D Architecture</span>
          <span className="text-[#D4AF37]">{progress}%</span>
        </div>
      </div>
    </div>
  );
};
