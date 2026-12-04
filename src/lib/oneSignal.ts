import OneSignal from 'react-onesignal';
import {ONESIGNAL_APP_ID} from '../config';

export type PushNotificationStatus = 'on' | 'off' | 'blocked' | 'not_supported';

export interface PushPermissionOutcome {
  status: PushNotificationStatus;
  error: string | null;
}

let initPromise: Promise<boolean> | null = null;
let initSucceeded = false;
let initErrorMessage: string | null = null;
let listenersBound = false;
const statusListeners = new Set<() => void>();

function notifyStatusListeners() {
  statusListeners.forEach((cb) => cb());
}

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(timeoutMessage));
    }, ms);

    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function detectIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua);
  const isIPadDesktop =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadDesktop;
}

export function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as {standalone?: boolean}).standalone === true
  );
}

function bindOneSignalEvents() {
  if (listenersBound) return;
  listenersBound = true;
  try {
    OneSignal.Notifications.addEventListener('permissionChange', () => {
      notifyStatusListeners();
    });
    OneSignal.User.PushSubscription.addEventListener('change', () => {
      notifyStatusListeners();
    });
  } catch {
    // Ignore listener setup errors if SDK isn't ready
  }
}

function toFriendlyOneSignalError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Could not turn on notifications right now.';

  const lower = raw.toLowerCase();
  if (
    isInIframe() ||
    lower.includes('iframe') ||
    lower.includes('cross-origin')
  ) {
    return 'Open My Gee in its own browser tab (not inside a preview window) to turn on notifications.';
  }
  if (
    lower.includes('can only be used on') ||
    lower.includes('origin') ||
    lower.includes('url') ||
    lower.includes('site')
  ) {
    return 'Notifications only work on your configured live site URL.';
  }
  if (lower.includes('failed to load') || lower.includes('network') || lower.includes('timed out')) {
    return 'Could not connect to the notification service. Check your connection or ad blocker and try again.';
  }
  return raw;
}

export function initOneSignal(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  if (initSucceeded) {
    return Promise.resolve(true);
  }

  if (initPromise) {
    return initPromise;
  }

  if (!ONESIGNAL_APP_ID || !OneSignal.Notifications.isPushSupported()) {
    initErrorMessage = 'Push notifications are not supported in this browser.';
    return Promise.resolve(false);
  }

  initErrorMessage = null;

  initPromise = withTimeout(
    OneSignal.init({
      appId: ONESIGNAL_APP_ID,
      serviceWorkerPath: 'sw.js',
      serviceWorkerParam: {scope: '/'},
      allowLocalhostAsSecureOrigin: true,
    }),
    10000,
    'Notification setup timed out.',
  )
    .then(() => {
      initSucceeded = true;
      initErrorMessage = null;
      bindOneSignalEvents();
      notifyStatusListeners();
      return true;
    })
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
      if (msg.toLowerCase().includes('already initialized')) {
        initSucceeded = true;
        initErrorMessage = null;
        bindOneSignalEvents();
        notifyStatusListeners();
        return true;
      }
      initSucceeded = false;
      initErrorMessage = toFriendlyOneSignalError(err);
      initPromise = null;
      return false;
    });

  return initPromise;
}

export async function loginOneSignal(userId: string): Promise<void> {
  if (!userId) return;
  const ready = await initOneSignal();
  if (!ready) return;
  try {
    await withTimeout(OneSignal.login(userId), 8000, 'OneSignal login timed out.');
  } catch {
    // Ignore non-fatal push login errors
  }
}

export async function logoutOneSignal(): Promise<void> {
  if (!initSucceeded) return;
  try {
    await withTimeout(OneSignal.logout(), 5000, 'OneSignal logout timed out.');
  } catch {
    // Ignore non-fatal push logout errors
  }
}

export function getPushNotificationStatus(): PushNotificationStatus {
  if (typeof window === 'undefined') return 'not_supported';

  if (detectIOSDevice() && !detectStandaloneMode()) {
    return 'not_supported';
  }

  const supported =
    OneSignal.Notifications.isPushSupported() && typeof Notification !== 'undefined';
  if (!supported) {
    return 'not_supported';
  }

  const nativePermission =
    (initSucceeded ? window.OneSignal?.Notifications?.permissionNative : undefined) ??
    Notification.permission;

  if (nativePermission === 'denied') {
    return 'blocked';
  }

  const isGranted =
    nativePermission === 'granted' ||
    (initSucceeded && window.OneSignal?.Notifications?.permission === true);

  if (isGranted) {
    const optedIn = initSucceeded ? window.OneSignal?.User?.PushSubscription?.optedIn : undefined;
    return optedIn === false ? 'off' : 'on';
  }

  return 'off';
}

export async function requestPushPermission(userId?: string): Promise<PushPermissionOutcome> {
  if (isInIframe()) {
    return {
      status: getPushNotificationStatus(),
      error:
        'Open My Gee in its own browser tab (not inside a preview window) to turn on notifications.',
    };
  }

  const ready = await initOneSignal();
  if (!ready) {
    notifyStatusListeners();
    return {
      status: getPushNotificationStatus(),
      error: initErrorMessage || 'Could not start notifications right now. Please try again.',
    };
  }

  let error: string | null = null;
  try {
    const granted = await withTimeout(
      OneSignal.Notifications.requestPermission(),
      15000,
      'The browser did not show the notification prompt. Try opening My Gee in a full browser tab or checking site permissions.',
    );

    if (granted && window.OneSignal?.User?.PushSubscription?.optedIn === false) {
      await withTimeout(
        OneSignal.User.PushSubscription.optIn(),
        8000,
        'Subscribing to notifications timed out.',
      );
    }
    if (userId) {
      await withTimeout(OneSignal.login(userId), 8000, 'OneSignal login timed out.').catch(
        () => undefined,
      );
    }
  } catch (err) {
    error = toFriendlyOneSignalError(err);
  }

  notifyStatusListeners();
  return {
    status: getPushNotificationStatus(),
    error,
  };
}

export function subscribePushStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}
