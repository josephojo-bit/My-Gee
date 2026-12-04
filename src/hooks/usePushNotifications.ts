import {useCallback, useEffect, useState} from 'react';
import {
  detectIOSDevice,
  detectStandaloneMode,
  getPushNotificationStatus,
  requestPushPermission,
  subscribePushStatus,
  type PushNotificationStatus,
  type PushPermissionOutcome,
} from '../lib/oneSignal';

export function usePushNotifications(userId?: string) {
  const [status, setStatus] = useState<PushNotificationStatus>(getPushNotificationStatus);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isIOS] = useState<boolean>(detectIOSDevice);
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandaloneMode);

  const refreshStatus = useCallback(() => {
    setIsInstalled(detectStandaloneMode());
    setStatus(getPushNotificationStatus());
  }, []);

  useEffect(() => {
    refreshStatus();
    const unsubscribe = subscribePushStatus(refreshStatus);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshStatus();
      }
    };

    window.addEventListener('focus', refreshStatus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', refreshStatus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshStatus]);

  const turnOnNotifications = useCallback(async (): Promise<PushPermissionOutcome> => {
    if (requesting) {
      return {status, error};
    }
    setRequesting(true);
    setError(null);
    try {
      const outcome = await requestPushPermission(userId);
      setStatus(outcome.status);
      setError(outcome.error);
      return outcome;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not turn on notifications right now.';
      setError(msg);
      return {status: getPushNotificationStatus(), error: msg};
    } finally {
      setRequesting(false);
    }
  }, [error, requesting, status, userId]);

  return {
    status,
    requesting,
    error,
    isIOS,
    isInstalled,
    turnOnNotifications,
  };
}
