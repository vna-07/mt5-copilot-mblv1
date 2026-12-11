export type SessionId =
  | 'london_open'
  | 'ny_overlap'
  | 'dead_zone'
  | 'weekend_synthetics'
  | 'standby';

export type TradingMode = 'Scalping' | 'Intraday' | 'Swing' | '24/7 Synthetics';

export type MarketSymbol =
  | 'Auto-Best'
  | 'Step Index'
  | 'Volatility 25 (1s)'
  | 'Volatility 10 (1s)'
  | 'EUR/USD'
  | 'GBP/USD'
  | 'XAU/USD'
  | 'US100';

export type ConcreteSymbol = Exclude<MarketSymbol, 'Auto-Best'>;

export type SimulatorPreset =
  | 'live'
  | 'london_open'
  | 'ny_overlap'
  | 'dead_zone'
  | 'weekend_synthetics'
  | 'standby'
  | 'offline_freeze'
  | 'not_found';

export type PillTone = 'mint' | 'rose' | 'lavender';

export interface SASTTimeParts {
  year: number;
  month: number;
  day: number;
  weekdayIndex: number; // 0 = Sun, 1 = Mon ... 6 = Sat
  weekdayShort: string;
  hour: number;
  minute: number;
  second: number;
  formattedTime: string;
  formattedDate: string;
}

export interface SessionState {
  sessionId: SessionId;
  sessionTitle: string;
  pillLabel: string;
  pillTone: PillTone;
  marketsLocked: boolean;
  lockedNotice: string | null;
  autoMode: TradingMode;
  defaultSymbol: ConcreteSymbol;
  secondarySymbol: ConcreteSymbol;
  guidanceHeadline: string;
  guidanceDetail: string;
  nextSessionLabel: string;
  countdownSeconds: number;
  isWeekend: boolean;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const FOREX_AND_CFD_SYMBOLS: ReadonlySet<ConcreteSymbol> = new Set([
  'EUR/USD',
  'GBP/USD',
  'XAU/USD',
  'US100',
]);

export function isTraditionalMarketSymbol(symbol: ConcreteSymbol): boolean {
  return FOREX_AND_CFD_SYMBOLS.has(symbol);
}

export function getSASTParts(date: Date = new Date()): SASTTimeParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Johannesburg',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '00';

  const weekdayShort = get('weekday');
  const rawHour = Number(get('hour'));
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(get('minute'));
  const second = Number(get('second'));
  const year = Number(get('year'));
  const month = Number(get('month'));
  const day = Number(get('day'));

  const pad = (n: number) => String(n).padStart(2, '0');
  const formattedTime = `${pad(hour)}:${pad(minute)}:${pad(second)}`;

  const dateDisplay = new Intl.DateTimeFormat('en-ZA', {
    timeZone: 'Africa/Johannesburg',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);

  return {
    year,
    month,
    day,
    weekdayIndex: WEEKDAY_MAP[weekdayShort] ?? 1,
    weekdayShort,
    hour,
    minute,
    second,
    formattedTime,
    formattedDate: dateDisplay,
  };
}

export function getSimulatedSASTDate(preset: SimulatorPreset, now: Date = new Date()): Date {
  // Choose deterministic SAST timestamps (UTC+2) matching each scenario
  switch (preset) {
    case 'london_open':
      // Wednesday 10:34:15 SAST -> 08:34:15 UTC
      return new Date('2026-12-09T08:34:15Z');
    case 'ny_overlap':
      // Thursday 16:15:30 SAST -> 14:15:30 UTC
      return new Date('2026-12-10T14:15:30Z');
    case 'dead_zone':
      // Thursday 23:25:00 SAST -> 21:25:00 UTC
      return new Date('2026-12-10T21:25:00Z');
    case 'weekend_synthetics':
      // Saturday 11:20:00 SAST -> 09:20:00 UTC
      return new Date('2026-12-12T09:20:00Z');
    case 'standby':
      // Tuesday 13:15:00 SAST -> 11:15:00 UTC
      return new Date('2026-12-08T11:15:00Z');
    default:
      return now;
  }
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

function secondsUntilTarget(
  weekdayIndex: number,
  minutesSinceMidnight: number,
  second: number
): { nextSessionLabel: string; countdownSeconds: number } {
  const currentTotalSec = minutesSinceMidnight * 60 + second;

  // Weekend -> Monday 10:00 SAST
  if (weekdayIndex === 0 || weekdayIndex === 6) {
    const daysToMonday = weekdayIndex === 6 ? 2 : 1;
    const targetSec = daysToMonday * 86400 + 10 * 3600;
    return {
      nextSessionLabel: 'London Open (Mon 10:00 SAST)',
      countdownSeconds: Math.max(0, targetSec - currentTotalSec),
    };
  }

  // Weekday before 10:00 SAST -> Today 10:00 SAST
  if (minutesSinceMidnight < 10 * 60) {
    return {
      nextSessionLabel: 'London Open (10:00 SAST)',
      countdownSeconds: 10 * 3600 - currentTotalSec,
    };
  }

  // Weekday between 12:00 and 15:30 -> Today 15:30 SAST
  if (minutesSinceMidnight >= 12 * 60 && minutesSinceMidnight < 15 * 60 + 30) {
    return {
      nextSessionLabel: 'NY Overlap (15:30 SAST)',
      countdownSeconds: 15 * 3600 + 30 * 60 - currentTotalSec,
    };
  }

  // Weekday after 18:30 (or Friday evening) -> Next trading window
  if (weekdayIndex === 5 && minutesSinceMidnight >= 18 * 60 + 30) {
    // Weekend Synthetics at Sat 00:00 SAST
    return {
      nextSessionLabel: 'Weekend Synthetics (Sat 00:00 SAST)',
      countdownSeconds: 24 * 3600 - currentTotalSec,
    };
  }

  // Mon–Thu after 18:30 -> Next day London Open 10:00 SAST
  return {
    nextSessionLabel: 'London Open (Tomorrow 10:00 SAST)',
    countdownSeconds: 24 * 3600 + 10 * 3600 - currentTotalSec,
  };
}

export function resolveSessionState(sastDate: Date = new Date()): SessionState {
  const parts = getSASTParts(sastDate);
  const minutesSinceMidnight = parts.hour * 60 + parts.minute;
  const isWeekend = parts.weekdayIndex === 0 || parts.weekdayIndex === 6;

  if (isWeekend) {
    const { nextSessionLabel, countdownSeconds } = secondsUntilTarget(
      parts.weekdayIndex,
      minutesSinceMidnight,
      parts.second
    );
    return {
      sessionId: 'weekend_synthetics',
      sessionTitle: 'Weekend Synthetics Active',
      pillLabel: 'Weekend Closed · 24/7 Synthetics',
      pillTone: 'rose',
      marketsLocked: true,
      lockedNotice:
        'Traditional Forex, Gold & Indices are closed for the weekend. Switched to 24/7 Synthetic Indices.',
      autoMode: '24/7 Synthetics',
      defaultSymbol: 'Step Index',
      secondarySymbol: 'Volatility 25 (1s)',
      guidanceHeadline: 'Steady Weekend Trend on Step Index',
      guidanceDetail:
        'Step Index moves in clean, predictable 0.1-point steps without weekend spread gaps, making it ideal for calm Saturday and Sunday sessions.',
      nextSessionLabel,
      countdownSeconds,
      isWeekend: true,
    };
  }

  // Mon–Fri 10:00–12:00 SAST: London Open
  if (minutesSinceMidnight >= 10 * 60 && minutesSinceMidnight < 12 * 60) {
    const remaining = 12 * 3600 - (minutesSinceMidnight * 60 + parts.second);
    return {
      sessionId: 'london_open',
      sessionTitle: 'London Open Window',
      pillLabel: 'London Open · 10:00–12:00 SAST',
      pillTone: 'mint',
      marketsLocked: false,
      lockedNotice: null,
      autoMode: 'Scalping',
      defaultSymbol: 'EUR/USD',
      secondarySymbol: 'GBP/USD',
      guidanceHeadline: 'Crisp Morning Momentum in London',
      guidanceDetail:
        'European banks are opening liquidity right now, giving EUR/USD and GBP/USD clean directional pushes with tight spreads.',
      nextSessionLabel: 'NY Overlap (15:30 SAST)',
      countdownSeconds: remaining,
      isWeekend: false,
    };
  }

  // Mon–Fri 15:30–18:30 SAST: NY Overlap
  if (minutesSinceMidnight >= 15 * 60 + 30 && minutesSinceMidnight < 18 * 60 + 30) {
    const remaining = 18 * 3600 + 30 * 60 - (minutesSinceMidnight * 60 + parts.second);
    return {
      sessionId: 'ny_overlap',
      sessionTitle: 'New York Overlap Window',
      pillLabel: 'NY Overlap · 15:30–18:30 SAST',
      pillTone: 'mint',
      marketsLocked: false,
      lockedNotice: null,
      autoMode: 'Intraday',
      defaultSymbol: 'XAU/USD',
      secondarySymbol: 'US100',
      guidanceHeadline: 'Peak Liquidity on Gold & US100',
      guidanceDetail:
        'London and New York desks are active together, producing strong follow-through moves on XAU/USD and US100.',
      nextSessionLabel: 'Session Close (18:30 SAST)',
      countdownSeconds: remaining,
      isWeekend: false,
    };
  }

  // Mon–Fri 23:00–02:00 SAST: Forex Dead Zone
  if (minutesSinceMidnight >= 23 * 60 || minutesSinceMidnight < 2 * 60) {
    const remaining =
      minutesSinceMidnight >= 23 * 60
        ? 26 * 3600 - (minutesSinceMidnight * 60 + parts.second)
        : 2 * 3600 - (minutesSinceMidnight * 60 + parts.second);
    return {
      sessionId: 'dead_zone',
      sessionTitle: 'Forex Dead Zone Guard',
      pillLabel: 'Dead Zone · Forex Blocked',
      pillTone: 'rose',
      marketsLocked: true,
      lockedNotice:
        'Rollover spreads widen between 23:00 and 02:00 SAST. Forex pairs are blocked; 24/7 Volatility 25 (1s) is active.',
      autoMode: '24/7 Synthetics',
      defaultSymbol: 'Volatility 25 (1s)',
      secondarySymbol: 'Step Index',
      guidanceHeadline: 'Protected From Late-Night Spread Spikes',
      guidanceDetail:
        'Traditional Forex pairs are paused to protect your balance from rollover slippage while Volatility 25 (1s) stays liquid.',
      nextSessionLabel: 'London Open (10:00 SAST)',
      countdownSeconds: remaining,
      isWeekend: false,
    };
  }

  // Off-Peak / Choppy Hours -> Standby Anti-FOMO
  const { nextSessionLabel, countdownSeconds } = secondsUntilTarget(
    parts.weekdayIndex,
    minutesSinceMidnight,
    parts.second
  );

  return {
    sessionId: 'standby',
    sessionTitle: 'Quiet Market Standby',
    pillLabel: 'Off-Peak · Anti-FOMO Guard',
    pillTone: 'lavender',
    marketsLocked: false,
    lockedNotice: null,
    autoMode: 'Swing',
    defaultSymbol: 'Volatility 25 (1s)',
    secondarySymbol: 'Step Index',
    guidanceHeadline: 'Nothing to Do Right Now',
    guidanceDetail:
      'Price is drifting sideways between major sessions. Protecting your capital by waiting for London or New York liquidity is a winning move.',
    nextSessionLabel,
    countdownSeconds,
    isWeekend: false,
  };
}

export function resolveEffectiveSymbol(
  selectedSymbol: MarketSymbol,
  sessionState: SessionState,
  autoSession: boolean
): ConcreteSymbol {
  if (autoSession || selectedSymbol === 'Auto-Best') {
    return sessionState.defaultSymbol;
  }
  if (sessionState.marketsLocked && isTraditionalMarketSymbol(selectedSymbol)) {
    return sessionState.defaultSymbol;
  }
  return selectedSymbol;
}
