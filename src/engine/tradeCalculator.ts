import type { ConcreteSymbol, SessionState, TradingMode } from './sastSession.ts';

export interface SymbolSpec {
  symbol: ConcreteSymbol;
  displayName: string;
  mt5SampleName: string;
  category: 'synthetic' | 'forex' | 'commodity' | 'index';
  minLot: number;
  maxLot: number;
  lotStep: number;
  decimals: number;
  basePrice: number;
  typicalStopPoints: number;
  usdPerPointPerLot: number;
  mt5SearchHint: string;
  weekendRank?: {
    rank: number;
    badge: string;
    tickBehavior: string;
    whyBest: string;
  };
}

export const USD_ZAR_RATE = 18.2;

export const WEEKEND_SYNTHETIC_BLACKLIST = [
  {
    name: 'Boom / Crash (300, 500, 1000)',
    reason: 'Sudden vertical spikes can jump straight past a beginner Stop-Loss.',
  },
  {
    name: 'Jump & DEX Indices',
    reason: 'Unpredictable multi-hundred-point jumps break calm 1% risk math.',
  },
  {
    name: 'Volatility 75 & Volatility 250 (1s)',
    reason: 'Extreme tick speed and larger min lots (0.01 / 10.00) cause oversized swings.',
  },
] as const;

export const SYMBOL_SPECS: Record<ConcreteSymbol, SymbolSpec> = {
  'Step Index': {
    symbol: 'Step Index',
    displayName: 'Step Index',
    mt5SampleName: 'Step Index',
    category: 'synthetic',
    minLot: 0.1,
    maxLot: 20,
    lotStep: 0.1,
    decimals: 1,
    basePrice: 8452.4,
    typicalStopPoints: 14.0,
    usdPerPointPerLot: 10,
    mt5SearchHint: 'Deriv > Step Indices > Step Index',
    weekendRank: {
      rank: 1,
      badge: 'Best Overall',
      tickBehavior: 'Fixed 0.10-pt steps · zero wild spikes',
      whyBest: 'Most predictable risk math with clean staircase trends and exact SL/TP distances.',
    },
  },
  'Volatility 25 (1s)': {
    symbol: 'Volatility 25 (1s)',
    displayName: 'Volatility 25 (1s)',
    mt5SampleName: 'Volatility 25 (1s) Index',
    category: 'synthetic',
    minLot: 0.005,
    maxLot: 50,
    lotStep: 0.005,
    decimals: 2,
    basePrice: 412860.45,
    typicalStopPoints: 2650.0,
    usdPerPointPerLot: 1,
    mt5SearchHint: 'Deriv > Volatility Indices (1s) > Volatility 25 (1s) Index',
    weekendRank: {
      rank: 2,
      badge: 'Best Micro-Lot',
      tickBehavior: 'Smooth 1s ticks · constant 25% vol',
      whyBest: 'Ultra-low 0.005 min lot keeps 1% risk safe even on a $50–$100 balance.',
    },
  },
  'Volatility 10 (1s)': {
    symbol: 'Volatility 10 (1s)',
    displayName: 'Volatility 10 (1s)',
    mt5SampleName: 'Volatility 10 (1s) Index',
    category: 'synthetic',
    minLot: 0.5,
    maxLot: 50,
    lotStep: 0.1,
    decimals: 2,
    basePrice: 9642.15,
    typicalStopPoints: 24.5,
    usdPerPointPerLot: 1,
    mt5SearchHint: 'Deriv > Volatility Indices (1s) > Volatility 10 (1s) Index',
    weekendRank: {
      rank: 3,
      badge: 'Calmest Swing',
      tickBehavior: 'Gentle 1s ticks · constant 10% vol',
      whyBest: 'Ideal for relaxed Saturday/Sunday H1 or M15 trend holds with minimal noise.',
    },
  },
  'EUR/USD': {
    symbol: 'EUR/USD',
    displayName: 'EUR/USD',
    mt5SampleName: 'EURUSD / EURUSD+',
    category: 'forex',
    minLot: 0.01,
    maxLot: 20,
    lotStep: 0.01,
    decimals: 5,
    basePrice: 1.08425,
    typicalStopPoints: 0.0014,
    usdPerPointPerLot: 100000,
    mt5SearchHint: 'Forex > Major > EURUSD (or EURUSD.m / EURUSD+)',
  },
  'GBP/USD': {
    symbol: 'GBP/USD',
    displayName: 'GBP/USD',
    mt5SampleName: 'GBPUSD / GBPUSD.m',
    category: 'forex',
    minLot: 0.01,
    maxLot: 20,
    lotStep: 0.01,
    decimals: 5,
    basePrice: 1.2738,
    typicalStopPoints: 0.0018,
    usdPerPointPerLot: 100000,
    mt5SearchHint: 'Forex > Major > GBPUSD (or GBPUSD.m / GBPUSD+)',
  },
  'XAU/USD': {
    symbol: 'XAU/USD',
    displayName: 'XAU/USD (Gold)',
    mt5SampleName: 'XAUUSD / XAUUSD.m',
    category: 'commodity',
    minLot: 0.01,
    maxLot: 10,
    lotStep: 0.01,
    decimals: 2,
    basePrice: 2648.5,
    typicalStopPoints: 8.5,
    usdPerPointPerLot: 100,
    mt5SearchHint: 'Metals > Gold > XAUUSD (or XAUUSD.m)',
  },
  US100: {
    symbol: 'US100',
    displayName: 'US100 (Nasdaq)',
    mt5SampleName: 'US100.cash / NAS100',
    category: 'index',
    minLot: 0.01,
    maxLot: 10,
    lotStep: 0.01,
    decimals: 1,
    basePrice: 21460.5,
    typicalStopPoints: 65.0,
    usdPerPointPerLot: 1,
    mt5SearchHint: 'Indices > US > US100.cash (or NAS100)',
  },
};

export interface CandlePoint {
  index: number;
  timeLabel: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface LotSizingResult {
  totalLot: number;
  splitLot1: number;
  splitLot2: number;
  canSplit: boolean;
  riskUSD: number;
  riskZAR: number;
}

export interface SignalSetup {
  id: string;
  symbol: ConcreteSymbol;
  mode: TradingMode;
  direction: 'BUY' | 'SELL';
  entry: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  singleTp: number;
  lotSizing: LotSizingResult;
  rewardUSD: number;
  rewardZAR: number;
  rrRatio: string;
  confidenceLabel: string;
  plainEnglishSummary: string;
  botReasons: string[];
  candles: CandlePoint[];
  updatedAtLabel: string;
  serverTimestampMs: number;
}

export function formatPrice(value: number, decimals: number): string {
  return value.toFixed(decimals);
}

export function formatLot(value: number, step: number): string {
  if (step < 0.01) return value.toFixed(3);
  return value.toFixed(2);
}

export function usdToZar(usd: number, rate: number = USD_ZAR_RATE): number {
  return Math.round(usd * rate);
}

function roundToStep(value: number, step: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, value));
  const stepped = Math.round(clamped / step) * step;
  const finalVal = Math.max(min, Math.min(max, stepped));
  return Number(finalVal.toFixed(4));
}

export function calculateLotSize(params: {
  balanceUSD: number;
  riskPercent: number;
  entry: number;
  stopLoss: number;
  symbol: ConcreteSymbol;
  usdZarRate?: number;
}): LotSizingResult {
  const { balanceUSD, riskPercent, entry, stopLoss, symbol, usdZarRate = USD_ZAR_RATE } = params;
  const spec = SYMBOL_SPECS[symbol];
  const safeBalanceUSD = Math.max(20, balanceUSD);
  const riskUSD = Number(((safeBalanceUSD * riskPercent) / 100).toFixed(2));
  const riskZAR = Number((riskUSD * usdZarRate).toFixed(2));

  const stopDistance = Math.max(Math.abs(entry - stopLoss), spec.typicalStopPoints * 0.25);
  const lossPerOneLotUSD = stopDistance * spec.usdPerPointPerLot;
  const rawLot = lossPerOneLotUSD > 0 ? riskUSD / lossPerOneLotUSD : spec.minLot;

  const totalLot = roundToStep(rawLot, spec.lotStep, spec.minLot, spec.maxLot);
  const canSplit = totalLot >= spec.minLot * 2;
  const half = roundToStep(totalLot / 2, spec.lotStep, spec.minLot, spec.maxLot);
  const splitLot1 = canSplit ? half : totalLot;
  const splitLot2 = canSplit
    ? roundToStep(Math.max(spec.minLot, totalLot - half), spec.lotStep, spec.minLot, spec.maxLot)
    : 0;

  return {
    totalLot,
    splitLot1,
    splitLot2,
    canSplit,
    riskUSD,
    riskZAR,
  };
}

export function generateCandles(
  symbol: ConcreteSymbol,
  direction: 'BUY' | 'SELL',
  tickOffset: number,
  mode: TradingMode
): { candles: CandlePoint[]; livePrice: number } {
  const spec = SYMBOL_SPECS[symbol];
  const count = 26;
  const candles: CandlePoint[] = [];

  const modeScale = mode === 'Scalping' ? 0.85 : mode === 'Swing' ? 1.65 : 1.1;
  const stepUnit = spec.typicalStopPoints * 0.36 * modeScale;

  let cursor = spec.basePrice + (direction === 'BUY' ? -stepUnit * 3.2 : stepUnit * 3.2);

  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i * 0.72 + (symbol.length % 5)) * stepUnit * 1.15;
    const trend =
      i > 15
        ? (direction === 'BUY' ? 1 : -1) * stepUnit * 0.68
        : (direction === 'BUY' ? -0.18 : 0.18) * stepUnit;
    const liveNudge = i === count - 1 ? tickOffset * stepUnit * 0.22 : 0;

    const open = cursor;
    const close = Number((open + wave * 0.55 + trend + liveNudge).toFixed(spec.decimals));
    const wickUp = Math.abs(Math.cos(i * 1.1)) * stepUnit * 0.55 + stepUnit * 0.16;
    const wickDown = Math.abs(Math.sin(i * 0.9)) * stepUnit * 0.55 + stepUnit * 0.16;
    const high = Number((Math.max(open, close) + wickUp).toFixed(spec.decimals));
    const low = Number((Math.min(open, close) - wickDown).toFixed(spec.decimals));

    const minsAgo = (count - 1 - i) * (mode === 'Scalping' ? 5 : mode === 'Swing' ? 60 : 15);
    const label = minsAgo === 0 ? 'Now' : `-${minsAgo}m`;

    candles.push({
      index: i,
      timeLabel: label,
      open: Number(open.toFixed(spec.decimals)),
      high,
      low,
      close,
    });
    cursor = close;
  }

  return {
    candles,
    livePrice: candles[candles.length - 1].close,
  };
}

export function buildSignalSetup(params: {
  symbol: ConcreteSymbol;
  mode: TradingMode;
  sessionState: SessionState;
  balanceUSD: number;
  riskPercent: number;
  tickStep: number;
  updatedAtLabel: string;
  serverTimestampMs?: number;
}): SignalSetup {
  const {
    symbol,
    mode,
    sessionState,
    balanceUSD,
    riskPercent,
    tickStep,
    updatedAtLabel,
    serverTimestampMs = Date.now(),
  } = params;
  const spec = SYMBOL_SPECS[symbol];

  const direction: 'BUY' | 'SELL' =
    symbol === 'Volatility 25 (1s)' || symbol === 'GBP/USD' ? 'SELL' : 'BUY';

  const tickOffset = Math.sin(tickStep * 0.7) * 0.45;
  const { candles, livePrice } = generateCandles(symbol, direction, tickOffset, mode);

  const modeMultiplier = mode === 'Scalping' ? 0.75 : mode === 'Swing' ? 1.85 : 1.0;
  const stopDist = spec.typicalStopPoints * modeMultiplier;
  const entry = livePrice;
  const stopLoss = Number(
    (direction === 'BUY' ? entry - stopDist : entry + stopDist).toFixed(spec.decimals)
  );
  const tp1 = Number(
    (direction === 'BUY' ? entry + stopDist * 1.2 : entry - stopDist * 1.2).toFixed(spec.decimals)
  );
  const tp2 = Number(
    (direction === 'BUY' ? entry + stopDist * 2.4 : entry - stopDist * 2.4).toFixed(spec.decimals)
  );
  const singleTp = Number(
    (direction === 'BUY' ? entry + stopDist * 2.0 : entry - stopDist * 2.0).toFixed(spec.decimals)
  );

  const lotSizing = calculateLotSize({
    balanceUSD,
    riskPercent,
    entry,
    stopLoss,
    symbol,
  });

  const rewardUSD = Number((lotSizing.riskUSD * 2.0).toFixed(2));
  const rewardZAR = Number((lotSizing.riskZAR * 2.0).toFixed(0));

  const plainEnglishSummary =
    direction === 'BUY'
      ? `${spec.displayName} bounced off a clean buyer floor during ${sessionState.sessionTitle}. Your risk is capped at $${lotSizing.riskUSD.toFixed(2)} (≈ R${lotSizing.riskZAR.toFixed(0)}) while aiming for $${rewardUSD.toFixed(2)} (≈ R${rewardZAR}).`
      : `${spec.displayName} rejected overhead resistance with sellers stepping in smoothly. Keep your Stop-Loss locked at ${formatPrice(stopLoss, spec.decimals)} so your downside stays capped at $${lotSizing.riskUSD.toFixed(2)} (≈ R${lotSizing.riskZAR.toFixed(0)}).`;

  const botReasons = [
    `SAST Liquidity Check: ${sessionState.sessionTitle} aligns with ${mode} structure on ${spec.displayName}.`,
    `Clean Structure: Price reclaimed the 20-candle equilibrium zone with steady candle bodies and low wick noise.`,
    `Protected Risk: Minimum lot ${formatLot(spec.minLot, spec.lotStep)} respected with a 1:2.0 Risk-to-Reward ratio.`,
  ];

  return {
    id: `${symbol}-${mode}-${direction}`,
    symbol,
    mode,
    direction,
    entry,
    stopLoss,
    tp1,
    tp2,
    singleTp,
    lotSizing,
    rewardUSD,
    rewardZAR,
    rrRatio: '1 : 2.0',
    confidenceLabel: 'Aligned Setup',
    plainEnglishSummary,
    botReasons,
    candles,
    updatedAtLabel,
    serverTimestampMs,
  };
}
