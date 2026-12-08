import {useCallback, useEffect, useState} from 'react';
import {
  collectPushDiagnostics,
  detectIOSDevice,
  detectStandaloneMode,
  getLastPushDiagnostics,
  getLastPushError,
  getPushNotificationStatus,
  requestPushPermission,
  subscribePushStatus,
  type PushDiagnosticDetails,
  type PushNotificationStatus,
  type PushPermissionOutcome,
} from '../lib/oneSignal';

export function usePushNotifications(userId?: string) {
  const [status, setStatus] = useState<PushNotificationStatus>(getPushNotificationStatus);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(getLastPushError);
  const [details, setDetails] = useState<PushDiagnosticDetails | null>(getLastPushDiagnostics);
  const [isIOS] = useState<boolean>(detectIOSDevice);
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandaloneMode);

  const refreshStatus = useCallback(() => {
    setIsInstalled(detectStandaloneMode());
    const nextStatus = getPushNotificationStatus();
    setStatus(nextStatus);
    if (nextStatus === 'on') {
      setError(null);
      setDetails(null);
    } else {
      const latestError = getLastPushError();
      if (latestError) {
        setError(latestError);
      }
      const latestDetails = getLastPushDiagnostics();
      if (latestDetails) {
        setDetails(latestDetails);
      }
    }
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
      return {status, error, details};
    }
    setRequesting(true);
    setError(null);
    try {
      const outcome = await requestPushPermission(userId);
      setStatus(outcome.status);
      setError(outcome.error);
      setDetails(outcome.details);
      return outcome;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      const msg =
        err instanceof Error ? err.message : 'Could not turn on notifications right now.';
      const diag = await collectPushDiagnostics(raw);
      setError(msg);
      setDetails(diag);
      return {status: getPushNotificationStatus(), error: msg, details: diag};
    } finally {
      setRequesting(false);
    }
  }, [details, error, requesting, status, userId]);

  return {
    status,
    requesting,
    error,
    details,
    isIOS,
    isInstalled,
    turnOnNotifications,
  };
}
