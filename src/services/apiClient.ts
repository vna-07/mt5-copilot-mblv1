import {
  getSASTParts,
  getSimulatedSASTDate,
  resolveEffectiveSymbol,
  resolveSessionState,
} from '../engine/sastSession.ts';
import type {
  MarketSymbol,
  SASTTimeParts,
  SessionState,
  SimulatorPreset,
  TradingMode,
} from '../engine/sastSession.ts';
import { buildSignalSetup } from '../engine/tradeCalculator.ts';
import type { SignalSetup } from '../engine/tradeCalculator.ts';

/**
 * Single toggle to switch between the live backend API (/api/* or FastAPI URL)
 * and local deterministic preview computation.
 */
export const USE_LIVE_API = true;
export const API_BASE_URL = '';

export interface AuthSessionResponse {
  authenticated: boolean;
  rateLimit: {
    locked: boolean;
    remainingSeconds: number;
    attempts: number;
  };
}

export interface SignalCurrentResponse {
  tz: 'Africa/Johannesburg';
  window: 'LONDON' | 'NY_OVERLAP' | 'DEAD_ZONE' | 'WEEKEND_SYNTHETICS' | 'STANDBY';
  session: SessionState;
  sastParts: SASTTimeParts;
  setup: {
    symbol: string;
    direction: 'BUY' | 'SELL';
    entry: number;
    sl: number;
    tp1: number;
    tp2: number;
    reasonPlain: string;
    reasonTechnical: string[];
  };
  fullSetup: SignalSetup;
  serverTimestampMs: number;
}

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

export async function fetchAuthSession(): Promise<AuthSessionResponse> {
  if (!USE_LIVE_API) {
    return {
      authenticated: false,
      rateLimit: { locked: false, remainingSeconds: 0, attempts: 0 },
    };
  }
  const res = await fetch(`${API_BASE_URL}/api/auth/session`, {
    credentials: 'include',
  });
  if (!res.ok) {
    return {
      authenticated: false,
      rateLimit: { locked: false, remainingSeconds: 0, attempts: 0 },
    };
  }
  return res.json();
}

export async function verifyPinWithServer(pin: string): Promise<{
  authenticated: boolean;
  error?: string;
  remainingSeconds: number;
  attempts: number;
}> {
  const res = await fetch(`${API_BASE_URL}/api/auth/verify-pin`, {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({ pin }),
  });
  const data = await res.json();
  return {
    authenticated: Boolean(data.authenticated),
    error: data.error,
    remainingSeconds: Number(data.remainingSeconds || 0),
    attempts: Number(data.attempts || 0),
  };
}

export async function registerDevicePasskey(deviceId: string): Promise<{
  registered: boolean;
  deviceId: string;
  passkeyToken: string;
}> {
  const res = await fetch(`${API_BASE_URL}/api/auth/passkey/register`, {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({ deviceId }),
  });
  if (!res.ok) {
    throw new Error('Could not bind passkey on server');
  }
  return res.json();
}

export async function unlockWithDevicePasskey(
  deviceId: string,
  passkeyToken: string
): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/api/auth/passkey/unlock`, {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({ deviceId, passkeyToken }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data.authenticated);
}

export async function logoutSession(): Promise<void> {
  await fetch(`${API_BASE_URL}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
  });
}

export async function fetchCurrentSignal(params: {
  preset: SimulatorPreset;
  symbol: MarketSymbol;
  autoSession: boolean;
  mode: TradingMode;
  balanceUSD: number;
  riskPercent: number;
  tickStep: number;
}): Promise<SignalCurrentResponse> {
  if (USE_LIVE_API) {
    const query = new URLSearchParams({
      tz: 'Africa/Johannesburg',
      preset: params.preset,
      symbol: params.symbol,
      autoSession: String(params.autoSession),
      mode: params.mode,
      balance: String(params.balanceUSD),
      risk: String(params.riskPercent),
      tick: String(params.tickStep),
    });

    const res = await fetch(`${API_BASE_URL}/api/signal/current?${query.toString()}`, {
      credentials: 'include',
    });
    if (res.ok) {
      return res.json();
    }
    if (res.status === 401) {
      throw new Error('SESSION_LOCKED');
    }
  }

  // Deterministic local fallback when USE_LIVE_API is false
  const activeDate = getSimulatedSASTDate(params.preset, new Date());
  const sastParts = getSASTParts(activeDate);
  const session = resolveSessionState(activeDate);
  const effectiveMode = params.autoSession ? session.autoMode : params.mode;
  const effectiveSymbol = resolveEffectiveSymbol(params.symbol, session, params.autoSession);
  const fullSetup = buildSignalSetup({
    symbol: effectiveSymbol,
    mode: effectiveMode,
    sessionState: session,
    balanceUSD: params.balanceUSD,
    riskPercent: params.riskPercent,
    tickStep: params.tickStep,
    updatedAtLabel: sastParts.formattedTime,
    serverTimestampMs: Date.now(),
  });

  return {
    tz: 'Africa/Johannesburg',
    window: 'STANDBY',
    session,
    sastParts,
    setup: {
      symbol: fullSetup.symbol,
      direction: fullSetup.direction,
      entry: fullSetup.entry,
      sl: fullSetup.stopLoss,
      tp1: fullSetup.tp1,
      tp2: fullSetup.tp2,
      reasonPlain: fullSetup.plainEnglishSummary,
      reasonTechnical: fullSetup.botReasons,
    },
    fullSetup,
    serverTimestampMs: Date.now(),
  };
}

export async function acknowledgeTradeEntry(setup: SignalSetup): Promise<{
  acknowledged: boolean;
  monitorId: string;
}> {
  if (!USE_LIVE_API) {
    return { acknowledged: true, monitorId: 'local-monitor' };
  }
  const res = await fetch(`${API_BASE_URL}/api/trade/acknowledge`, {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({
      symbol: setup.symbol,
      direction: setup.direction,
      entry: setup.entry,
      stopLoss: setup.stopLoss,
      tp1: setup.tp1,
      tp2: setup.tp2,
    }),
  });
  if (!res.ok) {
    throw new Error('Failed to acknowledge trade');
  }
  return res.json();
}

export async function registerPushSubscription(
  subscription: PushSubscriptionJSON
): Promise<{ subscribed: boolean }> {
  if (!USE_LIVE_API) {
    return { subscribed: true };
  }
  const res = await fetch(`${API_BASE_URL}/api/push/subscribe`, {
    method: 'POST',
    credentials: 'include',
    headers: DEFAULT_HEADERS,
    body: JSON.stringify({ subscription }),
  });
  if (!res.ok) {
    throw new Error('Failed to save push subscription');
  }
  return res.json();
}
