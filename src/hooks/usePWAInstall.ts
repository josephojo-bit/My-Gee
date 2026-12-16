import {useCallback, useEffect, useState} from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{outcome: 'accepted' | 'dismissed'; platform: string}>;
}

const DISMISS_KEY = 'mygee_install_dismissed_at';
const DISMISS_DURATION_MS = 14 * 24 * 60 * 60 * 1000;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedState = false;
let listenersInitialized = false;
const subscribers = new Set<() => void>();

function notifySubscribers() {
  subscribers.forEach((cb) => cb());
}

export function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

export function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua);
  const isIPadDesktop =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadDesktop;
}

export function detectInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (
    /WhatsApp|Instagram|FBAN|FBAV|FB_IAB|FBIOS|Messenger|Twitter|Line\/|TikTok|BytedanceWebview|Snapchat/i.test(
      ua,
    )
  ) {
    return true;
  }

  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const hasSafari = /Safari/i.test(ua);
  const isKnownIOSBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  if (isIOS && !hasSafari && !isKnownIOSBrowser) {
    return true;
  }

  if (/; wv\)/i.test(ua)) {
    return true;
  }

  return false;
}

function readIsDismissed(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    if (!Number.isFinite(dismissedAt)) return false;
    return Date.now() - dismissedAt < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

export function initPWAInstallListeners(): void {
  if (typeof window === 'undefined' || listenersInitialized) return;
  listenersInitialized = true;
  installedState = detectStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    installedState = true;
    deferredPrompt = null;
    notifySubscribers();
  });

  try {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleMediaChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        installedState = true;
        deferredPrompt = null;
        notifySubscribers();
      }
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleMediaChange);
    }
  } catch {
    // Ignore matchMedia listener errors in older browsers
  }
}

initPWAInstallListeners();

export function usePWAInstall() {
  const [canPromptInstall, setCanPromptInstall] = useState<boolean>(() => Boolean(deferredPrompt));
  const [isInstalled, setIsInstalled] = useState<boolean>(
    () => installedState || detectStandalone(),
  );
  const [isIOS] = useState<boolean>(detectIOS);
  const [isInAppBrowser] = useState<boolean>(detectInAppBrowser);
  const [dismissed, setDismissed] = useState<boolean>(readIsDismissed);

  useEffect(() => {
    initPWAInstallListeners();

    const sync = () => {
      setCanPromptInstall(Boolean(deferredPrompt));
      setIsInstalled(installedState || detectStandalone());
      setDismissed(readIsDismissed());
    };

    sync();
    subscribers.add(sync);
    return () => {
      subscribers.delete(sync);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    const promptEvent = deferredPrompt;
    try {
      await promptEvent.prompt();
      const {outcome} = await promptEvent.userChoice;
      deferredPrompt = null;
      if (outcome === 'accepted') {
        installedState = true;
        notifySubscribers();
        return true;
      }
      notifySubscribers();
      return false;
    } catch {
      deferredPrompt = null;
      notifySubscribers();
      return false;
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors in restricted contexts
    }
    notifySubscribers();
  }, []);

  return {
    canPromptInstall,
    isInstalled,
    isIOS,
    isInAppBrowser,
    dismissed,
    promptInstall,
    dismissBanner,
  };
}
