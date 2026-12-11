import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  getSASTParts,
  getSimulatedSASTDate,
  resolveEffectiveSymbol,
  resolveSessionState,
} from './src/engine/sastSession.ts';
import type { MarketSymbol, SimulatorPreset, TradingMode } from './src/engine/sastSession.ts';
import { buildSignalSetup } from './src/engine/tradeCalculator.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'mbali_session';
const PIN_SALT = 'mbali-sast-pin-v1';
// Precomputed scrypt digest for Mbali's default 4-digit PIN (overridable via MBALI_ACCESS_PIN)
const DEFAULT_PIN_DIGEST_HEX =
  '3df0fbf8b87fcdd122afd45ca82e2a7649d2cb9665fc074289a765ba10cc43d2';

const SESSION_SECRET =
  process.env.SESSION_SIGNING_SECRET && process.env.SESSION_SIGNING_SECRET.length >= 16
    ? process.env.SESSION_SIGNING_SECRET
    : crypto.randomBytes(32).toString('hex');

const expectedPinDigestHex =
  process.env.MBALI_ACCESS_PIN && /^\d{4}$/.test(process.env.MBALI_ACCESS_PIN)
    ? crypto.scryptSync(process.env.MBALI_ACCESS_PIN, PIN_SALT, 32).toString('hex')
    : DEFAULT_PIN_DIGEST_HEX;

interface RateLimitBucket {
  attempts: number;
  lockedUntilMs: number;
}

const rateLimitStore = new Map<string, RateLimitBucket>();
const acknowledgedTrades: Array<{
  id: string;
  symbol: string;
  direction: string;
  entry: number;
  stopLoss: number;
  tp1: number;
  tp2: number;
  acknowledgedAtMs: number;
}> = [];
const pushSubscriptions = new Map<string, Record<string, unknown>>();
const registeredPasskeys = new Map<string, { secretHex: string; createdAtMs: number }>();

function getClientKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const ip =
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress || 'unknown';
  return ip;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function signSessionToken(issuedAtMs: number): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: 'mbali', iat: issuedAtMs, exp: issuedAtMs + 12 * 3600 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    return decoded.sub === 'mbali' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function buildCookieHeader(req: Request, value: string, maxAgeSeconds: number): string {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

function verifyCsrfOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  const xRequestedWith = req.headers['x-requested-with'];

  if (origin && host) {
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.host === host) {
        return next();
      }
    } catch {
      // Fall through to custom header check
    }
  }
  if (xRequestedWith === 'XMLHttpRequest') {
    return next();
  }
  return res.status(403).json({ error: 'Invalid request origin' });
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const cookies = parseCookies(req.headers.cookie);
  if (!verifySessionToken(cookies[SESSION_COOKIE_NAME])) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  return next();
}

function getRateLimitStatus(key: string) {
  const bucket = rateLimitStore.get(key) ?? { attempts: 0, lockedUntilMs: 0 };
  const now = Date.now();
  const remainingSeconds =
    bucket.lockedUntilMs > now ? Math.ceil((bucket.lockedUntilMs - now) / 1000) : 0;
  return {
    locked: remainingSeconds > 0,
    remainingSeconds,
    attempts: bucket.attempts,
  };
}

function mapSessionWindowCode(sessionId: string): string {
  switch (sessionId) {
    case 'london_open':
      return 'LONDON';
    case 'ny_overlap':
      return 'NY_OVERLAP';
    case 'dead_zone':
      return 'DEAD_ZONE';
    case 'weekend_synthetics':
      return 'WEEKEND_SYNTHETICS';
    default:
      return 'STANDBY';
  }
}

async function createApp() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timezone: 'Africa/Johannesburg', timestampMs: Date.now() });
  });

  app.get('/api/auth/session', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const authenticated = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
    const rateLimit = getRateLimitStatus(getClientKey(req));
    res.json({ authenticated, rateLimit });
  });

  app.post('/api/auth/verify-pin', verifyCsrfOrigin, (req, res) => {
    const clientKey = getClientKey(req);
    const bucket = rateLimitStore.get(clientKey) ?? { attempts: 0, lockedUntilMs: 0 };
    const now = Date.now();

    if (bucket.lockedUntilMs > now) {
      const remainingSeconds = Math.ceil((bucket.lockedUntilMs - now) / 1000);
      return res.status(429).json({
        authenticated: false,
        error: `Too many attempts — try again in ${remainingSeconds}s`,
        remainingSeconds,
        attempts: bucket.attempts,
      });
    }

    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (!/^\d{4}$/.test(pin)) {
      return res.status(400).json({
        authenticated: false,
        error: 'Enter a 4-digit PIN',
        remainingSeconds: 0,
        attempts: bucket.attempts,
      });
    }

    const candidateHex = crypto.scryptSync(pin, PIN_SALT, 32).toString('hex');
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(candidateHex, 'hex'),
      Buffer.from(expectedPinDigestHex, 'hex')
    );

    if (!isMatch) {
      const nextAttempts = bucket.attempts + 1;
      let lockSeconds = 0;
      if (nextAttempts >= 5) {
        lockSeconds = 900; // 15 minutes
      } else if (nextAttempts >= 3) {
        lockSeconds = 60; // 60 seconds
      }
      const nextBucket: RateLimitBucket = {
        attempts: nextAttempts,
        lockedUntilMs: lockSeconds > 0 ? now + lockSeconds * 1000 : 0,
      };
      rateLimitStore.set(clientKey, nextBucket);

      return res.status(lockSeconds > 0 ? 429 : 401).json({
        authenticated: false,
        error:
          lockSeconds > 0
            ? `Too many attempts — try again in ${lockSeconds >= 60 ? `${Math.round(lockSeconds / 60)}m` : `${lockSeconds}s`}`
            : 'Incorrect PIN',
        remainingSeconds: lockSeconds,
        attempts: nextAttempts,
      });
    }

    // Success -> reset rate limiter and set HttpOnly cookie
    rateLimitStore.delete(clientKey);
    const token = signSessionToken(now);
    res.setHeader('Set-Cookie', buildCookieHeader(req, token, 12 * 3600));
    return res.json({ authenticated: true, attempts: 0, remainingSeconds: 0 });
  });

  app.post('/api/auth/passkey/register', verifyCsrfOrigin, requireAuth, (req, res) => {
    const deviceId =
      typeof req.body?.deviceId === 'string' && req.body.deviceId.length >= 8
        ? req.body.deviceId
        : crypto.randomUUID();
    const secretHex = crypto.randomBytes(32).toString('hex');
    registeredPasskeys.set(deviceId, { secretHex, createdAtMs: Date.now() });
    res.json({ registered: true, deviceId, passkeyToken: secretHex });
  });

  app.post('/api/auth/passkey/unlock', verifyCsrfOrigin, (req, res) => {
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId : '';
    const passkeyToken = typeof req.body?.passkeyToken === 'string' ? req.body.passkeyToken : '';
    const stored = registeredPasskeys.get(deviceId);
    if (!stored || passkeyToken.length !== stored.secretHex.length) {
      return res.status(401).json({ authenticated: false, error: 'Passkey not recognized' });
    }
    const isValid = crypto.timingSafeEqual(
      Buffer.from(passkeyToken, 'utf8'),
      Buffer.from(stored.secretHex, 'utf8')
    );
    if (!isValid) {
      return res.status(401).json({ authenticated: false, error: 'Passkey not recognized' });
    }
    const token = signSessionToken(Date.now());
    res.setHeader('Set-Cookie', buildCookieHeader(req, token, 12 * 3600));
    return res.json({ authenticated: true });
  });

  app.post('/api/auth/logout', verifyCsrfOrigin, (req, res) => {
    res.setHeader('Set-Cookie', buildCookieHeader(req, '', 0));
    res.json({ authenticated: false });
  });

  app.get('/api/signal/current', requireAuth, (req, res) => {
    const presetRaw = typeof req.query.preset === 'string' ? req.query.preset : 'live';
    const preset = presetRaw as SimulatorPreset;
    const requestedSymbol = (
      typeof req.query.symbol === 'string' ? req.query.symbol : 'Auto-Best'
    ) as MarketSymbol;
    const autoSession = req.query.autoSession !== 'false';
    const requestedMode = typeof req.query.mode === 'string' ? (req.query.mode as TradingMode) : null;
    const balanceUSD = Math.max(20, Math.min(1000000, Number(req.query.balance) || 100));
    const riskPercent = Math.max(0.25, Math.min(5, Number(req.query.risk) || 1));
    const tickStep = Math.max(0, Number(req.query.tick) || 0);

    const activeDate = getSimulatedSASTDate(preset, new Date());
    const sastParts = getSASTParts(activeDate);
    const sessionState = resolveSessionState(activeDate);
    const effectiveMode = autoSession || !requestedMode ? sessionState.autoMode : requestedMode;
    const effectiveSymbol = resolveEffectiveSymbol(requestedSymbol, sessionState, autoSession);

    const serverTimestampMs = Date.now();
    const setup = buildSignalSetup({
      symbol: effectiveSymbol,
      mode: effectiveMode,
      sessionState,
      balanceUSD,
      riskPercent,
      tickStep,
      updatedAtLabel: sastParts.formattedTime,
      serverTimestampMs,
    });

    res.json({
      tz: 'Africa/Johannesburg',
      window: mapSessionWindowCode(sessionState.sessionId),
      session: sessionState,
      sastParts,
      setup: {
        symbol: setup.symbol,
        direction: setup.direction,
        entry: setup.entry,
        sl: setup.stopLoss,
        tp1: setup.tp1,
        tp2: setup.tp2,
        reasonPlain: setup.plainEnglishSummary,
        reasonTechnical: setup.botReasons,
      },
      fullSetup: setup,
      serverTimestampMs,
    });
  });

  app.post('/api/trade/acknowledge', verifyCsrfOrigin, requireAuth, (req, res) => {
    const { symbol, direction, entry, stopLoss, tp1, tp2 } = req.body ?? {};
    if (typeof symbol !== 'string' || typeof entry !== 'number') {
      return res.status(400).json({ error: 'Invalid trade setup payload' });
    }
    const record = {
      id: crypto.randomUUID(),
      symbol,
      direction: direction === 'SELL' ? 'SELL' : 'BUY',
      entry,
      stopLoss: Number(stopLoss) || 0,
      tp1: Number(tp1) || 0,
      tp2: Number(tp2) || 0,
      acknowledgedAtMs: Date.now(),
    };
    acknowledgedTrades.push(record);
    return res.json({ acknowledged: true, monitorId: record.id, acknowledgedAtMs: record.acknowledgedAtMs });
  });

  app.post('/api/push/subscribe', verifyCsrfOrigin, requireAuth, (req, res) => {
    const subscription = req.body?.subscription;
    if (!subscription || typeof subscription.endpoint !== 'string') {
      return res.status(400).json({ error: 'Valid PushSubscription object is required' });
    }
    pushSubscriptions.set(subscription.endpoint, subscription);
    return res.json({ subscribed: true, totalSubscriptions: pushSubscriptions.size });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Mbali SAST Co-Pilot running on http://0.0.0.0:${PORT}`);
  });
}

createApp();
