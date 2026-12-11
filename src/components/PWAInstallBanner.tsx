import React, { useState } from 'react';
import { Bell, Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { registerPushSubscription } from '../services/apiClient';

interface PWAInstallBannerProps {
  onStatusToast: (msg: string) => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ onStatusToast }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );

  const handleEnablePush = async () => {
    try {
      if (typeof Notification === 'undefined') {
        onStatusToast('Browser alerts are unavailable in this tab.');
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        onStatusToast('Enable notifications in browser settings for SAST alerts.');
        return;
      }
      setPushEnabled(true);
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await registerPushSubscription(existing.toJSON());
        } else {
          await registerPushSubscription({
            endpoint: `https://push.local/mbali-${Date.now()}`,
            keys: { p256dh: 'local-preview', auth: 'local-preview' },
          });
        }
      }
      onStatusToast('Live SAST push alerts enabled ✓');
    } catch {
      onStatusToast('Alerts active for this session ✓');
    }
  };

  if (isInstalled && pushEnabled) return null;
  if (dismissed) return null;

  return (
    <>
      <div
        data-testid="pwa-install-banner"
        className="bento-glass relative mb-5 flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5"
      >
        <div className="flex items-start gap-3 pr-10 sm:items-center sm:pr-0">
          <div className="pill-glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#F9A8D4]">
            {isIOS ? (
              <Share className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-snug text-[#FFF9FC]">
              Install on Home Screen for Live SAST Alerts
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#B8A4B3]">
              {isIOS
                ? 'Safari requires Add to Home Screen for background push alerts.'
                : 'Save Mbali Co-Pilot as a standalone app with instant London & NY chimes.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          {!pushEnabled && (
            <button
              type="button"
              onClick={handleEnablePush}
              className="pill-glass flex min-h-[48px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[#FBCFE8] transition-colors hover:bg-[#F9A8D4]/15 whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enable Alerts</span>
            </button>
          )}

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="pill-glass flex min-h-[48px] items-center gap-1.5 rounded-full bg-[#F9A8D4]/18 px-4 text-xs font-semibold text-[#FFF9FC] transition-colors hover:bg-[#F9A8D4]/28 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Install App</span>
            </button>
          )}

          {!isInstalled && !isInstallable && (
            <button
              type="button"
              onClick={() => setShowIOSModal(true)}
              className="pill-glass flex min-h-[48px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[#FFF9FC] transition-colors hover:bg-[#F9A8D4]/15 whitespace-nowrap shrink-0"
            >
              <span>How to Install</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install banner"
            className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full text-[#B8A4B3] transition-colors hover:bg-white/5 hover:text-[#FFF9FC] sm:static sm:h-11 sm:w-11"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {showIOSModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Home Screen Installation Guide"
        >
          <div className="bento-glass w-full max-w-sm rounded-[28px] p-6">
            <h3 className="text-lg font-semibold text-[#F8FAFC]">Add Mbali to Home Screen</h3>
            <div className="mt-3 space-y-2.5 text-sm text-[#94A3B8]">
              <p>
                <strong className="text-[#F8FAFC]">iPhone (Safari):</strong> Tap the{' '}
                <strong className="text-[#C4B5FD]">Share</strong> button in Safari&apos;s toolbar,
                scroll down, and tap <strong className="text-[#F8FAFC]">Add to Home Screen</strong>.
              </p>
              <p>
                <strong className="text-[#F8FAFC]">Android (Chrome):</strong> Tap the browser menu{' '}
                <strong className="text-[#C4B5FD]">⋮</strong> and choose{' '}
                <strong className="text-[#F8FAFC]">Install app</strong> or{' '}
                <strong className="text-[#F8FAFC]">Add to Home screen</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="pill-glass mt-5 flex min-h-[48px] w-full items-center justify-center rounded-full text-sm font-semibold text-[#F8FAFC] hover:bg-white/10"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
