import React, { useMemo, useState } from 'react';
import { formatPrice, SYMBOL_SPECS } from '../engine/tradeCalculator';
import type { CandlePoint, SignalSetup } from '../engine/tradeCalculator';

interface CandlestickChartProps {
  setup: SignalSetup;
  orderMode: 'single' | 'split';
  tp1Hit: boolean;
}

export const CandlestickChart: React.FC<CandlestickChartProps> = ({
  setup,
  orderMode,
  tp1Hit,
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const spec = SYMBOL_SPECS[setup.symbol];

  const effectiveStopLoss = tp1Hit ? setup.entry : setup.stopLoss;
  const activeTp = orderMode === 'split' ? setup.tp2 : setup.singleTp;

  const { minPrice, maxPrice } = useMemo(() => {
    const prices: number[] = [
      effectiveStopLoss,
      setup.entry,
      activeTp,
      ...(orderMode === 'split' ? [setup.tp1] : []),
    ];
    for (const c of setup.candles) {
      prices.push(c.high, c.low);
    }
    const rawMin = Math.min(...prices);
    const rawMax = Math.max(...prices);
    const pad = (rawMax - rawMin) * 0.14 || 1;
    return { minPrice: rawMin - pad, maxPrice: rawMax + pad };
  }, [setup, effectiveStopLoss, activeTp, orderMode]);

  const width = 640;
  const height = 270;
  const padLeft = 14;
  const padRight = 96;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const yForPrice = (p: number) => {
    const ratio = (maxPrice - p) / (maxPrice - minPrice || 1);
    return padTop + ratio * plotH;
  };

  const count = setup.candles.length;
  const stepX = plotW / count;
  const candleW = Math.max(6, Math.min(12, stepX * 0.58));

  const activeCandle: CandlePoint | null =
    activeIndex !== null ? setup.candles[activeIndex] ?? null : null;

  const yEntry = yForPrice(setup.entry);
  const ySl = yForPrice(effectiveStopLoss);
  const yTpMain = yForPrice(activeTp);
  const yTp1 = yForPrice(setup.tp1);

  return (
    <div className="relative w-full" data-testid="candlestick-chart">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8A4B3]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1.5 text-[#10B981]">
            <span className="inline-block h-0.5 w-3.5 bg-[#10B981]" />
            <span>{orderMode === 'split' ? 'TP1 / TP2' : 'Take-Profit'}</span>
          </span>
          <span className="flex items-center gap-1.5 text-[#F9A8D4]">
            <span className="inline-block h-0.5 w-3.5 bg-[#F9A8D4]" />
            <span>Entry</span>
          </span>
          <span className="flex items-center gap-1.5 text-[#FB7185]">
            <span className="inline-block h-0.5 w-3.5 bg-[#FB7185]" />
            <span>{tp1Hit ? 'SL at Entry (Risk-Free)' : 'Stop-Loss'}</span>
          </span>
        </div>

        <div className="font-mono tabular-nums text-[#FFF9FC]">
          {activeCandle ? (
            <span>
              {activeCandle.timeLabel} · O {formatPrice(activeCandle.open, spec.decimals)} · C{' '}
              {formatPrice(activeCandle.close, spec.decimals)}
            </span>
          ) : (
            <span className="text-[#B8A4B3]">Tap any candle to inspect</span>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-[22px] border border-[rgba(251,207,232,0.14)] bg-[#08050C]/80">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full select-none sm:h-64"
          role="img"
          aria-label={`${setup.symbol} candlestick chart with Entry, Take-Profit, and Stop-Loss lines`}
          onMouseLeave={() => setActiveIndex(null)}
        >
          {[0.25, 0.5, 0.75].map((pct) => {
            const y = padTop + plotH * pct;
            return (
              <line
                key={pct}
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(255,240,248,0.05)"
                strokeWidth="1"
              />
            );
          })}

          {orderMode === 'split' && (
            <g>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={yTp1}
                y2={yTp1}
                stroke="#10B981"
                strokeOpacity="0.65"
                strokeWidth="1.25"
                strokeDasharray="4 4"
              />
              <rect
                x={width - padRight + 6}
                y={yTp1 - 10}
                width={84}
                height={20}
                rx={6}
                fill="rgba(16, 185, 129, 0.14)"
              />
              <text
                x={width - padRight + 12}
                y={yTp1 + 3.5}
                fill="#10B981"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                TP1 {formatPrice(setup.tp1, spec.decimals)}
              </text>
            </g>
          )}

          {/* Take-Profit Target (Mint Emerald) */}
          <g>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yTpMain}
              y2={yTpMain}
              stroke="#10B981"
              strokeWidth="1.6"
              strokeDasharray="6 4"
            />
            <rect
              x={width - padRight + 6}
              y={yTpMain - 10}
              width={84}
              height={20}
              rx={6}
              fill="rgba(16, 185, 129, 0.2)"
            />
            <text
              x={width - padRight + 12}
              y={yTpMain + 3.5}
              fill="#10B981"
              fontSize="10"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {orderMode === 'split' ? 'TP2' : 'TP'} {formatPrice(activeTp, spec.decimals)}
            </text>
          </g>

          {/* Entry Line (Silk Light Pink) */}
          <g>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={yEntry}
              y2={yEntry}
              stroke="#F9A8D4"
              strokeWidth="1.75"
            />
            <rect
              x={width - padRight + 6}
              y={yEntry - 10}
              width={84}
              height={20}
              rx={6}
              fill="rgba(249, 168, 212, 0.2)"
            />
            <text
              x={width - padRight + 12}
              y={yEntry + 3.5}
              fill="#FBCFE8"
              fontSize="10"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              IN {formatPrice(setup.entry, spec.decimals)}
            </text>
          </g>

          {/* Stop-Loss Safety Net (Rose-Coral) */}
          {!tp1Hit && (
            <g>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={ySl}
                y2={ySl}
                stroke="#FB7185"
                strokeWidth="1.6"
                strokeDasharray="5 3"
              />
              <rect
                x={width - padRight + 6}
                y={ySl - 10}
                width={84}
                height={20}
                rx={6}
                fill="rgba(251, 113, 133, 0.18)"
              />
              <text
                x={width - padRight + 12}
                y={ySl + 3.5}
                fill="#FB7185"
                fontSize="10"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                SL {formatPrice(effectiveStopLoss, spec.decimals)}
              </text>
            </g>
          )}

          {/* Candles */}
          {setup.candles.map((candle, i) => {
            const xCenter = padLeft + stepX * i + stepX / 2;
            const isBull = candle.close >= candle.open;
            const color = isBull ? '#10B981' : '#FB7185';
            const yHigh = yForPrice(candle.high);
            const yLow = yForPrice(candle.low);
            const yOpen = yForPrice(candle.open);
            const yClose = yForPrice(candle.close);
            const bodyTop = Math.min(yOpen, yClose);
            const bodyHeight = Math.max(2.5, Math.abs(yClose - yOpen));
            const isSelected = activeIndex === i;

            return (
              <g
                key={candle.index}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => setActiveIndex(i)}
              >
                {isSelected && (
                  <line
                    x1={xCenter}
                    x2={xCenter}
                    y1={padTop}
                    y2={height - padBottom}
                    stroke="rgba(249, 168, 212, 0.4)"
                    strokeWidth="1"
                  />
                )}
                <line
                  x1={xCenter}
                  x2={xCenter}
                  y1={yHigh}
                  y2={yLow}
                  stroke={color}
                  strokeOpacity={isSelected ? 1 : 0.85}
                  strokeWidth="1.5"
                />
                <rect
                  x={xCenter - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyHeight}
                  rx={1.5}
                  fill={color}
                  fillOpacity={isBull ? 0.9 : 0.85}
                  stroke={isSelected ? '#FFF9FC' : 'none'}
                  strokeWidth={isSelected ? 1 : 0}
                />
                <rect
                  x={xCenter - stepX / 2}
                  y={padTop}
                  width={stepX}
                  height={plotH}
                  fill="transparent"
                />
              </g>
            );
          })}

          {setup.candles
            .filter((_, i) => i === 0 || i === 8 || i === 16 || i === count - 1)
            .map((candle) => {
              const xCenter = padLeft + stepX * candle.index + stepX / 2;
              return (
                <text
                  key={candle.index}
                  x={xCenter}
                  y={height - 8}
                  textAnchor="middle"
                  fill="#B8A4B3"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {candle.timeLabel}
                </text>
              );
            })}
        </svg>
      </div>

      {/* "What to Expect on the Graph" Zone Legend */}
      <div
        data-testid="graph-zone-legend"
        className="mt-4 rounded-[20px] border border-[rgba(251,207,232,0.14)] bg-white/[0.025] p-4"
      >
        <p className="text-xs font-semibold text-[#FFF9FC]">
          What to Expect on the Graph
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs leading-relaxed sm:grid-cols-3">
          <div className="rounded-xl bg-[#10B981]/[0.07] p-2.5">
            <p className="font-semibold text-[#10B981]">Green Line · Take-Profit</p>
            <p className="mt-0.5 text-[#B8A4B3]">
              When candles touch TP1/TP2, MT5 automatically closes your trade in profit.
            </p>
          </div>
          <div className="rounded-xl bg-[#F9A8D4]/[0.07] p-2.5">
            <p className="font-semibold text-[#FBCFE8]">Pink Line · Entry Level</p>
            <p className="mt-0.5 text-[#B8A4B3]">
              Where your order opens. Normal candles breathe slightly above and below this line first.
            </p>
          </div>
          <div className="rounded-xl bg-[#FB7185]/[0.07] p-2.5">
            <p className="font-semibold text-[#FB7185]">Red Line · Safety Net</p>
            <p className="mt-0.5 text-[#B8A4B3]">
              Your strict 1% protection cap. If reached, MT5 closes safely so one trade never hurts your account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
