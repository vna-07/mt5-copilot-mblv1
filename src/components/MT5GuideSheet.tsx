import React, { useState } from 'react';
import { Search, Smartphone, X } from 'lucide-react';
import { SYMBOL_SPECS } from '../engine/tradeCalculator';
import type { ConcreteSymbol } from '../engine/sastSession';

interface MT5GuideSheetProps {
  open: boolean;
  activeSymbol: ConcreteSymbol;
  orderMode: 'single' | 'split';
  onClose: () => void;
}

export const MT5GuideSheet: React.FC<MT5GuideSheetProps> = ({
  open,
  activeSymbol,
  orderMode,
  onClose,
}) => {
  const [tab, setTab] = useState<'orders' | 'symbols'>('orders');
  if (!open) return null;

  const spec = SYMBOL_SPECS[activeSymbol];
  const isSynthetic = spec.category === 'synthetic';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="MT5 Mobile Step-by-Step Guide"
    >
      <div
        data-testid="mt5-guide-sheet"
        className="bento-glass max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-[28px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[28px] sm:p-7"
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#FFF9FC] sm:text-xl">
              MT5 Mobile Step-by-Step Guide
            </h2>
            <p className="mt-1 text-sm text-[#B8A4B3]">
              Exact phone taps for <span className="text-[#FFF9FC]">{spec.displayName}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close MT5 Guide"
            className="pill-glass flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[#B8A4B3] transition-colors hover:text-[#FFF9FC] focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="MT5 Guide Tabs"
          className="mt-5 grid grid-cols-2 gap-2 rounded-full border border-[rgba(251,207,232,0.16)] bg-black/35 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'orders'}
            onClick={() => setTab('orders')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold transition-colors sm:text-sm ${
              tab === 'orders'
                ? 'bg-[#F9A8D4]/22 text-[#FFF9FC]'
                : 'text-[#B8A4B3] hover:text-[#FFF9FC]'
            }`}
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            <span>5-Step Order Taps</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'symbols'}
            onClick={() => setTab('symbols')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold transition-colors sm:text-sm ${
              tab === 'symbols'
                ? 'bg-[#F9A8D4]/22 text-[#FFF9FC]'
                : 'text-[#B8A4B3] hover:text-[#FFF9FC]'
            }`}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>Add Hidden Symbols</span>
          </button>
        </div>

        {tab === 'orders' ? (
          <div className="mt-5 space-y-3 text-sm leading-relaxed text-[#FFF9FC]">
            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">
                1. Verify Broker Server ({isSynthetic ? 'Deriv' : 'FSCA SA Broker'})
              </p>
              <p className="mt-1 text-xs text-[#B8A4B3] sm:text-sm">
                Open MT5 → tap <strong className="text-[#FFF9FC]">Quotes</strong> (bottom-left) → tap{' '}
                <strong className="text-[#FFF9FC]">+</strong> (top-right) if {spec.mt5SampleName} isn&apos;t listed yet.
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">
                2. New Order → Market Execution → Paste Volume
              </p>
              <p className="mt-1 text-xs text-[#B8A4B3] sm:text-sm">
                Tap <strong className="text-[#FFF9FC]">{spec.mt5SampleName}</strong> →{' '}
                <strong className="text-[#FFF9FC]">New Order</strong> → keep{' '}
                <strong className="text-[#FFF9FC]">Market Execution</strong> → paste your Lot Size into{' '}
                <strong className="text-[#FFF9FC]">Volume</strong>.
                {orderMode === 'split'
                  ? ' (Split mode: place Order 1 with TP1, then repeat for Order 2 with TP2.)'
                  : ''}
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">
                3. Paste SL &amp; TP → Execute
              </p>
              <p className="mt-1 text-xs text-[#B8A4B3] sm:text-sm">
                Paste Stop-Loss into the red-underlined <strong className="text-[#FB7185]">SL</strong> box and Take-Profit into the green-underlined{' '}
                <strong className="text-[#10B981]">TP</strong> box, then tap{' '}
                <strong className="text-[#10B981]">Buy by Market</strong> or{' '}
                <strong className="text-[#FB7185]">Sell by Market</strong>.
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">
                4. Watch Calmly &amp; Pull Out Profits (Trade Tab)
              </p>
              <p className="mt-1 text-xs text-[#B8A4B3] sm:text-sm">
                Open <strong className="text-[#FFF9FC]">Trade</strong> → <strong className="text-[#FFF9FC]">Chart</strong> to watch price stay between red SL and green TP. When TP1 hits, long-press the position →{' '}
                <strong className="text-[#FFF9FC]">Modify Position</strong> (move SL to Entry) or{' '}
                <strong className="text-[#FFF9FC]">Close Position</strong> →{' '}
                <strong className="text-[#FFF9FC]">Close with Profit</strong>.
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-black/30 p-3.5 text-xs text-[#B8A4B3]">
              <strong className="text-[#FFF9FC]">Broker Suffix Tip:</strong> Brokers often append endings like{' '}
              <span className="font-mono text-[#FBCFE8]">XAUUSD.m</span>,{' '}
              <span className="font-mono text-[#FBCFE8]">EURUSD+</span>, or{' '}
              <span className="font-mono text-[#FBCFE8]">Volatility 25 (1s) Index</span>.
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3.5 text-sm leading-relaxed text-[#FFF9FC]">
            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">1. Open Quotes &amp; Tap the + Button</p>
              <p className="mt-1 text-[#B8A4B3]">
                Tap the <strong className="text-[#FFF9FC]">Quotes</strong> tab (bottom-left of MT5), then tap{' '}
                <strong className="text-[#FFF9FC]">+</strong> in the top-right corner.
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">2. Search or Browse Folder Path</p>
              <p className="mt-1 text-[#B8A4B3]">
                Search by name or open its folder path:
              </p>
              <p className="mt-2 rounded-xl bg-black/40 px-3 py-2 font-mono text-xs text-[#FFF9FC]">
                {spec.mt5SearchHint}
              </p>
            </div>

            <div className="rounded-2xl border border-[rgba(251,207,232,0.14)] bg-white/[0.03] p-4">
              <p className="font-semibold text-[#FBCFE8]">3. Tap Once to Add to Quotes</p>
              <p className="mt-1 text-[#B8A4B3]">
                Tap the symbol once and press <strong className="text-[#FFF9FC]">Done</strong>. Pick the active symbol with moving bid/ask prices if your broker uses suffixes like{' '}
                <span className="font-mono text-[#FBCFE8]">.m</span>,{' '}
                <span className="font-mono text-[#FBCFE8]">+</span>, or{' '}
                <span className="font-mono text-[#FBCFE8]">Index</span>.
              </p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="pill-glass mt-6 flex min-h-[48px] w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-[#FFF9FC] transition-colors hover:bg-[#F9A8D4]/15"
        >
          Got It, Back to Signal
        </button>
      </div>
    </div>
  );
};
