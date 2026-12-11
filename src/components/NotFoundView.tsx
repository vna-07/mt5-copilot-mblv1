import React from 'react';
import { Compass } from 'lucide-react';

interface NotFoundViewProps {
  onRecover: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ onRecover }) => {
  return (
    <div
      data-testid="not-found-view"
      className="flex min-h-[70vh] w-full items-center justify-center px-4 py-10"
    >
      <div className="bento-glass w-full max-w-md rounded-[28px] p-8 text-center">
        <div className="pill-glass mx-auto flex h-14 w-14 items-center justify-center rounded-full text-[#F9A8D4]">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-5 font-mono text-xs tracking-wider text-[#B8A4B3]">404 · OFF THE CHART</p>
        <h2 className="mt-2 text-2xl font-semibold text-[#FFF9FC] [text-wrap:balance]">
          This route isn&apos;t on your trading plan
        </h2>
        <p className="mt-2.5 text-sm leading-relaxed text-[#B8A4B3]">
          No worries—your risk calculator and SAST session clock are safe. Jump straight back to the live cockpit.
        </p>
        <button
          type="button"
          onClick={onRecover}
          className="pill-glass mt-6 flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#F9A8D4]/18 px-6 py-3 text-sm font-semibold text-[#FFF9FC] transition-transform hover:bg-[#F9A8D4]/28 active:scale-[0.98]"
        >
          Return to Live Cockpit
        </button>
      </div>
    </div>
  );
};
