import React from 'react';
import type { ConcreteSymbol, SessionState, TradingMode } from '../engine/sastSession';

export interface StrategyPreset {
  id: 'staircase' | 'dip_bounce' | 'ny_breakout';
  title: string;
  subtitle: string;
  preferredSymbol: ConcreteSymbol;
  fallbackSymbol: ConcreteSymbol;
  mode: TradingMode;
  riskTag: string;
}

export const STRATEGY_PRESETS: StrategyPreset[] = [
  {
    id: 'staircase',
    title: 'Weekend Synthetic Staircase',
    subtitle: 'Step Index · Calm 0.10 steps, zero news spikes',
    preferredSymbol: 'Step Index',
    fallbackSymbol: 'Step Index',
    mode: '24/7 Synthetics',
    riskTag: '1% Risk · 0.10 Min Lot',
  },
  {
    id: 'dip_bounce',
    title: 'Trend Dip & Bounce',
    subtitle: 'Volatility 25 (1s) / EUR/USD · Safest steady pullback',
    preferredSymbol: 'EUR/USD',
    fallbackSymbol: 'Volatility 25 (1s)',
    mode: 'Scalping',
    riskTag: '1% Risk · Steady Pullback',
  },
  {
    id: 'ny_breakout',
    title: 'NY Session Breakout & Retest',
    subtitle: 'XAU/USD Gold / US100 · Afternoon momentum',
    preferredSymbol: 'XAU/USD',
    fallbackSymbol: 'Volatility 10 (1s)',
    mode: 'Intraday',
    riskTag: '1% Risk · Afternoon Push',
  },
];

interface StrategySelectorCardsProps {
  activeStrategyId: StrategyPreset['id'] | null;
  sessionState: SessionState;
  onSelectStrategy: (preset: StrategyPreset) => void;
}

export const StrategySelectorCards: React.FC<StrategySelectorCardsProps> = ({
  activeStrategyId,
  sessionState,
  onSelectStrategy,
}) => {
  return (
    <section aria-label="Tappable Strategy Selector" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#FFF9FC]">
          Choose a Plain-English Strategy
        </h2>
        <span className="text-xs text-[#B8A4B3]">
          Tap a card to auto-load symbol, timeframe &amp; risk
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {STRATEGY_PRESETS.map((preset) => {
          const isSelected = activeStrategyId === preset.id;
          const willFallback =
            sessionState.marketsLocked &&
            preset.preferredSymbol !== preset.fallbackSymbol;

          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectStrategy(preset)}
              className={`bento-glass flex min-h-[48px] flex-col items-start justify-between rounded-[24px] p-4 text-left transition-all duration-150 hover:bg-[#F9A8D4]/[0.08] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#F9A8D4] ${
                isSelected
                  ? 'border-[#F9A8D4]/60 bg-[#F9A8D4]/[0.11]'
                  : ''
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium text-[#FBCFE8]">
                  {preset.riskTag}
                </span>
                {isSelected && (
                  <span className="font-mono text-[11px] font-semibold text-[#F9A8D4]">
                    Active
                  </span>
                )}
              </div>

              <p className="mt-2 text-sm font-semibold text-[#FFF9FC]">{preset.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#B8A4B3]">
                {willFallback
                  ? `${preset.fallbackSymbol} active now (Forex closed)`
                  : preset.subtitle}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
};
