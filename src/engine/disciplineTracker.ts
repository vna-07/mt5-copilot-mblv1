import { getSASTParts } from './sastSession.ts';

export type TradeOutcome = 'WIN' | 'LOSS';

export interface LoggedTrade {
  id: string;
  symbol: string;
  direction: 'BUY' | 'SELL';
  outcome: TradeOutcome;
  timestampSast: string;
}

export interface DailyDisciplineState {
  sastDateKey: string; // YYYY-MM-DD in Africa/Johannesburg
  setupsUsedToday: number;
  consecutiveLosses: number;
  maxSetupsPerDay: number;
  trades: LoggedTrade[];
}

export const MAX_SETUPS_PER_DAY = 2;

export function getSASTDateKey(date: Date = new Date()): string {
  const parts = getSASTParts(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function createFreshDisciplineState(date: Date = new Date()): DailyDisciplineState {
  return {
    sastDateKey: getSASTDateKey(date),
    setupsUsedToday: 0,
    consecutiveLosses: 0,
    maxSetupsPerDay: MAX_SETUPS_PER_DAY,
    trades: [],
  };
}

export function normalizeDisciplineForToday(
  state: DailyDisciplineState | null | undefined,
  date: Date = new Date()
): DailyDisciplineState {
  const todayKey = getSASTDateKey(date);
  if (!state || state.sastDateKey !== todayKey) {
    return createFreshDisciplineState(date);
  }
  return state;
}

export function recordTradeOutcome(
  current: DailyDisciplineState,
  trade: Omit<LoggedTrade, 'id' | 'timestampSast'>,
  date: Date = new Date()
): DailyDisciplineState {
  const normalized = normalizeDisciplineForToday(current, date);
  const parts = getSASTParts(date);
  const nextConsecutiveLosses =
    trade.outcome === 'LOSS' ? normalized.consecutiveLosses + 1 : 0;

  return {
    ...normalized,
    setupsUsedToday: normalized.setupsUsedToday + 1,
    consecutiveLosses: nextConsecutiveLosses,
    trades: [
      ...normalized.trades,
      {
        ...trade,
        id: `${normalized.sastDateKey}-${normalized.trades.length + 1}`,
        timestampSast: parts.formattedTime,
      },
    ],
  };
}

export function isDailyRestModeActive(state: DailyDisciplineState): {
  locked: boolean;
  reason: string | null;
} {
  if (state.consecutiveLosses >= 2) {
    return {
      locked: true,
      reason: 'Two consecutive Stop-Losses logged today. Step back and rest until 10:00 SAST tomorrow.',
    };
  }
  if (state.setupsUsedToday >= state.maxSetupsPerDay) {
    return {
      locked: true,
      reason: 'Daily goal reached (2 / 2 setups completed). Protect your profits and rest until 10:00 SAST.',
    };
  }
  return { locked: false, reason: null };
}
