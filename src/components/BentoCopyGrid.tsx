import React, { useState } from 'react';
import { Check, Copy, Lock } from 'lucide-react';
import { formatLot, formatPrice, SYMBOL_SPECS, usdToZar } from '../engine/tradeCalculator';
import type { SignalSetup } from '../engine/tradeCalculator';
import { playCopyChime } from '../utils/audioHaptics';
import type { FeedbackMode } from '../utils/audioHaptics';

interface BentoCopyGridProps {
  setup: SignalSetup;
  orderMode: 'single' | 'split';
  onOrderModeChange: (mode: 'single' | 'split') => void;
  displayCurrency: 'USD' | 'ZAR';
  offlineFrozen: boolean;
  feedbackMode: FeedbackMode;
  tp1Hit: boolean;
}

type CopyFieldKey = 'lot' | 'entry' | 'sl' | 'tp' | 'tp1' | 'tp2';

export const BentoCopyGrid: React.FC<BentoCopyGridProps> = ({
  setup,
  orderMode,
  onOrderModeChange,
  displayCurrency,
  offlineFrozen,
  feedbackMode,
  tp1Hit,
}) => {
  const [copiedKey, setCopiedKey] = useState<CopyFieldKey | null>(null);
  const spec = SYMBOL_SPECS[setup.symbol];

  const handleCopy = async (key: CopyFieldKey, rawValue: string) => {
    if (offlineFrozen) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(rawValue);
      }
    } catch {
      // Clipboard fallback still confirms copy feedback
    }
    playCopyChime(feedbackMode);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  const effectiveSl = tp1Hit ? setup.entry : setup.stopLoss;
  const lotStr = formatLot(setup.lotSizing.totalLot, spec.lotStep);
  const lot1Str = formatLot(setup.lotSizing.splitLot1, spec.lotStep);
  const lot2Str = formatLot(setup.lotSizing.splitLot2, spec.lotStep);
  const entryStr = formatPrice(setup.entry, spec.decimals);
  const slStr = formatPrice(effectiveSl, spec.decimals);
  const singleTpStr = formatPrice(setup.singleTp, spec.decimals);
  const tp1Str = formatPrice(setup.tp1, spec.decimals);
  const tp2Str = formatPrice(setup.tp2, spec.decimals);

  const primaryRiskDisplay =
    displayCurrency === 'USD'
      ? `$${setup.lotSizing.riskUSD.toFixed(2)} ≈ R${Math.round(setup.lotSizing.riskZAR)}`
      : `R${Math.round(setup.lotSizing.riskZAR)} ≈ $${setup.lotSizing.riskUSD.toFixed(2)}`;

  const primaryRewardDisplay =
    displayCurrency === 'USD'
      ? `$${setup.rewardUSD.toFixed(2)} ≈ R${usdToZar(setup.rewardUSD)}`
      : `R${usdToZar(setup.rewardUSD)} ≈ $${setup.rewardUSD.toFixed(2)}`;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#B8A4B3]">
          Tap any tile to copy into MT5 Mobile
        </span>

        <div
          role="group"
          aria-label="Order execution mode"
          className="inline-flex rounded-full border border-[rgba(251,207,232,0.18)] bg-black/35 p-1"
        >
          <button
            type="button"
            onClick={() => onOrderModeChange('single')}
            className={`min-h-[48px] rounded-full px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              orderMode === 'single'
                ? 'bg-[#F9A8D4]/22 text-[#FFF9FC]'
                : 'text-[#B8A4B3] hover:text-[#FFF9FC]'
            }`}
          >
            Single Order
          </button>
          <button
            type="button"
            onClick={() => onOrderModeChange('split')}
            className={`min-h-[48px] rounded-full px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              orderMode === 'split'
                ? 'bg-[#F9A8D4]/22 text-[#FFF9FC]'
                : 'text-[#B8A4B3] hover:text-[#FFF9FC]'
            }`}
          >
            Split (TP1 + TP2)
          </button>
        </div>
      </div>

      <div
        data-testid="copy-bento-grid"
        className={`grid grid-cols-2 gap-3.5 transition-opacity ${
          offlineFrozen ? 'opacity-65' : 'opacity-100'
        }`}
      >
        {/* 1. Lot Size */}
        <button
          type="button"
          disabled={offlineFrozen}
          onClick={() =>
            handleCopy('lot', orderMode === 'split' && setup.lotSizing.canSplit ? lot1Str : lotStr)
          }
          className="bento-glass group flex min-h-[112px] flex-col justify-between rounded-[24px] p-4 text-left transition-transform duration-150 hover:bg-[#F9A8D4]/[0.08] active:scale-[0.98] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#B8A4B3]">
              {orderMode === 'split' && setup.lotSizing.canSplit
                ? 'Lot Size (2× Split)'
                : 'Lot Size (1% Risk)'}
            </span>
            {offlineFrozen ? (
              <Lock className="h-3.5 w-3.5 text-[#FB7185]" aria-hidden="true" />
            ) : copiedKey === 'lot' ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied ✓
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#B8A4B3] group-hover:text-[#FFF9FC]" aria-hidden="true" />
            )}
          </div>

          <div className="mt-2">
            {orderMode === 'split' && setup.lotSizing.canSplit ? (
              <p className="font-mono text-lg font-bold tabular-nums text-[#FFF9FC] sm:text-xl">
                {lot1Str} <span className="text-xs font-normal text-[#B8A4B3]">+</span> {lot2Str}
              </p>
            ) : (
              <p className="font-mono text-xl font-bold tabular-nums text-[#FFF9FC] sm:text-2xl">
                {lotStr}
              </p>
            )}
            <p className="mt-1 font-mono text-[11px] tabular-nums text-[#B8A4B3]">
              Risk {primaryRiskDisplay}
            </p>
          </div>
        </button>

        {/* 2. Entry Price (Silk Light Pink) */}
        <button
          type="button"
          disabled={offlineFrozen}
          onClick={() => handleCopy('entry', entryStr)}
          className="bento-glass group flex min-h-[112px] flex-col justify-between rounded-[24px] p-4 text-left transition-transform duration-150 hover:bg-[#F9A8D4]/[0.08] active:scale-[0.98] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#FBCFE8]">Entry Price</span>
            {offlineFrozen ? (
              <Lock className="h-3.5 w-3.5 text-[#FB7185]" aria-hidden="true" />
            ) : copiedKey === 'entry' ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied ✓
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#B8A4B3] group-hover:text-[#FFF9FC]" aria-hidden="true" />
            )}
          </div>

          <div className="mt-2">
            <p className="font-mono text-xl font-bold tabular-nums text-[#FFF9FC] sm:text-2xl">
              {entryStr}
            </p>
            <p className="mt-1 text-[11px] text-[#B8A4B3]">
              {setup.direction === 'BUY' ? 'Buy by Market' : 'Sell by Market'} · {setup.rrRatio}
            </p>
          </div>
        </button>

        {/* 3. Stop-Loss Safety (Rose-Coral strictly for SL) */}
        <button
          type="button"
          disabled={offlineFrozen}
          onClick={() => handleCopy('sl', slStr)}
          className="bento-glass group flex min-h-[112px] flex-col justify-between rounded-[24px] border-[#FB7185]/30 p-4 text-left transition-transform duration-150 hover:bg-[#FB7185]/[0.07] active:scale-[0.98] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#FB7185]">
              {tp1Hit ? 'Stop-Loss (At Entry)' : 'Stop-Loss Safety'}
            </span>
            {offlineFrozen ? (
              <Lock className="h-3.5 w-3.5 text-[#FB7185]" aria-hidden="true" />
            ) : copiedKey === 'sl' ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981]">
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied ✓
              </span>
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#B8A4B3] group-hover:text-[#FFF9FC]" aria-hidden="true" />
            )}
          </div>

          <div className="mt-2">
            <p className="font-mono text-xl font-bold tabular-nums text-[#FB7185] sm:text-2xl">
              {slStr}
            </p>
            <p className="mt-1 text-[11px] text-[#B8A4B3]">
              {tp1Hit ? 'Risk-free breakeven floor' : 'Hard safety cap'}
            </p>
          </div>
        </button>

        {/* 4. Take-Profit Target (Mint Emerald strictly for TP) */}
        {orderMode === 'split' ? (
          <div className="bento-glass flex min-h-[112px] flex-col justify-between rounded-[24px] border-[#10B981]/30 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#10B981] whitespace-nowrap">
                Take-Profit
              </span>
              <span className="font-mono text-[11px] text-[#B8A4B3] whitespace-nowrap">
                TP1 + TP2
              </span>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-1.5">
              <button
                type="button"
                disabled={offlineFrozen}
                onClick={() => handleCopy('tp1', tp1Str)}
                className="flex min-h-[48px] items-center justify-between rounded-xl bg-[#10B981]/10 px-2.5 text-left transition-colors hover:bg-[#10B981]/20 disabled:cursor-not-allowed"
              >
                <span className="font-mono text-xs font-semibold tabular-nums text-[#10B981]">
                  TP1 {tp1Str}
                </span>
                <span className="text-[11px] font-semibold text-[#10B981]">
                  {copiedKey === 'tp1' ? 'Copied ✓' : 'Copy'}
                </span>
              </button>
              <button
                type="button"
                disabled={offlineFrozen}
                onClick={() => handleCopy('tp2', tp2Str)}
                className="flex min-h-[48px] items-center justify-between rounded-xl bg-[#10B981]/10 px-2.5 text-left transition-colors hover:bg-[#10B981]/20 disabled:cursor-not-allowed"
              >
                <span className="font-mono text-xs font-semibold tabular-nums text-[#10B981]">
                  TP2 {tp2Str}
                </span>
                <span className="text-[11px] font-semibold text-[#10B981]">
                  {copiedKey === 'tp2' ? 'Copied ✓' : 'Copy'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={offlineFrozen}
            onClick={() => handleCopy('tp', singleTpStr)}
            className="bento-glass group flex min-h-[112px] flex-col justify-between rounded-[24px] border-[#10B981]/30 p-4 text-left transition-transform duration-150 hover:bg-[#10B981]/[0.07] active:scale-[0.98] disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#10B981]">Take-Profit</span>
              {offlineFrozen ? (
                <Lock className="h-3.5 w-3.5 text-[#FB7185]" aria-hidden="true" />
              ) : copiedKey === 'tp' ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#10B981]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Copied ✓
                </span>
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#B8A4B3] group-hover:text-[#FFF9FC]" aria-hidden="true" />
              )}
            </div>

            <div className="mt-2">
              <p className="font-mono text-xl font-bold tabular-nums text-[#10B981] sm:text-2xl">
                {singleTpStr}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#B8A4B3]">
                Goal {primaryRewardDisplay}
              </p>
            </div>
          </button>
        )}
      </div>
    </div>
  );
};
