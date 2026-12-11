import React from 'react';
import { ShieldAlert } from 'lucide-react';
import {
  formatLot,
  SYMBOL_SPECS,
  WEEKEND_SYNTHETIC_BLACKLIST,
} from '../engine/tradeCalculator';
import type { ConcreteSymbol } from '../engine/sastSession';

interface WeekendSyntheticsCardProps {
  activeSymbol: ConcreteSymbol;
  onSelectSynthetic: (symbol: ConcreteSymbol) => void;
}

const RANKED_PICKS: ConcreteSymbol[] = [
  'Step Index',
  'Volatility 25 (1s)',
  'Volatility 10 (1s)',
];

export const WeekendSyntheticsCard: React.FC<WeekendSyntheticsCardProps> = ({
  activeSymbol,
  onSelectSynthetic,
}) => {
  return (
    <div className="bento-glass rounded-[28px] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-[#FFF9FC]">
            24/7 Synthetic Picks Ranked for Beginners
          </h3>
          <p className="mt-0.5 text-xs text-[#B8A4B3]">
            Zero weekend gaps, constant spreads, and exact 1% micro-lot sizing
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {RANKED_PICKS.map((sym) => {
          const spec = SYMBOL_SPECS[sym];
          const isSelected = activeSymbol === sym;
          return (
            <button
              key={sym}
              type="button"
              onClick={() => onSelectSynthetic(sym)}
              className={`flex min-h-[48px] flex-col items-start justify-between rounded-[20px] border p-3.5 text-left transition-colors ${
                isSelected
                  ? 'border-[#F9A8D4]/60 bg-[#F9A8D4]/14'
                  : 'border-[rgba(251,207,232,0.14)] bg-white/[0.025] hover:bg-[#F9A8D4]/[0.06]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#FBCFE8]">
                  #{spec.weekendRank?.rank} · {spec.weekendRank?.badge}
                </span>
                <span className="font-mono text-xs tabular-nums text-[#FFF9FC]">
                  {formatLot(spec.minLot, spec.lotStep)} min
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-[#FFF9FC]">{spec.displayName}</p>
              <p className="mt-1 text-xs leading-relaxed text-[#B8A4B3]">
                {spec.weekendRank?.whyBest}
              </p>
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-[20px] border border-[#FB7185]/25 bg-[#FB7185]/[0.06] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#FB7185]">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Weekend Blacklist · Intentionally Locked Out</span>
        </div>
        <ul className="mt-2 space-y-1.5 text-xs text-[#B8A4B3]">
          {WEEKEND_SYNTHETIC_BLACKLIST.map((item) => (
            <li key={item.name}>
              <strong className="text-[#FFF9FC]">{item.name}:</strong> {item.reason}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
