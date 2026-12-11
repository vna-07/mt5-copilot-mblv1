import React, { useState } from 'react';
import { Building2, ChevronRight, ShieldCheck, X } from 'lucide-react';
import { SYMBOL_SPECS } from '../engine/tradeCalculator';
import type { ConcreteSymbol } from '../engine/sastSession';

interface BrokerAdvisorCardProps {
  activeSymbol: ConcreteSymbol;
}

export const BrokerAdvisorCard: React.FC<BrokerAdvisorCardProps> = ({ activeSymbol }) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const spec = SYMBOL_SPECS[activeSymbol];
  const isSynthetic = spec.category === 'synthetic';

  return (
    <>
      <section
        data-testid="broker-advisor-card"
        className="bento-glass rounded-[28px] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="pill-glass flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#F9A8D4]">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#B8A4B3]">
                MT5 Broker Server for {spec.displayName}
              </p>
              <h3 className="mt-0.5 text-sm font-semibold text-[#FFF9FC] sm:text-base">
                {isSynthetic
                  ? 'Open Deriv (Deriv-Server / Deriv-Demo)'
                  : 'Open FSCA-Regulated SA Broker (Exness, HFM, or XM)'}
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#B8A4B3]">
                {isSynthetic
                  ? '24/7 Weekend & Dead-Zone Synthetics only stream on Deriv MT5 servers with constant spreads.'
                  : 'Weekday Forex, Gold, and US100 run cleanly on FSCA-regulated SA brokers with ZAR/USD funding.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="pill-glass flex min-h-[48px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[#FBCFE8] transition-colors hover:bg-[#F9A8D4]/15 whitespace-nowrap shrink-0"
          >
            <span>Compare Brokers</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="MT5 Broker Advisor Guide"
        >
          <div
            data-testid="broker-advisor-sheet"
            className="bento-glass max-h-[86vh] w-full max-w-lg overflow-y-auto rounded-t-[28px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-7"
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-[#FFF9FC]">
                  Which Broker Server to Open in MT5
                </h2>
                <p className="mt-1 text-xs text-[#B8A4B3]">
                  Match your MT5 Mobile server to the active asset window
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close Broker Advisor"
                className="pill-glass flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[#B8A4B3] hover:text-[#FFF9FC]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-3.5 text-sm">
              <div
                className={`rounded-[22px] border p-4 ${
                  isSynthetic
                    ? 'border-[#F9A8D4]/50 bg-[#F9A8D4]/10'
                    : 'border-[rgba(251,207,232,0.14)] bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#FFF9FC]">
                    Deriv (Deriv-Server / Deriv-Demo)
                  </span>
                  {isSynthetic && (
                    <span className="font-mono text-xs font-semibold text-[#F9A8D4]">
                      Active Now
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#B8A4B3]">
                  Best for <strong className="text-[#FFF9FC]">24/7 Weekend &amp; Dead-Zone Synthetics</strong>:{' '}
                  <span className="font-mono text-[#FBCFE8]">Step Index</span>,{' '}
                  <span className="font-mono text-[#FBCFE8]">Volatility 25 (1s)</span>, and{' '}
                  <span className="font-mono text-[#FBCFE8]">Volatility 10 (1s)</span>. Runs continuously with zero weekend gaps.
                </p>
              </div>

              <div
                className={`rounded-[22px] border p-4 ${
                  !isSynthetic
                    ? 'border-[#F9A8D4]/50 bg-[#F9A8D4]/10'
                    : 'border-[rgba(251,207,232,0.14)] bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#FFF9FC]">
                    FSCA-Regulated SA Brokers (Exness, HFM, XM)
                  </span>
                  {!isSynthetic && (
                    <span className="font-mono text-xs font-semibold text-[#F9A8D4]">
                      Active Now
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#B8A4B3]">
                  Best for <strong className="text-[#FFF9FC]">Weekday London &amp; NY Sessions</strong>:{' '}
                  <span className="font-mono text-[#FBCFE8]">EUR/USD</span>,{' '}
                  <span className="font-mono text-[#FBCFE8]">GBP/USD</span>,{' '}
                  <span className="font-mono text-[#FBCFE8]">XAU/USD (Gold)</span>, and{' '}
                  <span className="font-mono text-[#FBCFE8]">US100</span>. Look for FSCA oversight and local ZAR/USD deposit rails.
                </p>
              </div>

              <div className="flex items-start gap-2.5 rounded-[20px] border border-[rgba(251,207,232,0.14)] bg-black/30 p-3.5 text-xs text-[#B8A4B3]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F9A8D4]" aria-hidden="true" />
                <span>
                  Always start on a <strong className="text-[#FFF9FC]">Demo</strong> server when learning new taps before switching to your live account.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="pill-glass mt-5 flex min-h-[48px] w-full items-center justify-center rounded-full text-sm font-semibold text-[#FFF9FC] hover:bg-[#F9A8D4]/15"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
