import {useCallback, useEffect, useState} from 'react';
import {
  detectIOSDevice,
  detectStandaloneMode,
  getPushNotificationStatus,
  requestPushPermission,
  subscribePushStatus,
  type PushNotificationStatus,
} from '../lib/oneSignal';

export function usePushNotifications(userId?: string) {
  const [status, setStatus] = useState<PushNotificationStatus>(getPushNotificationStatus);
  const [requesting, setRequesting] = useState(false);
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

  const turnOnNotifications = useCallback(async () => {
    if (requesting) return status;
    setRequesting(true);
    const next = await requestPushPermission(userId);
    setStatus(next);
    setRequesting(false);
    return next;
  }, [requesting, status, userId]);

  return {
    status,
    requesting,
    isIOS,
    isInstalled,
    turnOnNotifications,
  };
}
