import {Download, PlusSquare, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {Button, Card} from './UiPrimitives';

export function InstallBanner() {
  const {canPromptInstall, isInstalled, isIOS, dismissed, promptInstall, dismissBanner} =
    usePWAInstall();

  if (isInstalled || dismissed) {
    return null;
  }

  // Android Chrome / Chromium native install banner
  if (canPromptInstall) {
    return (
      <div className="flex flex-col gap-3 rounded-3xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--text)]">Add My Gee to your home screen</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-2)]">
              Open your Gees in one tap, just like a native app.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            onClick={() => void promptInstall()}
            className="min-h-[44px] flex-1 px-4 text-xs sm:flex-initial"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Install
          </Button>
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss install banner"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl text-[var(--text-2)] hover:bg-[var(--primary)]/10 hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // iPhone / iPad Safari guided instructions card
  if (isIOS) {
    return (
      <div className="rounded-3xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--text)]">
                Add My Gee to your home screen
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-1 text-xs leading-relaxed text-[var(--text-2)]">
                <span>1. Tap</span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 font-semibold text-[var(--text)]">
                  <Share className="h-3.5 w-3.5 text-[var(--link)]" aria-hidden="true" />
                  Share
                </span>
                <span>in Safari, then tap</span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 font-semibold text-[var(--text)]">
                  <PlusSquare className="h-3.5 w-3.5 text-[var(--link)]" aria-hidden="true" />
                  Add to Home Screen
                </span>
                <span>.</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss install instructions"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl text-[var(--text-2)] hover:bg-[var(--primary)]/10 hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return null;
}

export function InstallAppCard() {
  const {canPromptInstall, isInstalled, isIOS, promptInstall} = usePWAInstall();

  if (isInstalled || (!canPromptInstall && !isIOS)) {
    return null;
  }

  return (
    <Card className="space-y-3 border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)]">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
          <Smartphone className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[var(--text)]">Add My Gee to your home screen</h2>
          {canPromptInstall ? (
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-2)]">
              Install My Gee for quick access to your Circles and Gees.
            </p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-2)]">
              In Safari, tap <strong className="text-[var(--text)]">Share</strong> and then{' '}
              <strong className="text-[var(--text)]">Add to Home Screen</strong>.
            </p>
          )}
        </div>
      </div>

      {canPromptInstall ? (
        <Button fullWidth onClick={() => void promptInstall()}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Add My Gee to your home screen
        </Button>
      ) : null}
    </Card>
  );
}
