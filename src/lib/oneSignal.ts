import OneSignal, {type NotificationClickEvent} from 'react-onesignal';
import {ONESIGNAL_APP_ID} from '../config';
import {supabase} from './supabase';

export type PushNotificationStatus = 'on' | 'off' | 'blocked' | 'not_supported';

export interface PushDiagnosticDetails {
  rawError: string;
  origin: string;
  supportsServiceWorkers: boolean;
  supportsNotifications: boolean;
  serviceWorkerRegistered: boolean;
  serviceWorkerScriptUrls: string[];
  oneSignalWorkerStatus: string;
  oneSignalWorkerContentType: string;
  appIdEmpty: boolean;
}

export interface PushPermissionOutcome {
  status: PushNotificationStatus;
  error: string | null;
  details: PushDiagnosticDetails | null;
}

let initPromise: Promise<boolean> | null = null;
let initSucceeded = false;
let initErrorMessage: string | null = null;
let rawInitErrorMessage: string | null = null;
let permanentInitError: string | null = null;
let lastDiagnostics: PushDiagnosticDetails | null = null;
let listenersBound = false;
let lastCspBlockedUri: string | null = null;
let lastScriptErrorSrc: string | null = null;
let rejectActiveInit: ((err: Error) => void) | null = null;
let activeSupabaseUserId: string | null = null;
let notificationClickNavigator: ((path: string) => void) | null = null;
let pendingNotificationClickRoute: string | null = null;
const statusListeners = new Set<() => void>();

function notifyStatusListeners() {
  statusListeners.forEach((cb) => cb());
}

if (typeof window !== 'undefined') {
  window.addEventListener('securitypolicyviolation', (event) => {
    const blocked = event.blockedURI || '';
    if (blocked.toLowerCase().includes('onesignal')) {
      lastCspBlockedUri = blocked;
      rejectActiveInit?.(
        new Error(`Content Security Policy (${event.violatedDirective}) blocked ${blocked}.`),
      );
      rejectActiveInit = null;
    }
  });

  window.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (target instanceof HTMLScriptElement && target.src.toLowerCase().includes('onesignal')) {
        lastScriptErrorSrc = target.src;
        rejectActiveInit?.(new Error(`OneSignal script failed to load (${target.src}).`));
        rejectActiveInit = null;
      }
    },
    true,
  );
}

function isInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function cleanupStaleOneSignalScripts(): void {
  if (typeof document === 'undefined') return;
  const existingById = document.getElementById('onesignal-sdk');
  if (existingById) {
    existingById.remove();
  }
  const scripts = document.querySelectorAll('script[src*="onesignal.com"]');
  scripts.forEach((el) => {
    el.remove();
  });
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

function formatRawError(err: unknown): string {
  if (err instanceof Error) {
    return err.message ? `${err.name}: ${err.message}` : err.name;
  }
  if (typeof err === 'string') {
    return err;
  }
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

export async function collectPushDiagnostics(rawError?: string | null): Promise<PushDiagnosticDetails> {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const supportsServiceWorkers =
    typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const supportsNotifications = typeof Notification !== 'undefined';

  let serviceWorkerRegistered = false;
  let serviceWorkerScriptUrls: string[] = [];

  if (supportsServiceWorkers) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      serviceWorkerRegistered = registrations.length > 0;
      serviceWorkerScriptUrls = registrations
        .map(
          (reg) =>
            reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '',
        )
        .filter(Boolean);
      if (
        serviceWorkerScriptUrls.length === 0 &&
        navigator.serviceWorker.controller?.scriptURL
      ) {
        serviceWorkerRegistered = true;
        serviceWorkerScriptUrls = [navigator.serviceWorker.controller.scriptURL];
      }
    } catch (err) {
      serviceWorkerScriptUrls = [`Error checking registrations: ${formatRawError(err)}`];
    }
  }

  let oneSignalWorkerStatus = 'Not checked';
  let oneSignalWorkerContentType = 'Unknown';
  if (typeof fetch === 'function') {
    try {
      const response = await fetch('/OneSignalSDKWorker.js', {cache: 'no-store'});
      const statusLabel = response.statusText
        ? `${response.status} ${response.statusText}`
        : String(response.status);
      oneSignalWorkerStatus = `HTTP ${statusLabel}`;
      oneSignalWorkerContentType = response.headers.get('content-type') || '(none)';
    } catch (err) {
      oneSignalWorkerStatus = `Fetch error (${formatRawError(err)})`;
      oneSignalWorkerContentType = '(unavailable)';
    }
  }

  const appIdEmpty = !ONESIGNAL_APP_ID || ONESIGNAL_APP_ID.trim().length === 0;

  const details: PushDiagnosticDetails = {
    rawError: rawError || rawInitErrorMessage || 'None reported',
    origin,
    supportsServiceWorkers,
    supportsNotifications,
    serviceWorkerRegistered,
    serviceWorkerScriptUrls,
    oneSignalWorkerStatus,
    oneSignalWorkerContentType,
    appIdEmpty,
  };

  lastDiagnostics = details;
  console.warn('[My Gee] Phone notification diagnostics:', {
    ...details,
    publicAppId: appIdEmpty ? '(empty)' : ONESIGNAL_APP_ID,
  });
  notifyStatusListeners();
  return details;
}

export function getLastPushError(): string | null {
  return initErrorMessage;
}

export function getLastPushDiagnostics(): PushDiagnosticDetails | null {
  return lastDiagnostics;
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

export function isPushActivelySubscribed(): boolean {
  if (typeof window === 'undefined' || !initSucceeded) return false;
  const permissionGranted =
    (typeof Notification !== 'undefined' && Notification.permission === 'granted') ||
    window.OneSignal?.Notifications?.permissionNative === 'granted' ||
    window.OneSignal?.Notifications?.permission === true;
  const optedIn = window.OneSignal?.User?.PushSubscription?.optedIn === true;
  return permissionGranted && optedIn;
}

export async function syncPushStatusToBackend(): Promise<void> {
  if (!initSucceeded || !activeSupabaseUserId) return;
  try {
    await supabase.rpc('set_push_status', {
      p_subscribed: isPushActivelySubscribed(),
    });
  } catch {
    // Ignore non-fatal push status sync errors
  }
}

function extractInAppNotificationRoute(rawUrl?: string): string | null {
  if (!rawUrl || rawUrl === 'do_not_open' || rawUrl.startsWith('javascript:')) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return null;
    }
    if (parsed.searchParams.get('_osp') === 'do_not_open') {
      return null;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}` || '/';
  } catch {
    return null;
  }
}

export function registerNotificationClickNavigator(
  navigator: ((path: string) => void) | null,
): () => void {
  notificationClickNavigator = navigator;
  if (navigator && pendingNotificationClickRoute) {
    const route = pendingNotificationClickRoute;
    pendingNotificationClickRoute = null;
    navigator(route);
  }
  return () => {
    if (notificationClickNavigator === navigator) {
      notificationClickNavigator = null;
    }
  };
}

function handleNotificationClickEvent(event: NotificationClickEvent) {
  const extraData = event.notification?.additionalData as {url?: unknown} | undefined;
  const rawUrl =
    event.result?.url ||
    event.notification?.launchURL ||
    (typeof extraData?.url === 'string' ? extraData.url : undefined);

  const route = extractInAppNotificationRoute(rawUrl);
  if (!route) return;

  if (notificationClickNavigator) {
    notificationClickNavigator(route);
  } else {
    pendingNotificationClickRoute = route;
  }
}

function bindOneSignalEvents() {
  if (listenersBound) return;
  listenersBound = true;
  try {
    const notifApi = window.OneSignal?.Notifications ?? OneSignal.Notifications;
    const pushSubApi = window.OneSignal?.User?.PushSubscription ?? OneSignal.User.PushSubscription;

    notifApi.addEventListener('permissionChange', () => {
      notifyStatusListeners();
      void syncPushStatusToBackend();
    });
    pushSubApi.addEventListener('change', () => {
      notifyStatusListeners();
      void syncPushStatusToBackend();
    });
    notifApi.addEventListener('click', handleNotificationClickEvent);
  } catch {
    // Ignore listener setup errors if SDK isn't ready
  }
}

function hasLoadedOneSignalRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.OneSignal?.Notifications?.requestPermission === 'function' &&
    typeof window.OneSignal?.User?.PushSubscription !== 'undefined'
  );
}

function toFriendlyOneSignalError(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Could not turn on notifications right now.';

  const lower = raw.toLowerCase();

  if (lastCspBlockedUri || lower.includes('content security policy')) {
    return 'Notification setup was blocked by the site security policy. Please redeploy or refresh and try again.';
  }

  if (isInIframe() || lower.includes('iframe') || lower.includes('cross-origin')) {
    return 'Open My Gee in its own browser tab (not inside a preview window) to turn on notifications.';
  }

  if (
    lower.includes('can only be used on') ||
    lower.includes('allowed origin') ||
    lower.includes('incorrect site url')
  ) {
    return `Notifications are restricted to https://my-gee.netlify.app in OneSignal (current URL: ${window.location.origin}).`;
  }

  if (lower.includes('offline')) {
    return 'You appear to be offline. Connect to the internet and try again.';
  }

  if (lastScriptErrorSrc || lower.includes('failed to load')) {
    return 'Could not load OneSignal from cdn.onesignal.com. Check your connection or turn off any ad blocker or browser shield for this site, then try again.';
  }

  if (
    lower.includes('serviceworker') ||
    lower.includes('service worker') ||
    lower.includes('sw.js') ||
    lower.includes('importscripts')
  ) {
    return `Could not start the notification background worker (${raw}). Try reloading the page.`;
  }

  if (lower.includes('timed out')) {
    if (!hasLoadedOneSignalRuntime()) {
      return 'Timed out loading OneSignal from cdn.onesignal.com. Check your connection or ad blocker and try again.';
    }
    return `Notification setup timed out (${raw}). Please reload the page and try again.`;
  }

  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return `Could not connect to OneSignal (${raw}). Check your connection or ad blocker and try again.`;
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

  if (permanentInitError) {
    initErrorMessage = permanentInitError;
    return Promise.resolve(false);
  }

  if (initPromise) {
    return initPromise;
  }

  if (!ONESIGNAL_APP_ID || !OneSignal.Notifications.isPushSupported()) {
    const raw = !ONESIGNAL_APP_ID
      ? 'OneSignal App ID is empty in src/config.ts.'
      : 'Push notifications are not supported in this browser.';
    rawInitErrorMessage = raw;
    initErrorMessage = raw;
    void collectPushDiagnostics(raw);
    return Promise.resolve(false);
  }

  if (window.navigator.onLine === false) {
    const raw = 'Browser is offline (navigator.onLine === false).';
    rawInitErrorMessage = raw;
    initErrorMessage = 'You appear to be offline. Connect to the internet and try again.';
    void collectPushDiagnostics(raw);
    return Promise.resolve(false);
  }

  initErrorMessage = null;
  rawInitErrorMessage = null;
  lastScriptErrorSrc = null;

  if (!hasLoadedOneSignalRuntime()) {
    cleanupStaleOneSignalScripts();
  }

  const fastFailPromise = new Promise<never>((_resolve, reject) => {
    rejectActiveInit = reject;
  });

  if (lastCspBlockedUri) {
    rejectActiveInit?.(
      new Error(`Content Security Policy blocked ${lastCspBlockedUri}.`),
    );
  }

  initPromise = withTimeout(
    Promise.race([
      OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        path: '/',
        serviceWorkerPath: 'sw.js',
        serviceWorkerParam: {scope: '/'},
        allowLocalhostAsSecureOrigin: true,
        notificationClickHandlerMatch: 'origin',
        notificationClickHandlerAction: 'focus',
      }),
      fastFailPromise,
    ]),
    20000,
    'Notification setup timed out.',
  )
    .then(() => {
      rejectActiveInit = null;
      initSucceeded = true;
      initErrorMessage = null;
      rawInitErrorMessage = null;
      permanentInitError = null;
      lastDiagnostics = null;
      bindOneSignalEvents();
      notifyStatusListeners();
      void syncPushStatusToBackend();
      return true;
    })
    .catch((err: unknown) => {
      rejectActiveInit = null;
      const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
      const alreadyInitMsg = msg.toLowerCase().includes('already initialized');
      if (alreadyInitMsg && hasLoadedOneSignalRuntime() && !permanentInitError) {
        initSucceeded = true;
        initErrorMessage = null;
        rawInitErrorMessage = null;
        lastDiagnostics = null;
        bindOneSignalEvents();
        notifyStatusListeners();
        void syncPushStatusToBackend();
        return true;
      }
      initSucceeded = false;
      rawInitErrorMessage = formatRawError(err);
      initErrorMessage = toFriendlyOneSignalError(err);
      if (hasLoadedOneSignalRuntime()) {
        permanentInitError = initErrorMessage;
      }
      initPromise = null;
      void collectPushDiagnostics(rawInitErrorMessage);
      return false;
    });

  return initPromise;
}

export async function loginOneSignal(userId: string): Promise<void> {
  if (!userId) return;
  activeSupabaseUserId = userId;
  const ready = await initOneSignal();
  if (!ready) return;
  try {
    const loginFn = window.OneSignal?.login
      ? window.OneSignal.login(userId)
      : OneSignal.login(userId);
    await withTimeout(loginFn, 8000, 'OneSignal login timed out.');
  } catch {
    // Ignore non-fatal push login errors
  }
  await syncPushStatusToBackend();
}

export async function logoutOneSignal(): Promise<void> {
  activeSupabaseUserId = null;
  if (!initSucceeded) return;
  try {
    const logoutFn = window.OneSignal?.logout
      ? window.OneSignal.logout()
      : OneSignal.logout();
    await withTimeout(logoutFn, 5000, 'OneSignal logout timed out.');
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
    const raw = 'Running inside an iframe (window.self !== window.top).';
    const friendly =
      'Open My Gee in its own browser tab (not inside a preview window) to turn on notifications.';
    const details = await collectPushDiagnostics(raw);
    return {
      status: getPushNotificationStatus(),
      error: friendly,
      details,
    };
  }

  const ready = await initOneSignal();
  if (!ready) {
    const details = await collectPushDiagnostics(rawInitErrorMessage || initErrorMessage);
    notifyStatusListeners();
    return {
      status: getPushNotificationStatus(),
      error: initErrorMessage || 'Could not start notifications right now. Please try again.',
      details,
    };
  }

  let error: string | null = null;
  let rawError: string | null = null;
  try {
    const reqPermPromise = window.OneSignal?.Notifications?.requestPermission
      ? window.OneSignal.Notifications.requestPermission()
      : OneSignal.Notifications.requestPermission();

    const granted = await withTimeout(
      reqPermPromise,
      20000,
      'The browser did not show the notification prompt. Try opening My Gee in a full browser tab or checking site permissions.',
    );

    if (granted && window.OneSignal?.User?.PushSubscription?.optedIn === false) {
      const optInPromise = window.OneSignal?.User?.PushSubscription?.optIn
        ? window.OneSignal.User.PushSubscription.optIn()
        : OneSignal.User.PushSubscription.optIn();
      await withTimeout(optInPromise, 8000, 'Subscribing to notifications timed out.');
    }
    if (userId) {
      activeSupabaseUserId = userId;
      const loginPromise = window.OneSignal?.login
        ? window.OneSignal.login(userId)
        : OneSignal.login(userId);
      await withTimeout(loginPromise, 8000, 'OneSignal login timed out.').catch(() => undefined);
    }
  } catch (err) {
    rawError = formatRawError(err);
    error = toFriendlyOneSignalError(err);
  }

  const finalStatus = getPushNotificationStatus();
  let details: PushDiagnosticDetails | null = null;

  if (error || finalStatus === 'off') {
    if (!error && finalStatus === 'off') {
      error = 'Notifications could not be turned on.';
      rawError =
        rawError ||
        `requestPermission finished without enabling push (Notification.permission=${
          typeof Notification !== 'undefined' ? Notification.permission : 'unavailable'
        }, optedIn=${String(window.OneSignal?.User?.PushSubscription?.optedIn)})`;
    }
    details = await collectPushDiagnostics(rawError);
  } else {
    lastDiagnostics = null;
  }

  notifyStatusListeners();
  void syncPushStatusToBackend();
  return {
    status: finalStatus,
    error,
    details,
  };
}

export function subscribePushStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}
