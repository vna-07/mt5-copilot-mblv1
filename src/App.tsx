import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  ChevronDown,
  Clock,
  Fingerprint,
  Lock,
  ShieldCheck,
  Vibrate,
  WifiOff,
} from 'lucide-react';
import { PreBootVeil } from './components/PreBootVeil';
import { PasscodeLockScreen } from './components/PasscodeLockScreen';
import { SkeletonCockpit } from './components/SkeletonCockpit';
import { CandlestickChart } from './components/CandlestickChart';
import { BentoCopyGrid } from './components/BentoCopyGrid';
import { TradeBabysittingCard } from './components/TradeBabysittingCard';
import { MT5GuideSheet } from './components/MT5GuideSheet';
import { MT5ExecutionCoach } from './components/MT5ExecutionCoach';
import { BrokerAdvisorCard } from './components/BrokerAdvisorCard';
import { StrategySelectorCards } from './components/StrategySelectorCards';
import type { StrategyPreset } from './components/StrategySelectorCards';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { NotFoundView } from './components/NotFoundView';
import { WeekendSyntheticsCard } from './components/WeekendSyntheticsCard';
import {
  formatCountdown,
  getSASTParts,
  getSimulatedSASTDate,
  isTraditionalMarketSymbol,
  resolveEffectiveSymbol,
  resolveSessionState,
} from './engine/sastSession';
import type {
  ConcreteSymbol,
  MarketSymbol,
  SimulatorPreset,
  TradingMode,
} from './engine/sastSession';
import {
  buildSignalSetup,
  formatPrice,
  SYMBOL_SPECS,
  usdToZar,
} from './engine/tradeCalculator';
import type { SignalSetup } from './engine/tradeCalculator';
import {
  createFreshDisciplineState,
  isDailyRestModeActive,
  normalizeDisciplineForToday,
  recordTradeOutcome,
} from './engine/disciplineTracker';
import type { DailyDisciplineState, TradeOutcome } from './engine/disciplineTracker';
import {
  acknowledgeTradeEntry,
  fetchAuthSession,
  fetchCurrentSignal,
  logoutSession,
  registerDevicePasskey,
} from './services/apiClient';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  playSilkWhoosh,
  playTpHitChime,
} from './utils/audioHaptics';
import type { FeedbackMode } from './utils/audioHaptics';

const STORAGE_KEYS = {
  balanceUSD: 'mbali_balance_usd',
  riskPct: 'mbali_risk_pct',
  currency: 'mbali_display_currency',
  feedbackMode: 'mbali_feedback_mode',
  discipline: 'mbali_daily_discipline',
  lastSavedSetup: 'mbali_last_saved_setup',
  biometric: 'mbali_biometric_passkey',
};

const SIMULATOR_OPTIONS: Array<{ id: SimulatorPreset; label: string }> = [
  { id: 'live', label: 'Live SAST' },
  { id: 'london_open', label: 'London Open' },
  { id: 'ny_overlap', label: 'NY Overlap' },
  { id: 'dead_zone', label: 'Dead Zone' },
  { id: 'weekend_synthetics', label: 'Weekend Synthetics' },
  { id: 'standby', label: 'Standby' },
  { id: 'offline_freeze', label: 'Offline Freeze' },
  { id: 'not_found', label: '404' },
];

const TRADING_MODES: TradingMode[] = [
  'Scalping',
  'Intraday',
  'Swing',
  '24/7 Synthetics',
];

const SYMBOL_OPTIONS: MarketSymbol[] = [
  'Auto-Best',
  'Step Index',
  'Volatility 25 (1s)',
  'Volatility 10 (1s)',
  'EUR/USD',
  'GBP/USD',
  'XAU/USD',
  'US100',
];

type AuthPhase = 'booting' | 'locked' | 'skeleton' | 'unlocked';

function readStoredJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const isBrowserOnline = useOnlineStatus();

  const [authPhase, setAuthPhase] = useState<AuthPhase>('booting');
  const [rateLimitInit, setRateLimitInit] = useState({ seconds: 0, attempts: 0 });
  const [privacyLockReason, setPrivacyLockReason] = useState<string | null>(null);

  const [simulatorPreset, setSimulatorPreset] = useState<SimulatorPreset>(() => {
    const path = typeof window !== 'undefined' ? window.location.pathname : '/';
    return path !== '/' && path !== '/index.html' ? 'not_found' : 'live';
  });

  const [autoSession, setAutoSession] = useState<boolean>(true);
  const [manualMode, setManualMode] = useState<TradingMode>('Scalping');
  const [selectedSymbol, setSelectedSymbol] = useState<MarketSymbol>('Auto-Best');
  const [activeStrategyId, setActiveStrategyId] = useState<StrategyPreset['id'] | null>(null);
  const [orderMode, setOrderMode] = useState<'single' | 'split'>('split');

  const [balanceUSD, setBalanceUSD] = useState<number>(() =>
    readStoredJSON<number>(STORAGE_KEYS.balanceUSD, 100)
  );
  const [riskPercent, setRiskPercent] = useState<number>(() =>
    readStoredJSON<number>(STORAGE_KEYS.riskPct, 1)
  );
  const [displayCurrency, setDisplayCurrency] = useState<'USD' | 'ZAR'>(() =>
    readStoredJSON<'USD' | 'ZAR'>(STORAGE_KEYS.currency, 'USD')
  );
  const [feedbackMode, setFeedbackMode] = useState<FeedbackMode>(() =>
    readStoredJSON<FeedbackMode>(STORAGE_KEYS.feedbackMode, 'sound_haptics')
  );

  const [discipline, setDiscipline] = useState<DailyDisciplineState>(() =>
    normalizeDisciplineForToday(
      readStoredJSON<DailyDisciplineState | null>(STORAGE_KEYS.discipline, null)
    )
  );

  const [biometricBound, setBiometricBound] = useState<{
    deviceId: string;
    passkeyToken: string;
  } | null>(() => readStoredJSON(STORAGE_KEYS.biometric, null));

  const [lastSavedSetup, setLastSavedSetup] = useState<SignalSetup | null>(() =>
    readStoredJSON<SignalSetup | null>(STORAGE_KEYS.lastSavedSetup, null)
  );

  const [tickCount, setTickCount] = useState<number>(0);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [lastTickReceivedMs, setLastTickReceivedMs] = useState<number>(() => Date.now());
  const [liveSignal, setLiveSignal] = useState<SignalSetup | null>(null);

  const [whyOpen, setWhyOpen] = useState<boolean>(false);
  const [mt5GuideOpen, setMt5GuideOpen] = useState<boolean>(false);
  const [inTrade, setInTrade] = useState<boolean>(false);
  const [tp1Hit, setTp1Hit] = useState<boolean>(false);
  const [acknowledging, setAcknowledging] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const hiddenAtMsRef = useRef<number | null>(null);
  const lastActivityMsRef = useRef<number>(Date.now());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.balanceUSD, JSON.stringify(balanceUSD));
      localStorage.setItem(STORAGE_KEYS.riskPct, JSON.stringify(riskPercent));
      localStorage.setItem(STORAGE_KEYS.currency, JSON.stringify(displayCurrency));
      localStorage.setItem(STORAGE_KEYS.feedbackMode, JSON.stringify(feedbackMode));
      localStorage.setItem(STORAGE_KEYS.discipline, JSON.stringify(discipline));
    } catch {
      // Ignore storage quota errors
    }
  }, [balanceUSD, riskPercent, displayCurrency, feedbackMode, discipline]);

  useEffect(() => {
    fetchAuthSession()
      .then((res) => {
        setRateLimitInit({
          seconds: res.rateLimit.remainingSeconds,
          attempts: res.rateLimit.attempts,
        });
        if (res.authenticated) {
          setAuthPhase('unlocked');
        }
      })
      .catch(() => {});
  }, []);

  const handleLockNow = useCallback(async (reason: string | null = null) => {
    try {
      await logoutSession();
    } catch {
      // Ignore network errors while locking locally
    }
    setPrivacyLockReason(reason);
    setAuthPhase('locked');
  }, []);

  // Multi-Trigger Privacy Curtain: 3-min inactivity + >90s tab switch (Page Visibility API)
  useEffect(() => {
    if (authPhase !== 'unlocked') return;

    const markActive = () => {
      lastActivityMsRef.current = Date.now();
    };

    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtMsRef.current = Date.now();
      } else if (document.visibilityState === 'visible') {
        if (hiddenAtMsRef.current && Date.now() - hiddenAtMsRef.current > 90_000) {
          void handleLockNow('Session Locked • Enter PIN 2010');
        }
        hiddenAtMsRef.current = null;
        lastActivityMsRef.current = Date.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);

    const inactivityTimer = setInterval(() => {
      if (Date.now() - lastActivityMsRef.current > 180_000) {
        void handleLockNow('Session Locked • Enter PIN 2010');
      }
    }, 5000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(inactivityTimer);
    };
  }, [authPhase, handleLockNow]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setNowDate(now);
      setTickCount((c) => c + 1);
      setDiscipline((prev) => normalizeDisciplineForToday(prev, now));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const simulatedDate = useMemo(() => {
    if (
      simulatorPreset === 'live' ||
      simulatorPreset === 'offline_freeze' ||
      simulatorPreset === 'not_found'
    ) {
      return nowDate;
    }
    const base = getSimulatedSASTDate(simulatorPreset, nowDate);
    return new Date(base.getTime() + (tickCount % 60) * 1000);
  }, [simulatorPreset, nowDate, tickCount]);

  const sastParts = useMemo(() => getSASTParts(simulatedDate), [simulatedDate]);
  const sessionState = useMemo(() => resolveSessionState(simulatedDate), [simulatedDate]);
  const effectiveMode = autoSession ? sessionState.autoMode : manualMode;
  const effectiveSymbol = resolveEffectiveSymbol(selectedSymbol, sessionState, autoSession);

  const isManualOfflineFreeze = simulatorPreset === 'offline_freeze';
  const [tickAgeMs, setTickAgeMs] = useState<number>(0);

  useEffect(() => {
    if (authPhase !== 'unlocked') return;
    if (isManualOfflineFreeze || !isBrowserOnline) return;

    let cancelled = false;
    fetchCurrentSignal({
      preset: simulatorPreset,
      symbol: selectedSymbol,
      autoSession,
      mode: effectiveMode,
      balanceUSD,
      riskPercent,
      tickStep: tickCount,
    })
      .then((res) => {
        if (cancelled) return;
        setLiveSignal(res.fullSetup);
        setLastTickReceivedMs(Date.now());
        setTickAgeMs(0);
        setLastSavedSetup(res.fullSetup);
        try {
          localStorage.setItem(STORAGE_KEYS.lastSavedSetup, JSON.stringify(res.fullSetup));
        } catch {
          // Ignore storage error
        }
      })
      .catch((err: Error) => {
        if (err.message === 'SESSION_LOCKED') {
          void handleLockNow('Session Locked • Enter PIN 2010');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    authPhase,
    simulatorPreset,
    selectedSymbol,
    autoSession,
    effectiveMode,
    balanceUSD,
    riskPercent,
    tickCount,
    isManualOfflineFreeze,
    isBrowserOnline,
    handleLockNow,
  ]);

  useEffect(() => {
    const checker = setInterval(() => {
      setTickAgeMs(Date.now() - lastTickReceivedMs);
    }, 1000);
    return () => clearInterval(checker);
  }, [lastTickReceivedMs]);

  const offlineFrozen = isManualOfflineFreeze || !isBrowserOnline || tickAgeMs > 5500;

  const activeSetup: SignalSetup = useMemo(() => {
    if (offlineFrozen && lastSavedSetup) {
      return lastSavedSetup;
    }
    if (liveSignal && liveSignal.symbol === effectiveSymbol && liveSignal.mode === effectiveMode) {
      return liveSignal;
    }
    return buildSignalSetup({
      symbol: effectiveSymbol,
      mode: effectiveMode,
      sessionState,
      balanceUSD,
      riskPercent,
      tickStep: tickCount,
      updatedAtLabel: sastParts.formattedTime,
    });
  }, [
    offlineFrozen,
    lastSavedSetup,
    liveSignal,
    effectiveSymbol,
    effectiveMode,
    sessionState,
    balanceUSD,
    riskPercent,
    tickCount,
    sastParts.formattedTime,
  ]);

  const dailyRest = isDailyRestModeActive(discipline);

  const handleUnlockSuccess = () => {
    setPrivacyLockReason(null);
    setAuthPhase('skeleton');
    setLastTickReceivedMs(Date.now());
    setTimeout(() => {
      setAuthPhase('unlocked');
    }, 420);
  };

  const cycleFeedbackMode = () => {
    const next: FeedbackMode =
      feedbackMode === 'sound_haptics'
        ? 'haptics_only'
        : feedbackMode === 'haptics_only'
          ? 'muted'
          : 'sound_haptics';
    setFeedbackMode(next);
    if (next === 'sound_haptics') {
      playSilkWhoosh(next);
      showToast('Audio + Haptics enabled');
    } else if (next === 'haptics_only') {
      showToast('Haptics Only enabled');
    } else {
      showToast('Sound & Haptics muted');
    }
  };

  const handleEnableBiometric = async () => {
    try {
      const deviceId = biometricBound?.deviceId || crypto.randomUUID();
      if (
        typeof window !== 'undefined' &&
        window.PublicKeyCredential &&
        navigator.credentials &&
        typeof navigator.credentials.create === 'function'
      ) {
        try {
          const challenge = new Uint8Array(16);
          crypto.getRandomValues(challenge);
          const userId = new Uint8Array(16);
          crypto.getRandomValues(userId);
          await navigator.credentials.create({
            publicKey: {
              challenge,
              rp: { name: 'Mbali SAST Co-Pilot' },
              user: { id: userId, name: 'mbali@sast.local', displayName: 'Mbali' },
              pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
              authenticatorSelection: { userVerification: 'preferred' },
              timeout: 15000,
            },
          });
        } catch {
          // Bind local device passkey token cleanly
        }
      }
      const res = await registerDevicePasskey(deviceId);
      const bound = { deviceId: res.deviceId, passkeyToken: res.passkeyToken };
      setBiometricBound(bound);
      localStorage.setItem(STORAGE_KEYS.biometric, JSON.stringify(bound));
      showToast('Face ID / Touch ID enabled for this device ✓');
    } catch {
      showToast('Could not bind device passkey right now.');
    }
  };

  const handleSelectStrategy = (preset: StrategyPreset) => {
    playSilkWhoosh(feedbackMode);
    setActiveStrategyId(preset.id);
    setAutoSession(false);
    const chosenSymbol =
      sessionState.marketsLocked && isTraditionalMarketSymbol(preset.preferredSymbol)
        ? preset.fallbackSymbol
        : preset.preferredSymbol;
    setSelectedSymbol(chosenSymbol);
    setManualMode(
      sessionState.marketsLocked && isTraditionalMarketSymbol(preset.preferredSymbol)
        ? '24/7 Synthetics'
        : preset.mode
    );
    showToast(`${preset.title} loaded (${chosenSymbol})`);
  };

  const handleEnterTrade = async () => {
    if (offlineFrozen) return;
    setAcknowledging(true);
    try {
      await acknowledgeTradeEntry(activeSetup);
      setInTrade(true);
      setTp1Hit(false);
      showToast('Trade monitor active. Watch TP1 for breakeven alert.');
    } catch {
      setInTrade(true);
      setTp1Hit(false);
    } finally {
      setAcknowledging(false);
    }
  };

  const handleSimulateTp1 = () => {
    playTpHitChime(feedbackMode);
    setTp1Hit(true);
  };

  const handleCompleteTrade = (outcome: TradeOutcome) => {
    const next = recordTradeOutcome(
      discipline,
      {
        symbol: activeSetup.symbol,
        direction: activeSetup.direction,
        outcome,
      },
      nowDate
    );
    setDiscipline(next);
    setInTrade(false);
    setTp1Hit(false);
    showToast(
      outcome === 'WIN'
        ? `Win logged (${next.setupsUsedToday}/2 setups used today)`
        : `Stop-Loss logged (${next.setupsUsedToday}/2 setups used today)`
    );
  };

  const handleSelectSimulator = (preset: SimulatorPreset) => {
    playSilkWhoosh(feedbackMode);
    setSimulatorPreset(preset);
    setInTrade(false);
    setTp1Hit(false);
    setActiveStrategyId(null);
    if (
      preset === 'london_open' ||
      preset === 'ny_overlap' ||
      preset === 'dead_zone' ||
      preset === 'weekend_synthetics'
    ) {
      setAutoSession(true);
      setSelectedSymbol('Auto-Best');
    }
    if (preset !== 'offline_freeze') {
      setLastTickReceivedMs(Date.now());
      setTickAgeMs(0);
    }
  };

  const sessionPillClasses =
    sessionState.pillTone === 'mint'
      ? 'border-[#10B981]/35 bg-[#10B981]/12 text-[#10B981]'
      : sessionState.pillTone === 'rose'
        ? 'border-[#FB7185]/35 bg-[#FB7185]/12 text-[#FB7185]'
        : 'border-[#F9A8D4]/35 bg-[#F9A8D4]/12 text-[#FBCFE8]';

  const spec = SYMBOL_SPECS[activeSetup.symbol];

  const feedbackLabel =
    feedbackMode === 'sound_haptics'
      ? 'Sound + Haptics'
      : feedbackMode === 'haptics_only'
        ? 'Haptics Only'
        : 'Muted';

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#0B0810] text-[#FFF9FC]">
      {/* Artistic Light-Pink, Champagne Gold & Soft Orchid Ambient Mesh Glow Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-44 -left-36 h-[480px] w-[480px] rounded-full blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(249, 168, 212, 0.14) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 -right-36 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(232, 121, 249, 0.08) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-44 left-1/4 h-[460px] w-[460px] rounded-full blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(253, 230, 138, 0.09) 0%, transparent 70%)',
        }}
      />

      {authPhase === 'booting' && (
        <PreBootVeil
          onComplete={() =>
            setAuthPhase((curr) => (curr === 'unlocked' ? 'unlocked' : 'locked'))
          }
        />
      )}

      {authPhase === 'locked' && (
        <PasscodeLockScreen
          feedbackMode={feedbackMode}
          initialRateLimitSeconds={rateLimitInit.seconds}
          initialAttempts={rateLimitInit.attempts}
          privacyReason={privacyLockReason}
          biometricBound={biometricBound}
          onUnlockSuccess={handleUnlockSuccess}
        />
      )}

      {authPhase === 'skeleton' && <SkeletonCockpit />}

      {authPhase === 'unlocked' && (
        <div className="reveal-silk relative z-10 flex min-h-screen flex-col pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {/* Compact Sticky Header (<= 15% mobile height) */}
          <header className="sticky top-0 z-30 border-b border-[rgba(251,207,232,0.12)] bg-[#0B0810]/85 backdrop-blur-xl">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-base font-bold tracking-tight text-[#FFF9FC] whitespace-nowrap shrink-0 sm:text-lg">
                  Mbali
                </span>
                <span aria-hidden="true" className="text-[#B8A4B3]/50">
                  ·
                </span>
                <span
                  data-testid="sast-clock"
                  className="font-mono text-xs font-medium tabular-nums text-[#FFF9FC] whitespace-nowrap shrink-0 sm:text-sm"
                >
                  {sastParts.formattedTime} SAST
                </span>
                <span className="hidden text-xs text-[#B8A4B3] whitespace-nowrap md:inline">
                  {sastParts.formattedDate}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  data-testid="session-pill"
                  className={`hidden items-center rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap sm:inline-flex ${sessionPillClasses}`}
                >
                  {sessionState.pillLabel}
                </span>

                <span
                  data-testid="discipline-counter"
                  className="pill-glass hidden items-center rounded-full px-3 py-1 font-mono text-xs tabular-nums text-[#FFF9FC] whitespace-nowrap md:inline-flex"
                >
                  {discipline.setupsUsedToday} / {discipline.maxSetupsPerDay} Setups
                </span>

                {/* 3-State Header Bell: Sound + Haptics / Haptics Only / Muted */}
                <button
                  type="button"
                  onClick={cycleFeedbackMode}
                  aria-label={`Audio and haptics mode: ${feedbackLabel}`}
                  title={feedbackLabel}
                  className="pill-glass flex h-12 w-12 items-center justify-center rounded-full text-[#F9A8D4] transition-colors hover:bg-[#F9A8D4]/15 shrink-0"
                >
                  {feedbackMode === 'sound_haptics' ? (
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  ) : feedbackMode === 'haptics_only' ? (
                    <Vibrate className="h-4 w-4 text-[#FBCFE8]" aria-hidden="true" />
                  ) : (
                    <BellOff className="h-4 w-4 text-[#B8A4B3]" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleLockNow('Session Locked • Enter PIN 2010')}
                  aria-label="Lock Now"
                  className="pill-glass flex min-h-[48px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[#FFF9FC] transition-colors hover:bg-[#F9A8D4]/15 whitespace-nowrap shrink-0"
                >
                  <Lock className="h-3.5 w-3.5 text-[#F9A8D4]" aria-hidden="true" />
                  <span>Lock</span>
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7">
            {/* Mobile Session & Discipline Strip */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:hidden">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold ${sessionPillClasses}`}
              >
                {sessionState.pillLabel}
              </span>
              <span className="font-mono text-xs tabular-nums text-[#B8A4B3]">
                Today: {discipline.setupsUsedToday}/{discipline.maxSetupsPerDay} Setups
              </span>
            </div>

            <PWAInstallBanner onStatusToast={showToast} />

            {/* Quick-Test Simulator Pills */}
            <section aria-label="Session state simulator" className="mb-5">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {SIMULATOR_OPTIONS.map((opt) => {
                  const active = simulatorPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectSimulator(opt.id)}
                      className={`min-h-[48px] rounded-full px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border border-[#F9A8D4]/60 bg-[#F9A8D4]/20 text-[#FFF9FC]'
                          : 'pill-glass text-[#B8A4B3] hover:text-[#FFF9FC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {simulatorPreset === 'not_found' ? (
              <NotFoundView
                onRecover={() => {
                  if (window.location.pathname !== '/') {
                    window.history.replaceState({}, '', '/');
                  }
                  setSimulatorPreset('live');
                }}
              />
            ) : (
              <div className="space-y-5">
                {offlineFrozen && (
                  <div
                    data-testid="offline-freeze-banner"
                    role="status"
                    className="bento-glass flex flex-wrap items-center justify-between gap-3 rounded-[24px] border-[#FB7185]/35 bg-[#FB7185]/[0.08] p-4 sm:px-5"
                  >
                    <div className="flex items-center gap-3">
                      <WifiOff className="h-5 w-5 shrink-0 text-[#FB7185]" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#FFF9FC]">
                          Offline Safe Freeze Active
                        </p>
                        <p className="text-xs text-[#B8A4B3]">
                          Live price ticks stalled &gt;5s. Copy tiles are locked while keeping your Last Saved Setup visible.
                        </p>
                      </div>
                    </div>
                    {isManualOfflineFreeze && (
                      <button
                        type="button"
                        onClick={() => handleSelectSimulator('live')}
                        className="pill-glass min-h-[48px] rounded-full px-4 text-xs font-semibold text-[#FFF9FC] hover:bg-[#F9A8D4]/15"
                      >
                        Resume Live Feed
                      </button>
                    )}
                  </div>
                )}

                {sessionState.marketsLocked && sessionState.lockedNotice && (
                  <div
                    data-testid="markets-locked-notice"
                    className="bento-glass rounded-[24px] border-[#FB7185]/30 bg-[#FB7185]/[0.06] px-5 py-3.5 text-sm text-[#FFF9FC]"
                  >
                    <span className="font-semibold text-[#FB7185]">
                      {sessionState.isWeekend ? 'Weekend Closed Guard: ' : 'Markets Closed Guard: '}
                    </span>
                    <span className="text-[#B8A4B3]">{sessionState.lockedNotice}</span>
                  </div>
                )}

                {dailyRest.locked ? (
                  <section
                    data-testid="daily-rest-card"
                    className="bento-glass rounded-[28px] p-6 text-center sm:p-8"
                  >
                    <div className="pill-glass mx-auto flex h-14 w-14 items-center justify-center rounded-full text-[#F9A8D4]">
                      <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h2 className="mt-4 text-2xl font-semibold text-[#FFF9FC] [text-wrap:balance]">
                      Daily Limit Reached — Rest Until 10:00 SAST
                    </h2>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#B8A4B3]">
                      {dailyRest.reason}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3 font-mono text-xs tabular-nums text-[#FFF9FC]">
                      <span>Setups Used: {discipline.setupsUsedToday}/2</span>
                      <span aria-hidden="true" className="text-[#B8A4B3]">·</span>
                      <span>Next Window: {sessionState.nextSessionLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDiscipline(createFreshDisciplineState(nowDate))}
                      className="pill-glass mt-6 inline-flex min-h-[48px] items-center justify-center rounded-full px-6 text-xs font-semibold text-[#B8A4B3] hover:text-[#FFF9FC]"
                    >
                      Reset Today&apos;s Log (Preview)
                    </button>
                  </section>
                ) : (
                  <>
                    {/* Strategy Selector Cards */}
                    <StrategySelectorCards
                      activeStrategyId={activeStrategyId}
                      sessionState={sessionState}
                      onSelectStrategy={handleSelectStrategy}
                    />

                    {/* Built-In Broker Advisor Card */}
                    <BrokerAdvisorCard activeSymbol={activeSetup.symbol} />

                    {/* Mode, Symbol, Auto-Session & USD/ZAR Balance Controls */}
                    <section className="bento-glass rounded-[28px] p-4 sm:p-5">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                        <div
                          role="group"
                          aria-label="Trading Mode"
                          className="flex flex-wrap gap-2"
                        >
                          {TRADING_MODES.map((m) => {
                            const isActive = effectiveMode === m;
                            return (
                              <button
                                key={m}
                                type="button"
                                onClick={() => {
                                  playSilkWhoosh(feedbackMode);
                                  setActiveStrategyId(null);
                                  setAutoSession(false);
                                  setManualMode(m);
                                }}
                                className={`min-h-[48px] rounded-full px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                                  isActive
                                    ? 'border border-[#F9A8D4]/60 bg-[#F9A8D4]/20 text-[#FFF9FC]'
                                    : 'pill-glass text-[#B8A4B3] hover:text-[#FFF9FC]'
                                }`}
                              >
                                {m}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <label className="sr-only" htmlFor="symbol-select">
                            Trading Symbol
                          </label>
                          <select
                            id="symbol-select"
                            value={autoSession ? 'Auto-Best' : selectedSymbol}
                            onChange={(e) => {
                              const val = e.target.value as MarketSymbol;
                              setActiveStrategyId(null);
                              setSelectedSymbol(val);
                              setAutoSession(val === 'Auto-Best');
                            }}
                            className="pill-glass min-h-[48px] rounded-full bg-[#150F1D] px-4 text-xs font-semibold text-[#FFF9FC] focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
                          >
                            {SYMBOL_OPTIONS.map((sym) => {
                              const locked =
                                sym !== 'Auto-Best' &&
                                sessionState.marketsLocked &&
                                isTraditionalMarketSymbol(sym);
                              return (
                                <option key={sym} value={sym} disabled={locked}>
                                  {sym === 'Auto-Best'
                                    ? `Auto-Best (${sessionState.defaultSymbol})`
                                    : locked
                                      ? `${sym} (${sessionState.isWeekend ? 'Weekend Closed' : 'Markets Closed'})`
                                      : sym}
                                </option>
                              );
                            })}
                          </select>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={autoSession}
                            onClick={() => {
                              playSilkWhoosh(feedbackMode);
                              setAutoSession((prev) => !prev);
                            }}
                            className={`pill-glass flex min-h-[48px] items-center gap-2 rounded-full px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              autoSession ? 'text-[#10B981]' : 'text-[#B8A4B3]'
                            }`}
                          >
                            <span>Auto-Session</span>
                            <span className="font-mono">{autoSession ? 'ON' : 'OFF'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[rgba(251,207,232,0.12)] pt-4">
                        <div
                          onContextMenu={(e) => e.preventDefault()}
                          className="select-none flex flex-wrap items-center gap-4"
                        >
                          <div>
                            <label
                              htmlFor="balance-input"
                              className="block text-xs text-[#B8A4B3]"
                            >
                              MT5 Account Balance (USD)
                            </label>
                            <div className="mt-1 flex items-center gap-2">
                              <span className="font-mono text-sm text-[#B8A4B3]">$</span>
                              <input
                                id="balance-input"
                                type="number"
                                min={20}
                                max={1000000}
                                step={10}
                                value={balanceUSD}
                                onChange={(e) =>
                                  setBalanceUSD(Math.max(20, Number(e.target.value) || 100))
                                }
                                className="w-24 rounded-xl border border-[rgba(251,207,232,0.2)] bg-black/40 px-2.5 py-2 font-mono text-sm font-semibold tabular-nums text-[#FFF9FC] focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
                              />
                              <span className="font-mono text-xs tabular-nums text-[#B8A4B3]">
                                ≈ R{usdToZar(balanceUSD).toLocaleString('en-ZA')}
                              </span>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="risk-select"
                              className="block text-xs text-[#B8A4B3]"
                            >
                              Risk / Trade
                            </label>
                            <select
                              id="risk-select"
                              value={riskPercent}
                              onChange={(e) => setRiskPercent(Number(e.target.value))}
                              className="mt-1 rounded-xl border border-[rgba(251,207,232,0.2)] bg-[#150F1D] px-2.5 py-2 font-mono text-sm font-semibold tabular-nums text-[#FFF9FC]"
                            >
                              <option value={0.5}>0.5%</option>
                              <option value={1}>1.0%</option>
                              <option value={1.5}>1.5%</option>
                              <option value={2}>2.0%</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setDisplayCurrency((c) => (c === 'USD' ? 'ZAR' : 'USD'))
                            }
                            className="pill-glass min-h-[48px] rounded-full px-4 font-mono text-xs font-semibold text-[#FFF9FC] hover:bg-[#F9A8D4]/15"
                          >
                            Display: {displayCurrency === 'USD' ? 'USD $' : 'ZAR R'}
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleEnableBiometric()}
                            className="pill-glass flex min-h-[48px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#FFF9FC] hover:bg-[#F9A8D4]/15"
                          >
                            <Fingerprint className="h-4 w-4 text-[#F9A8D4]" aria-hidden="true" />
                            <span>
                              {biometricBound ? 'Face ID Enabled ✓' : 'Enable Face ID'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </section>

                    {sessionState.sessionId === 'standby' && autoSession ? (
                      <section
                        data-testid="standby-card"
                        className="bento-glass rounded-[28px] p-6 text-center sm:p-10"
                      >
                        <div className="pill-glass mx-auto flex h-14 w-14 items-center justify-center rounded-full text-[#F9A8D4]">
                          <Clock className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#FFF9FC] [text-wrap:balance] sm:text-3xl">
                          {sessionState.guidanceHeadline}
                        </h2>
                        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#B8A4B3] sm:text-base">
                          {sessionState.guidanceDetail}
                        </p>

                        <div className="mx-auto mt-6 max-w-sm rounded-[24px] border border-[rgba(251,207,232,0.18)] bg-white/[0.03] p-5">
                          <p className="text-xs font-medium text-[#B8A4B3]">
                            Next High-Liquidity SAST Window
                          </p>
                          <p className="mt-1 text-sm font-semibold text-[#FFF9FC]">
                            {sessionState.nextSessionLabel}
                          </p>
                          <p
                            data-testid="standby-countdown"
                            className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#FBCFE8]"
                          >
                            {formatCountdown(sessionState.countdownSeconds)}
                          </p>
                        </div>

                        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setAutoSession(false);
                              setManualMode('24/7 Synthetics');
                              setSelectedSymbol('Step Index');
                            }}
                            className="pill-glass min-h-[48px] rounded-full px-5 text-xs font-semibold text-[#FFF9FC] hover:bg-[#F9A8D4]/15"
                          >
                            Switch to 24/7 Step Index
                          </button>
                          <button
                            type="button"
                            onClick={() => setMt5GuideOpen(true)}
                            className="pill-glass min-h-[48px] rounded-full px-5 text-xs font-semibold text-[#FBCFE8] hover:bg-[#F9A8D4]/15"
                          >
                            Review MT5 Mobile Guide
                          </button>
                        </div>
                      </section>
                    ) : (
                      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        {/* Left 7 cols: Guidance, Chart + Zone Legend, Weekend Rankings */}
                        <div className="space-y-5 lg:col-span-7">
                          <section className="bento-glass rounded-[28px] p-5 sm:p-6">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#B8A4B3]">
                                  <span className="font-semibold text-[#FFF9FC]">
                                    {spec.displayName}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{activeSetup.mode}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    Min Lot {spec.minLot}
                                  </span>
                                </div>
                                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#FFF9FC] sm:text-2xl">
                                  {sessionState.guidanceHeadline}
                                </h2>
                              </div>

                              <span
                                className={`inline-flex min-h-[36px] items-center rounded-full border px-4 text-xs font-bold tracking-wide ${
                                  activeSetup.direction === 'BUY'
                                    ? 'border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]'
                                    : 'border-[#FB7185]/40 bg-[#FB7185]/15 text-[#FB7185]'
                                }`}
                              >
                                {activeSetup.direction} SETUP
                              </span>
                            </div>

                            <p className="mt-3 text-sm leading-relaxed text-[#B8A4B3] sm:text-[15px]">
                              {activeSetup.plainEnglishSummary}
                            </p>

                            <div className="mt-4 border-t border-[rgba(251,207,232,0.12)] pt-3">
                              <button
                                type="button"
                                aria-expanded={whyOpen}
                                onClick={() => setWhyOpen((o) => !o)}
                                className="flex min-h-[48px] w-full items-center justify-between text-left text-xs font-semibold text-[#FBCFE8] hover:text-[#FFF9FC]"
                              >
                                <span>Why did the bot take this?</span>
                                <ChevronDown
                                  className={`h-4 w-4 transition-transform duration-150 ${
                                    whyOpen ? 'rotate-180' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>

                              {whyOpen && (
                                <ul className="mt-2 space-y-2 pb-1 text-xs leading-relaxed text-[#B8A4B3]">
                                  {activeSetup.botReasons.map((reason, idx) => (
                                    <li key={idx}>• {reason}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </section>

                          <section className="bento-glass rounded-[28px] p-5 sm:p-6">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h3 className="text-base font-semibold text-[#FFF9FC]">
                                  Live Price Map · {spec.displayName}
                                </h3>
                                <p className="text-xs text-[#B8A4B3]">
                                  Updated {activeSetup.updatedAtLabel} SAST
                                  {offlineFrozen ? ' · Last Saved Setup (Read-Only)' : ''}
                                </p>
                              </div>
                              <span className="font-mono text-sm font-semibold tabular-nums text-[#FFF9FC]">
                                {formatPrice(activeSetup.entry, spec.decimals)}
                              </span>
                            </div>

                            <CandlestickChart
                              setup={activeSetup}
                              orderMode={orderMode}
                              tp1Hit={tp1Hit}
                            />
                          </section>

                          {(sessionState.isWeekend || effectiveMode === '24/7 Synthetics') && (
                            <WeekendSyntheticsCard
                              activeSymbol={activeSetup.symbol}
                              onSelectSynthetic={(sym: ConcreteSymbol) => {
                                playSilkWhoosh(feedbackMode);
                                setActiveStrategyId(null);
                                setAutoSession(false);
                                setManualMode('24/7 Synthetics');
                                setSelectedSymbol(sym);
                              }}
                            />
                          )}
                        </div>

                        {/* Right 5 cols: 2x2 Tap-to-Copy Bento Grid, Babysitting & 5-Step MT5 Coach */}
                        <div className="space-y-5 lg:col-span-5">
                          <section className="bento-glass rounded-[28px] p-5 sm:p-6">
                            <BentoCopyGrid
                              setup={activeSetup}
                              orderMode={orderMode}
                              onOrderModeChange={setOrderMode}
                              displayCurrency={displayCurrency}
                              offlineFrozen={offlineFrozen}
                              feedbackMode={feedbackMode}
                              tp1Hit={tp1Hit}
                            />

                            <p className="mt-4 text-xs leading-relaxed text-[#B8A4B3]">
                              MT5 symbol tip: Brokers may add a suffix like{' '}
                              <span className="font-mono text-[#FBCFE8]">
                                {spec.mt5SampleName}
                              </span>
                              . Match the active pair in Quotes.
                            </p>
                          </section>

                          <TradeBabysittingCard
                            setup={activeSetup}
                            inTrade={inTrade}
                            tp1Hit={tp1Hit}
                            offlineFrozen={offlineFrozen}
                            acknowledging={acknowledging}
                            onEnterTrade={() => void handleEnterTrade()}
                            onSimulateTp1Hit={handleSimulateTp1}
                            onCompleteTrade={handleCompleteTrade}
                          />

                          <MT5ExecutionCoach
                            setup={activeSetup}
                            orderMode={orderMode}
                            tp1Hit={tp1Hit}
                            feedbackMode={feedbackMode}
                            onOpenFullGuide={() => setMt5GuideOpen(true)}
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </main>

          <MT5GuideSheet
            open={mt5GuideOpen}
            activeSymbol={activeSetup.symbol}
            orderMode={orderMode}
            onClose={() => setMt5GuideOpen(false)}
          />

          {toastMessage && (
            <div
              role="status"
              className="pill-glass fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-3 text-xs font-semibold text-[#FFF9FC] shadow-xl"
            >
              {toastMessage}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
