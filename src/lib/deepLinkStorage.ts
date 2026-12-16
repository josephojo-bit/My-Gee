const PENDING_DEEP_LINK_KEY = 'mygee_pending_deep_link';

export function isRestorableDeepLink(pathname: string, search: string): boolean {
  if (
    !pathname ||
    pathname === '/welcome' ||
    pathname === '/profile-setup' ||
    pathname.startsWith('/join')
  ) {
    return false;
  }

  if (pathname === '/') {
    const params = new URLSearchParams(search);
    return Boolean(params.get('circle'));
  }

  return true;
}

export function savePendingDeepLink(urlPath: string): void {
  try {
    sessionStorage.setItem(PENDING_DEEP_LINK_KEY, urlPath);
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function readPendingDeepLink(): string | null {
  try {
    return sessionStorage.getItem(PENDING_DEEP_LINK_KEY);
  } catch {
    return null;
  }
}

export function clearPendingDeepLink(): void {
  try {
    sessionStorage.removeItem(PENDING_DEEP_LINK_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function consumePendingDeepLink(): string | null {
  const value = readPendingDeepLink();
  if (value) {
    clearPendingDeepLink();
  }
  return value;
}
