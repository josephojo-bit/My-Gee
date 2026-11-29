const PENDING_INVITE_KEY = 'mygee_pending_invite';

export function savePendingInvite(code: string): void {
  try {
    sessionStorage.setItem(PENDING_INVITE_KEY, code.trim().toUpperCase());
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function readPendingInvite(): string | null {
  try {
    return sessionStorage.getItem(PENDING_INVITE_KEY);
  } catch {
    return null;
  }
}

export function clearPendingInvite(): void {
  try {
    sessionStorage.removeItem(PENDING_INVITE_KEY);
  } catch {
    // Ignore storage errors
  }
}
