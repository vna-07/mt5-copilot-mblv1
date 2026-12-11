import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSASTParts,
  getSimulatedSASTDate,
  resolveEffectiveSymbol,
  resolveSessionState,
} from './sastSession.ts';
import { buildSignalSetup, calculateLotSize, SYMBOL_SPECS } from './tradeCalculator.ts';
import {
  createFreshDisciplineState,
  isDailyRestModeActive,
  normalizeDisciplineForToday,
  recordTradeOutcome,
} from './disciplineTracker.ts';

test('SAST formatter uses Africa/Johannesburg UTC+2 regardless of host timezone', () => {
  const date = new Date('2026-12-09T08:34:15Z');
  const parts = getSASTParts(date);
  assert.equal(parts.hour, 10);
  assert.equal(parts.minute, 34);
  assert.equal(parts.second, 15);
  assert.equal(parts.weekdayShort, 'Wed');
});

test('London Open (10:00–12:00 SAST weekdays) routes to Scalping + EUR/USD with Mint pill', () => {
  const session = resolveSessionState(getSimulatedSASTDate('london_open'));
  assert.equal(session.sessionId, 'london_open');
  assert.equal(session.pillTone, 'mint');
  assert.equal(session.autoMode, 'Scalping');
  assert.equal(session.defaultSymbol, 'EUR/USD');
  assert.equal(session.marketsLocked, false);
});

test('NY Overlap (15:30–18:30 SAST weekdays) routes to Intraday + XAU/USD with Mint pill', () => {
  const session = resolveSessionState(getSimulatedSASTDate('ny_overlap'));
  assert.equal(session.sessionId, 'ny_overlap');
  assert.equal(session.pillTone, 'mint');
  assert.equal(session.autoMode, 'Intraday');
  assert.equal(session.defaultSymbol, 'XAU/USD');
  assert.equal(session.marketsLocked, false);
});

test('Forex Dead Zone (23:00–02:00 SAST weekdays) blocks Forex and switches to Volatility 25 (1s)', () => {
  const lateNight = resolveSessionState(new Date('2026-12-10T21:25:00Z'));
  assert.equal(lateNight.sessionId, 'dead_zone');
  assert.equal(lateNight.pillTone, 'rose');
  assert.equal(lateNight.marketsLocked, true);
  assert.equal(lateNight.autoMode, '24/7 Synthetics');
  assert.equal(lateNight.defaultSymbol, 'Volatility 25 (1s)');

  const postMidnight = resolveSessionState(new Date('2026-12-10T23:30:00Z'));
  assert.equal(postMidnight.sessionId, 'dead_zone');
  assert.equal(resolveEffectiveSymbol('EUR/USD', postMidnight, false), 'Volatility 25 (1s)');
});

test('Weekends lock traditional markets and activate Step Index + Volatility 25 (1s)', () => {
  const satSession = resolveSessionState(getSimulatedSASTDate('weekend_synthetics'));
  assert.equal(satSession.sessionId, 'weekend_synthetics');
  assert.equal(satSession.isWeekend, true);
  assert.equal(satSession.marketsLocked, true);
  assert.equal(satSession.pillTone, 'rose');
  assert.equal(satSession.defaultSymbol, 'Step Index');
  assert.equal(satSession.secondarySymbol, 'Volatility 25 (1s)');
  assert.equal(resolveEffectiveSymbol('XAU/USD', satSession, false), 'Step Index');
});

test('Off-peak weekday hours trigger calm Standby state with countdown', () => {
  const standby = resolveSessionState(getSimulatedSASTDate('standby'));
  assert.equal(standby.sessionId, 'standby');
  assert.equal(standby.pillTone, 'lavender');
  assert.equal(standby.guidanceHeadline, 'Nothing to Do Right Now');
  assert.ok(standby.countdownSeconds > 0);
  assert.equal(standby.nextSessionLabel, 'NY Overlap (15:30 SAST)');
});

test('USD-based lot size enforces Step Index (0.10) and Volatility 25 (1s) (0.005) min lots', () => {
  assert.equal(SYMBOL_SPECS['Step Index'].minLot, 0.1);
  assert.equal(SYMBOL_SPECS['Volatility 25 (1s)'].minLot, 0.005);

  const stepLot = calculateLotSize({
    balanceUSD: 100,
    riskPercent: 1,
    entry: 8450,
    stopLoss: 8436,
    symbol: 'Step Index',
  });
  assert.ok(stepLot.totalLot >= 0.1);
  assert.equal(stepLot.riskUSD, 1);

  const vol25Lot = calculateLotSize({
    balanceUSD: 100,
    riskPercent: 1,
    entry: 412860,
    stopLoss: 415510,
    symbol: 'Volatility 25 (1s)',
  });
  assert.ok(vol25Lot.totalLot >= 0.005);
});

test('Signal setup builder produces valid SL/Entry/TP ordering and 26 candles', () => {
  const session = resolveSessionState(getSimulatedSASTDate('london_open'));
  const setup = buildSignalSetup({
    symbol: 'EUR/USD',
    mode: 'Scalping',
    sessionState: session,
    balanceUSD: 100,
    riskPercent: 1,
    tickStep: 0,
    updatedAtLabel: '10:34:15',
  });
  assert.equal(setup.candles.length, 26);
  assert.equal(setup.direction, 'BUY');
  assert.ok(setup.stopLoss < setup.entry);
  assert.ok(setup.tp1 > setup.entry);
  assert.ok(setup.tp2 > setup.tp1);
});

test('Daily discipline counter locks at 2 setups or 2 consecutive losses and resets at 00:00 SAST', () => {
  const day1 = new Date('2026-12-10T10:00:00Z'); // 12:00 SAST Dec 10
  let state = createFreshDisciplineState(day1);
  assert.equal(isDailyRestModeActive(state).locked, false);

  state = recordTradeOutcome(state, { symbol: 'EUR/USD', direction: 'BUY', outcome: 'LOSS' }, day1);
  assert.equal(state.setupsUsedToday, 1);
  assert.equal(isDailyRestModeActive(state).locked, false);

  state = recordTradeOutcome(state, { symbol: 'XAU/USD', direction: 'BUY', outcome: 'LOSS' }, day1);
  assert.equal(state.consecutiveLosses, 2);
  assert.equal(isDailyRestModeActive(state).locked, true);

  // Midnight SAST (22:05 UTC = 00:05 SAST Dec 11) resets automatically
  const day2 = new Date('2026-12-10T22:05:00Z');
  const resetState = normalizeDisciplineForToday(state, day2);
  assert.equal(resetState.setupsUsedToday, 0);
  assert.equal(resetState.consecutiveLosses, 0);
  assert.equal(isDailyRestModeActive(resetState).locked, false);
});
