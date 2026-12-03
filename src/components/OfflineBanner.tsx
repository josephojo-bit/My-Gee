import {useEffect, useState} from 'react';
import {WifiOff} from 'lucide-react';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 flex items-center justify-center gap-2 border-b border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] px-4 py-2.5 text-center text-xs font-semibold text-[var(--text)]"
    >
      <WifiOff
        className="h-4 w-4 shrink-0 text-[var(--orange-text)]"
        aria-hidden="true"
      />
      <span>You&apos;re offline. Reconnect to see your Gees.</span>
    </div>
  );
}
