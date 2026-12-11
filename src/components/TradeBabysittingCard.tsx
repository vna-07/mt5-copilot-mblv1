import React from 'react';
import { CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { formatPrice, SYMBOL_SPECS } from '../engine/tradeCalculator';
import type { SignalSetup } from '../engine/tradeCalculator';
import type { TradeOutcome } from '../engine/disciplineTracker';

interface TradeBabysittingCardProps {
  setup: SignalSetup;
  inTrade: boolean;
  tp1Hit: boolean;
  offlineFrozen: boolean;
  acknowledging: boolean;
  onEnterTrade: () => void;
  onSimulateTp1Hit: () => void;
  onCompleteTrade: (outcome: TradeOutcome) => void;
}

export const TradeBabysittingCard: React.FC<TradeBabysittingCardProps> = ({
  setup,
  inTrade,
  tp1Hit,
  offlineFrozen,
  acknowledging,
  onEnterTrade,
  onSimulateTp1Hit,
  onCompleteTrade,
}) => {
  const spec = SYMBOL_SPECS[setup.symbol];
  const entryStr = formatPrice(setup.entry, spec.decimals);

  if (!inTrade) {
    return (
      <button
        type="button"
        disabled={offlineFrozen || acknowledging}
        onClick={onEnterTrade}
        className="pill-glass flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-full bg-[#10B981]/18 px-6 py-3.5 text-base font-semibold text-[#10B981] transition-transform duration-150 hover:bg-[#10B981]/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
      >
        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        <span>{acknowledging ? 'Connecting monitor...' : "I'm In the Trade ✓"}</span>
      </button>
    );
  }

  return (
    <div
      data-testid="trade-babysitting-card"
      className="bento-glass rounded-[28px] border-[#F9A8D4]/35 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#F9A8D4]" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[#FFF9FC]">
            Live Trade Babysitting Active
          </h3>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#B8A4B3]">
          Entry {entryStr}
        </span>
      </div>

      {tp1Hit ? (
        <div
          data-testid="tp1-breakeven-alert"
          role="status"
          className="mt-4 rounded-[20px] border border-[#10B981]/35 bg-[#10B981]/12 p-4"
        >
          <p className="text-sm font-semibold text-[#10B981]">
            TP1 Hit! Move your MT5 Stop-Loss to Entry or Pull Out Gains ✓
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#FFF9FC]">
            Open MT5 <strong>Trade</strong> tab → long-press your {spec.displayName} position → tap{' '}
            <strong>Modify Position</strong> to set SL to{' '}
            <span className="font-mono font-semibold text-[#FBCFE8]">{entryStr}</span>, or tap{' '}
            <strong>Close Position</strong> → <strong>Close with Profit</strong>.
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-[#B8A4B3]">
          Watching live ticks around <span className="font-mono text-[#FFF9FC]">{entryStr}</span>.
          Stay calm while candles fluctuate between SL and TP—when TP1 hits, you&apos;ll get a breakeven prompt.
        </p>
      )}

      <div className="mt-4 space-y-2.5">
        {!tp1Hit && (
          <button
            type="button"
            onClick={onSimulateTp1Hit}
            className="pill-glass flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#F9A8D4]/15 px-4 text-xs font-semibold text-[#FFF9FC] transition-colors hover:bg-[#F9A8D4]/25 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#F9A8D4]" aria-hidden="true" />
            <span>Simulate TP1 Hit</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onCompleteTrade('WIN')}
            className="pill-glass flex min-h-[48px] items-center justify-center rounded-full bg-[#10B981]/15 px-3 text-xs font-semibold text-[#10B981] transition-colors hover:bg-[#10B981]/25 whitespace-nowrap"
          >
            Log Win (TP Hit)
          </button>

          <button
            type="button"
            onClick={() => onCompleteTrade('LOSS')}
            className="pill-glass flex min-h-[48px] items-center justify-center rounded-full bg-[#FB7185]/15 px-3 text-xs font-semibold text-[#FB7185] transition-colors hover:bg-[#FB7185]/25 whitespace-nowrap"
          >
            Log Stop-Loss
          </button>
        </div>
      </div>
    </div>
  );
};
