import React from 'react';

export const SkeletonCockpit: React.FC = () => {
  return (
    <div
      data-testid="skeleton-cockpit"
      className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6"
      aria-label="Loading live SAST cockpit"
    >
      <div className="bento-glass skeleton-shimmer mb-5 h-16 rounded-[28px]" />
      <div className="bento-glass skeleton-shimmer mb-5 h-24 rounded-[28px]" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="bento-glass skeleton-shimmer h-36 rounded-[28px]" />
          <div className="bento-glass skeleton-shimmer h-80 rounded-[28px]" />
        </div>
        <div className="space-y-5 lg:col-span-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="bento-glass skeleton-shimmer h-28 rounded-[28px]" />
            <div className="bento-glass skeleton-shimmer h-28 rounded-[28px]" />
            <div className="bento-glass skeleton-shimmer h-28 rounded-[28px]" />
            <div className="bento-glass skeleton-shimmer h-28 rounded-[28px]" />
          </div>
          <div className="bento-glass skeleton-shimmer h-44 rounded-[28px]" />
        </div>
      </div>
    </div>
  );
};
