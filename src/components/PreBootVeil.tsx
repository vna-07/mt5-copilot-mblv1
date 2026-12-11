import React, { useEffect, useState } from 'react';

interface PreBootVeilProps {
  onComplete: () => void;
}

export const PreBootVeil: React.FC<PreBootVeilProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 380;
    let rafId = 0;
    let doneTimer: ReturnType<typeof setTimeout> | undefined;

    const step = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const pct = Math.max(0, Math.min(100, Math.round((elapsed / duration) * 100)));
      setProgress(pct);
      if (elapsed < duration) {
        rafId = requestAnimationFrame(step);
      } else {
        doneTimer = setTimeout(onComplete, 40);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      if (doneTimer) clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <div
      data-testid="preboot-veil"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0810] px-6"
    >
      <div className="bento-glass relative flex flex-col items-center rounded-[28px] px-10 py-10 text-center">
        <div className="relative flex h-32 w-32 items-center justify-center">
          <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
            <defs>
              <linearGradient id="silkChampagneRing" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F9A8D4" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>
            </defs>
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="rgba(251, 207, 232, 0.16)"
              strokeWidth="4"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="url(#silkChampagneRing)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 40ms linear' }}
            />
          </svg>
          <span className="absolute font-sans text-3xl font-semibold tracking-tight text-[#FFF9FC]">
            M
          </span>
        </div>

        <p className="mt-5 text-base font-semibold tracking-tight text-[#FFF9FC]">
          M · SAST Co-Pilot
        </p>
        <p className="mt-1.5 text-sm text-[#B8A4B3]">
          Syncing Johannesburg session windows
        </p>
        <span className="mt-3 font-mono text-xs tabular-nums text-[#FBCFE8]">
          {progress}%
        </span>
      </div>
    </div>
  );
};
