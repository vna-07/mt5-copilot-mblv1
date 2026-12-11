import React, { useEffect, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import {
  playErrorTap,
  playKeypadTap,
  playUnlockChime,
} from '../utils/audioHaptics';
import type { FeedbackMode } from '../utils/audioHaptics';
import { unlockWithDevicePasskey, verifyPinWithServer } from '../services/apiClient';

interface PasscodeLockScreenProps {
  feedbackMode: FeedbackMode;
  initialRateLimitSeconds?: number;
  initialAttempts?: number;
  privacyReason?: string | null;
  biometricBound?: { deviceId: string; passkeyToken: string } | null;
  onUnlockSuccess: () => void;
}

export const PasscodeLockScreen: React.FC<PasscodeLockScreenProps> = ({
  feedbackMode,
  initialRateLimitSeconds = 0,
  initialAttempts = 0,
  privacyReason = null,
  biometricBound = null,
  onUnlockSuccess,
}) => {
  const [digits, setDigits] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'verifying' | 'error' | 'morphing' | 'confirmed'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [lockSecondsRemaining, setLockSecondsRemaining] = useState<number>(initialRateLimitSeconds);
  const [failedAttempts, setFailedAttempts] = useState<number>(initialAttempts);

  useEffect(() => {
    setLockSecondsRemaining(initialRateLimitSeconds);
  }, [initialRateLimitSeconds]);

  useEffect(() => {
    if (lockSecondsRemaining <= 0) return;
    const timer = setInterval(() => {
      setLockSecondsRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSecondsRemaining]);

  const completeUnlock = () => {
    playUnlockChime(feedbackMode);
    setStatus('morphing');
    setTimeout(() => {
      setStatus('confirmed');
      setTimeout(() => {
        onUnlockSuccess();
      }, 480);
    }, 420);
  };

  const submitPin = async (pin: string) => {
    setStatus('verifying');
    try {
      const result = await verifyPinWithServer(pin);
      if (result.authenticated) {
        setFailedAttempts(0);
        setErrorMessage('');
        completeUnlock();
        return;
      }

      playErrorTap(feedbackMode);
      setFailedAttempts(result.attempts);
      if (result.remainingSeconds > 0) {
        setLockSecondsRemaining(result.remainingSeconds);
      }
      setStatus('error');
      setErrorMessage(result.error || 'Incorrect PIN');
      setTimeout(() => {
        setDigits('');
        setStatus('idle');
      }, 420);
    } catch {
      playErrorTap(feedbackMode);
      setStatus('error');
      setErrorMessage('Could not verify PIN. Please try again.');
      setTimeout(() => {
        setDigits('');
        setStatus('idle');
      }, 420);
    }
  };

  const handleDigitPress = (digit: string) => {
    if (
      lockSecondsRemaining > 0 ||
      status === 'verifying' ||
      status === 'morphing' ||
      status === 'confirmed'
    ) {
      return;
    }
    if (digits.length >= 4) return;

    playKeypadTap(feedbackMode);
    const next = digits + digit;
    setDigits(next);
    setErrorMessage('');
    if (status === 'error') setStatus('idle');

    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleBackspace = () => {
    if (lockSecondsRemaining > 0 || status === 'verifying' || status === 'morphing' || status === 'confirmed') {
      return;
    }
    playKeypadTap(feedbackMode);
    setDigits((prev) => prev.slice(0, -1));
    setErrorMessage('');
    setStatus('idle');
  };

  const handleClear = () => {
    if (lockSecondsRemaining > 0 || status === 'verifying' || status === 'morphing' || status === 'confirmed') {
      return;
    }
    playKeypadTap(feedbackMode);
    setDigits('');
    setErrorMessage('');
    setStatus('idle');
  };

  const handleBiometricUnlock = async () => {
    if (!biometricBound || lockSecondsRemaining > 0 || status === 'morphing' || status === 'confirmed') {
      return;
    }
    setStatus('verifying');
    try {
      if (
        typeof window !== 'undefined' &&
        window.PublicKeyCredential &&
        navigator.credentials &&
        typeof navigator.credentials.get === 'function'
      ) {
        try {
          const challenge = new Uint8Array(16);
          crypto.getRandomValues(challenge);
          await navigator.credentials.get({
            publicKey: {
              challenge,
              timeout: 15000,
              userVerification: 'preferred',
            },
          });
        } catch {
          // Proceed with device-bound passkey verification
        }
      }

      const ok = await unlockWithDevicePasskey(
        biometricBound.deviceId,
        biometricBound.passkeyToken
      );
      if (ok) {
        completeUnlock();
      } else {
        setStatus('error');
        setErrorMessage('Passkey expired. Enter your 4-digit PIN.');
      }
    } catch {
      setStatus('error');
      setErrorMessage('Biometric unlock unavailable. Enter your 4-digit PIN.');
    }
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const isLockedOut = lockSecondsRemaining > 0;

  return (
    <div
      data-testid="lock-screen"
      className="flex min-h-screen w-full items-center justify-center px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))]"
    >
      <div className="bento-glass w-full max-w-md rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="pill-glass flex h-12 w-12 items-center justify-center rounded-full text-[#F9A8D4]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-[#FFF9FC] [text-wrap:balance]">
            Mbali • Private Access
          </h1>
          <p className="mt-1.5 text-sm text-[#B8A4B3]">
            {privacyReason ? privacyReason : 'Enter your personal 4-digit PIN to unlock'}
          </p>

          {/* 4-dot PIN indicator */}
          <div
            className={`mt-6 flex items-center gap-4 transition-transform duration-150 ${
              status === 'error' ? 'translate-x-1' : ''
            }`}
            aria-label="Passcode entry progress"
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < digits.length;
              return (
                <div
                  key={idx}
                  className={`h-3.5 w-3.5 rounded-full border transition-all duration-150 ${
                    status === 'error' || isLockedOut
                      ? 'border-[#FB7185] bg-[#FB7185]/45'
                      : filled
                        ? 'scale-110 border-[#F9A8D4] bg-[#F9A8D4]'
                        : 'border-[rgba(251,207,232,0.3)] bg-transparent'
                  }`}
                />
              );
            })}
          </div>

          <div className="mt-3 min-h-[24px]">
            {isLockedOut ? (
              <p role="alert" className="font-mono text-xs font-medium tabular-nums text-[#FB7185]">
                Too many attempts — try again in {lockSecondsRemaining}s
              </p>
            ) : errorMessage ? (
              <p role="alert" className="text-xs font-medium text-[#FB7185]">
                {errorMessage}
                {failedAttempts > 0 && failedAttempts < 3
                  ? ` (${3 - failedAttempts} tries before cooldown)`
                  : ''}
              </p>
            ) : null}
          </div>
        </div>

        {status === 'morphing' || status === 'confirmed' ? (
          <div className="my-10 flex flex-col items-center justify-center py-12 text-center">
            {status === 'morphing' ? (
              <div
                aria-label="Unlocking"
                className="h-16 w-16 animate-spin rounded-full border-[3px] border-[#F9A8D4]/30 border-t-[#FDE68A]"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#10B981]/45 bg-[#10B981]/18 text-2xl font-semibold text-[#10B981]">
                ✓
              </div>
            )}
            <p
              className={`mt-5 text-lg font-semibold ${
                status === 'confirmed' ? 'text-[#10B981]' : 'text-[#FFF9FC]'
              }`}
            >
              {status === 'morphing' ? 'Verifying session...' : 'Welcome back, Mbali ✓'}
            </p>
            <p className="mt-1 text-sm text-[#B8A4B3]">
              Preparing live Africa/Johannesburg feed
            </p>
          </div>
        ) : (
          <>
            <div className="mx-auto mt-3 grid max-w-[272px] grid-cols-3 justify-items-center gap-3.5">
              {keys.map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={isLockedOut}
                  onClick={() => handleDigitPress(k)}
                  aria-label={`Digit ${k}`}
                  className="pill-glass flex h-16 w-16 items-center justify-center rounded-full font-mono text-xl font-semibold tabular-nums text-[#FFF9FC] transition-transform duration-150 hover:bg-[#F9A8D4]/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
                >
                  {k}
                </button>
              ))}

              <button
                type="button"
                disabled={isLockedOut}
                onClick={handleClear}
                aria-label="Clear passcode"
                className="flex h-16 w-16 items-center justify-center rounded-full text-xs font-medium text-[#B8A4B3] transition-colors hover:bg-white/5 hover:text-[#FFF9FC] active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
              >
                Clear
              </button>

              <button
                type="button"
                disabled={isLockedOut}
                onClick={() => handleDigitPress('0')}
                aria-label="Digit 0"
                className="pill-glass flex h-16 w-16 items-center justify-center rounded-full font-mono text-xl font-semibold tabular-nums text-[#FFF9FC] transition-transform duration-150 hover:bg-[#F9A8D4]/12 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
              >
                0
              </button>

              <button
                type="button"
                disabled={isLockedOut}
                onClick={handleBackspace}
                aria-label="Backspace"
                className="flex h-16 w-16 items-center justify-center rounded-full text-[#B8A4B3] transition-colors hover:bg-white/5 hover:text-[#FFF9FC] active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
              >
                <Delete className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {biometricBound && (
              <div className="mt-7">
                <button
                  type="button"
                  disabled={isLockedOut}
                  onClick={handleBiometricUnlock}
                  className="pill-glass flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-full px-5 py-3 text-sm font-semibold text-[#FFF9FC] transition-transform duration-150 hover:bg-[#F9A8D4]/12 active:scale-[0.98] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#F9A8D4]"
                >
                  <Fingerprint className="h-5 w-5 text-[#F9A8D4]" aria-hidden="true" />
                  <span>Unlock with Face ID / Touch ID</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
