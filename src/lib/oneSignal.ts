import OneSignal from 'react-onesignal';
import {ONESIGNAL_APP_ID} from '../config';

export type PushNotificationStatus = 'on' | 'off' | 'blocked' | 'not_supported';

let initPromise: Promise<boolean> | null = null;
let initSucceeded = false;
let listenersBound = false;
const statusListeners = new Set<() => void>();

function notifyStatusListeners() {
  statusListeners.forEach((cb) => cb());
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

export function initOneSignal(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return Promise.resolve(false);
  }

  if (initPromise) {
    return initPromise;
  }

  if (!ONESIGNAL_APP_ID || !OneSignal.Notifications.isPushSupported()) {
    initPromise = Promise.resolve(false);
    return initPromise;
  }

  initPromise = OneSignal.init({
    appId: ONESIGNAL_APP_ID,
    serviceWorkerPath: 'sw.js',
    serviceWorkerParam: {scope: '/'},
    allowLocalhostAsSecureOrigin: import.meta.env.DEV,
  })
    .then(() => {
      initSucceeded = true;
      bindOneSignalEvents();
      notifyStatusListeners();
      return true;
    })
    .catch(() => {
      if (window.OneSignal) {
        initSucceeded = true;
        bindOneSignalEvents();
        notifyStatusListeners();
        return true;
      }
      return false;
    });

  return initPromise;
}

export async function loginOneSignal(userId: string): Promise<void> {
  if (!userId) return;
  const ready = await initOneSignal();
  if (!ready) return;
  try {
    await OneSignal.login(userId);
  } catch {
    // Ignore non-fatal push login errors
  }
}

export async function logoutOneSignal(): Promise<void> {
  if (!initSucceeded && !window.OneSignal) return;
  try {
    await OneSignal.logout();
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
    window.OneSignal?.Notifications?.permissionNative ?? Notification.permission;

  if (nativePermission === 'denied') {
    return 'blocked';
  }

  const isGranted =
    nativePermission === 'granted' || window.OneSignal?.Notifications?.permission === true;

  if (isGranted) {
    const optedIn = window.OneSignal?.User?.PushSubscription?.optedIn;
    return optedIn === false ? 'off' : 'on';
  }

  return 'off';
}

export async function requestPushPermission(userId?: string): Promise<PushNotificationStatus> {
  const ready = await initOneSignal();
  if (!ready) {
    notifyStatusListeners();
    return getPushNotificationStatus();
  }

  try {
    const granted = await OneSignal.Notifications.requestPermission();
    if (granted && window.OneSignal?.User?.PushSubscription?.optedIn === false) {
      await OneSignal.User.PushSubscription.optIn();
    }
    if (userId) {
      await OneSignal.login(userId).catch(() => undefined);
    }
  } catch {
    // User dismissed or browser denied prompt
  }

  notifyStatusListeners();
  return getPushNotificationStatus();
}

export function subscribePushStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}
