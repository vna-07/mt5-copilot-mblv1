import React, { useState } from 'react';
import { BookOpen, Check, ChevronDown } from 'lucide-react';
import { formatLot, formatPrice, SYMBOL_SPECS } from '../engine/tradeCalculator';
import type { SignalSetup } from '../engine/tradeCalculator';
import { playKeypadTap } from '../utils/audioHaptics';
import type { FeedbackMode } from '../utils/audioHaptics';

interface MT5ExecutionCoachProps {
  setup: SignalSetup;
  orderMode: 'single' | 'split';
  tp1Hit: boolean;
  feedbackMode: FeedbackMode;
  onOpenFullGuide: () => void;
}

export const MT5ExecutionCoach: React.FC<MT5ExecutionCoachProps> = ({
  setup,
  orderMode,
  tp1Hit,
  feedbackMode,
  onOpenFullGuide,
}) => {
  const [checkedSteps, setCheckedSteps] = useState<number[]>([]);
  const [expanded, setExpanded] = useState<boolean>(true);

  const spec = SYMBOL_SPECS[setup.symbol];
  const isSynthetic = spec.category === 'synthetic';
  const serverName = isSynthetic ? 'Deriv-Server / Deriv-Demo' : 'FSCA Broker (Exness / HFM / XM)';
  const lotStr =
    orderMode === 'split' && setup.lotSizing.canSplit
      ? `${formatLot(setup.lotSizing.splitLot1, spec.lotStep)} (Order 1) + ${formatLot(setup.lotSizing.splitLot2, spec.lotStep)} (Order 2)`
      : formatLot(setup.lotSizing.totalLot, spec.lotStep);
  const entryStr = formatPrice(setup.entry, spec.decimals);
  const slStr = formatPrice(tp1Hit ? setup.entry : setup.stopLoss, spec.decimals);
  const tpStr =
    orderMode === 'split'
      ? `${formatPrice(setup.tp1, spec.decimals)} / ${formatPrice(setup.tp2, spec.decimals)}`
      : formatPrice(setup.singleTp, spec.decimals);

  const steps = [
    {
      num: 1,
      title: 'Step 1 · Open MT5 & Add Symbol',
      body: `Check active Broker Server (${serverName}) → Tap "Quotes" (bottom-left) → Tap "+" (top-right) → Search and add "${spec.mt5SampleName}" (watch for broker suffixes like .m or Index).`,
    },
    {
      num: 2,
      title: 'Step 2 · New Order & Volume',
      body: `Tap the symbol → "New Order" → Keep "Market Execution" selected → Paste ${lotStr} into the "Volume" box.`,
    },
    {
      num: 3,
      title: 'Step 3 · Paste SL, TP & Execute',
      body: `Paste ${slStr} into the red-underlined "SL" box and ${tpStr} into the green-underlined "TP" box → Tap "${
        setup.direction === 'BUY' ? 'Buy by Market' : 'Sell by Market'
      }".`,
    },
    {
      num: 4,
      title: 'Step 4 · Watch the Graph Calmly',
      body: `Tap "Trade" tab → "Chart" to watch price breathe between your red SL floor and green TP ceiling. Never drag Stop-Loss further away.`,
    },
    {
      num: 5,
      title: 'Step 5 · Pull Out & Take Profit',
      body: `Tap "I'm In the Trade ✓" below to start live babysitting. When TP1 hits, open MT5 "Trade" tab → long-press position → "Modify Position" (set SL to ${entryStr}) or "Close Position" → "Close with Profit".`,
    },
  ];

  const toggleStep = (stepNum: number) => {
    playKeypadTap(feedbackMode);
    setCheckedSteps((prev) =>
      prev.includes(stepNum) ? prev.filter((n) => n !== stepNum) : [...prev, stepNum]
    );
  };

  return (
    <section
      data-testid="mt5-execution-coach"
      className="bento-glass rounded-[28px] p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}
          className="flex min-h-[48px] flex-1 items-center justify-between gap-2 text-left"
        >
          <div>
            <h3 className="text-base font-semibold text-[#FFF9FC]">
              5-Step MT5 Mobile Execution Coach
            </h3>
            <p className="mt-0.5 text-xs text-[#B8A4B3]">
              {checkedSteps.length} / 5 steps checked · Exact MT5 taps
            </p>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[#F9A8D4] transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-2.5">
          {steps.map((step) => {
            const done = checkedSteps.includes(step.num);
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => toggleStep(step.num)}
                aria-pressed={done}
                className={`flex min-h-[48px] w-full items-start gap-3 rounded-[20px] border p-3.5 text-left transition-colors ${
                  done
                    ? 'border-[#10B981]/35 bg-[#10B981]/[0.08]'
                    : 'border-[rgba(251,207,232,0.14)] bg-white/[0.025] hover:bg-[#F9A8D4]/[0.06]'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                    done
                      ? 'border-[#10B981] bg-[#10B981]/20 text-[#10B981]'
                      : 'border-[rgba(251,207,232,0.3)] text-[#FBCFE8]'
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : step.num}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold sm:text-sm ${
                      done ? 'text-[#10B981]' : 'text-[#FFF9FC]'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#B8A4B3]">{step.body}</p>
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpenFullGuide}
            className="pill-glass mt-2 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold text-[#FBCFE8] transition-colors hover:bg-[#F9A8D4]/15"
          >
            <BookOpen className="h-4 w-4 text-[#F9A8D4]" aria-hidden="true" />
            <span>Open Full MT5 Guide &amp; Hidden Symbols Help</span>
          </button>
        </div>
      )}
    </section>
  );
};
