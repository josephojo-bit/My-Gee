import {useEffect, useState} from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  Check,
  Download,
  ExternalLink,
  LogOut,
  Moon,
  Pencil,
  PlusSquare,
  Send,
  Share,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react';
import {Link, useNavigate} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {InstallAppCard} from '../components/InstallPromptBanner';
import {useTheme, type ThemePreference} from '../components/ThemeContext';
import {useToast} from '../components/Toast';
import {Avatar, BottomSheet, BrandMark, Button, Card} from '../components/UiPrimitives';
import {usePushNotifications} from '../hooks/usePushNotifications';
import {clearAllCircleTabMemory} from '../lib/circleTabMemory';
import {normalizeNigerianInput, toLocalNigerianFormat} from '../lib/phone';
import {callRpc} from '../lib/rpc';
import type {
  NotificationLevel,
  NotificationSettings,
  SendTestPushResult,
} from '../types/mygee';

const CONSENT_LABEL =
  "I agree that my name and number can be shared with the people I'm matched with.";

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  Icon: typeof Smartphone;
}> = [
  {value: 'system', label: 'Match my phone', Icon: Smartphone},
  {value: 'light', label: 'Light', Icon: Sun},
  {value: 'dark', label: 'Dark', Icon: Moon},
];

const NOTIFICATION_STYLE_OPTIONS: Array<{
  value: NotificationLevel;
  label: string;
  description?: string;
}> = [
  {value: 'full', label: 'Full', description: 'All the gentle reminders'},
  {
    value: 'essential',
    label: 'Essential',
    description: 'New Gees, time running out, and confirmations only',
  },
  {value: 'off', label: 'Off'},
];

const TEST_PUSH_COOLDOWN_MS = 60 * 1000;
let lastTestPushTappedAt = 0;

function getRemainingTestPushSeconds(): number {
  const remainingMs = lastTestPushTappedAt + TEST_PUSH_COOLDOWN_MS - Date.now();
  return remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;
}

type NotificationDeviceType = 'android' | 'iphone' | 'computer';

const BLOCKED_STEPS: Record<NotificationDeviceType, {label: string; text: string}> = {
  android: {
    label: 'Android (Chrome)',
    text: 'Tap the lock icon next to the address, choose Permissions, then set Notifications to Allow. Then reload My Gee.',
  },
  iphone: {
    label: 'iPhone',
    text: 'Add My Gee to your Home Screen first (Share, then Add to Home Screen), open it from there, then allow notifications when asked. You need iOS 16.4 or later.',
  },
  computer: {
    label: 'Computer',
    text: 'Click the lock icon next to the address and allow Notifications.',
  },
};

function detectNotificationDevice(): NotificationDeviceType {
  if (typeof navigator === 'undefined') return 'computer';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) {
    return 'iphone';
  }
  if (/Android/i.test(ua)) {
    return 'android';
  }
  return 'computer';
}

export function ProfileScreen({
  onboardingMode = false,
  pendingInviteCode,
  onCompleted,
}: {
  onboardingMode?: boolean;
  pendingInviteCode?: string | null;
  onCompleted?: () => void;
}) {
  const navigate = useNavigate();
  const {user, profile, profilePrivate, refreshProfile, signOut} = useAuth();
  const {preference, setPreference} = useTheme();
  const {showError, showSuccess, showToast} = useToast();
  const {
    status: pushStatus,
    requesting: requestingPush,
    error: pushError,
    details: pushDetails,
    isIOS,
    isInstalled,
    turnOnNotifications,
  } = usePushNotifications(user?.id);

  const [showPushDetails, setShowPushDetails] = useState(false);
  const [showOtherDevices, setShowOtherDevices] = useState(false);
  const detectedDevice = detectNotificationDevice();
  const [notificationLevel, setNotificationLevel] = useState<NotificationLevel>('full');
  const [loadingNotifSettings, setLoadingNotifSettings] = useState(false);
  const [savingNotifLevel, setSavingNotifLevel] = useState(false);
  const [sendingTestPush, setSendingTestPush] = useState(false);
  const [testPushMessage, setTestPushMessage] = useState<{
    tone: 'info' | 'error';
    text: string;
  } | null>(null);
  const [testPushCooldown, setTestPushCooldown] = useState<number>(getRemainingTestPushSeconds);

  const initialName =
    profile?.name ||
    (typeof user?.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '') ||
    '';

  const [name, setName] = useState(initialName);
  const [whatsapp, setWhatsapp] = useState(
    profilePrivate?.whatsapp_number ? toLocalNigerianFormat(profilePrivate.whatsapp_number) : '',
  );
  const [consent, setConsent] = useState(Boolean(profile?.consent_shared_at));
  const [notifyReminders, setNotifyReminders] = useState(
    profilePrivate?.notify_reminders ?? true,
  );
  const [isEditing, setIsEditing] = useState(onboardingMode);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingReminders, setTogglingReminders] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.name && !name) {
      setName(profile.name);
    }
    if (profile?.consent_shared_at) {
      setConsent(true);
    }
    if (profilePrivate) {
      setWhatsapp(toLocalNigerianFormat(profilePrivate.whatsapp_number));
      setNotifyReminders(profilePrivate.notify_reminders);
    }
  }, [profile?.name, profile?.consent_shared_at, profilePrivate]);

  useEffect(() => {
    if (onboardingMode || !user?.id) return;
    let active = true;
    setLoadingNotifSettings(true);
    void callRpc<NotificationSettings>('get_notification_settings').then(({data, error}) => {
      if (!active) return;
      setLoadingNotifSettings(false);
      if (
        !error &&
        data &&
        (data.level === 'full' || data.level === 'essential' || data.level === 'off')
      ) {
        setNotificationLevel(data.level);
      }
    });
    return () => {
      active = false;
    };
  }, [onboardingMode, user?.id]);

  useEffect(() => {
    if (testPushCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setTestPushCooldown(getRemainingTestPushSeconds());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [testPushCooldown]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = name.trim();
    const cleanPhone = normalizeNigerianInput(whatsapp);

    if (!cleanName) {
      const msg = 'Please enter your name so your Gees recognise you.';
      setFormError(msg);
      showError(msg);
      return;
    }

    if (!cleanPhone) {
      const msg = 'Please enter your Nigerian WhatsApp number (for example 08012345678).';
      setFormError(msg);
      showError(msg);
      return;
    }

    if (!consent) {
      const msg = 'Please tick the box to agree to share your name and number with your matches.';
      setFormError(msg);
      showError(msg);
      return;
    }

    setSaving(true);
    const {error} = await callRpc('save_profile', {
      p_name: cleanName,
      p_whatsapp: cleanPhone,
      p_consent: consent,
    });
    setSaving(false);

    if (error) {
      setFormError(error);
      showError(error);
      return;
    }

    await refreshProfile();
    setFormError(null);
    if (!onboardingMode) {
      setIsEditing(false);
    }
    showSuccess(onboardingMode ? 'Profile saved!' : 'Profile updated.');
    onCompleted?.();
  };

  const handleToggleReminders = async () => {
    const next = !notifyReminders;
    setTogglingReminders(true);
    const {error} = await callRpc('set_reminder_preference', {
      p_enabled: next,
    });
    setTogglingReminders(false);

    if (error) {
      showError(error);
      return;
    }

    setNotifyReminders(next);
    await refreshProfile();
    showSuccess(next ? 'Reminders turned on.' : 'Reminders turned off.');
  };

  const handleSelectNotificationLevel = async (nextLevel: NotificationLevel) => {
    if (savingNotifLevel || nextLevel === notificationLevel) return;
    const previous = notificationLevel;
    setNotificationLevel(nextLevel);
    setSavingNotifLevel(true);

    const {error} = await callRpc('set_notification_level', {
      p_level: nextLevel,
    });

    setSavingNotifLevel(false);

    if (error) {
      setNotificationLevel(previous);
      showError(error);
      return;
    }

    showSuccess('Notification style updated.');
  };

  const handleSendTestPush = async () => {
    if (sendingTestPush || testPushCooldown > 0) return;

    lastTestPushTappedAt = Date.now();
    setTestPushCooldown(60);
    setSendingTestPush(true);
    setTestPushMessage(null);

    const {data, error} = await callRpc<string | SendTestPushResult>('send_test_push');
    setSendingTestPush(false);

    const returnedMsg =
      typeof data === 'string'
        ? data
        : data && typeof data.message === 'string' && data.message.trim().length > 0
          ? data.message
          : null;

    if (error) {
      const msg = returnedMsg || error;
      setTestPushMessage({tone: 'error', text: msg});
      showError(msg);
      return;
    }

    const msg = returnedMsg || 'Test notification sent.';
    setTestPushMessage({tone: 'info', text: msg});
    showToast(msg, 'info');
  };

  const handleDownloadMyData = async () => {
    if (exportingData) return;
    setExportingData(true);
    setExportError(null);

    const {data, error} = await callRpc<unknown>('export_my_data');
    setExportingData(false);

    if (error) {
      setExportError(error);
      showError(error);
      return;
    }

    try {
      const json = JSON.stringify(data ?? {}, null, 2);
      const blob = new Blob([json], {type: 'application/json;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'my-gee-data.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showSuccess('Your data download started.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not download your data right now.';
      setExportError(msg);
      showError(msg);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deletingAccount || deleteConfirmInput !== 'DELETE') return;

    setDeletingAccount(true);
    setDeleteError(null);

    const {data, error} = await callRpc<{ok?: boolean; error?: string; message?: string}>(
      'delete_my_account',
      {p_confirm: 'DELETE'},
    );

    if (error) {
      const msg =
        data && typeof data === 'object' && typeof data.message === 'string' && data.message
          ? data.message
          : error;
      setDeletingAccount(false);
      setDeleteError(msg);
      showError(msg);
      return;
    }

    setDeletingAccount(false);
    setDeleteSheetOpen(false);
    navigate('/goodbye', {replace: true});
    await signOut();
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage errors
    }
    try {
      window.sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }
    clearAllCircleTabMemory();
  };

  const displayNumber = profilePrivate?.whatsapp_number
    ? toLocalNigerianFormat(profilePrivate.whatsapp_number)
    : 'Not set';

  const editForm = (
    <Card className="sm:p-6">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              {onboardingMode ? 'Set up your profile' : 'Edit profile'}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--text-2)]">
              {onboardingMode
                ? 'So the people in your Circle know who you are and how to reach you.'
                : 'Update your name or Nigerian WhatsApp number.'}
            </p>
          </div>
          {!onboardingMode ? (
            <button
              type="button"
              onClick={() => {
                setIsEditing(false);
                setFormError(null);
                setName(profile?.name || '');
                setWhatsapp(
                  profilePrivate?.whatsapp_number
                    ? toLocalNigerianFormat(profilePrivate.whatsapp_number)
                    : '',
                );
              }}
              className="min-h-[40px] px-2 text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)]"
            >
              Cancel
            </button>
          ) : null}
        </div>

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-3.5 py-3 text-xs font-medium text-[var(--text)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="profile-name" className="block text-sm font-semibold text-[var(--text)]">
            Name
          </label>
          <input
            id="profile-name"
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setFormError(null);
            }}
            placeholder="e.g. Tunde Adebayo"
            className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="profile-whatsapp"
            className="block text-sm font-semibold text-[var(--text)]"
          >
            WhatsApp number
          </label>
          <input
            id="profile-whatsapp"
            type="tel"
            inputMode="tel"
            required
            value={whatsapp}
            onChange={(e) => {
              setWhatsapp(e.target.value);
              setFormError(null);
            }}
            placeholder="08012345678"
            className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text)] tabular-nums placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-[var(--text-2)]">Nigerian mobile number</p>
        </div>

        <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
          <input
            type="checkbox"
            required={onboardingMode}
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setFormError(null);
            }}
            className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[var(--primary)]"
          />
          <span className="text-xs leading-relaxed text-[var(--text)]">{CONSENT_LABEL}</span>
        </label>

        <p className="text-xs leading-relaxed text-[var(--text-2)]">
          By continuing you agree to the{' '}
          <Link
            to="/privacy"
            className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
          >
            privacy notice
          </Link>
          . Your WhatsApp number is only shown to the person assigned to contact you.
        </p>

        <Button type="submit" fullWidth loading={saving} className="min-h-[50px]">
          <Check className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Saving...' : onboardingMode ? 'Save and continue' : 'Save changes'}
        </Button>
      </form>
    </Card>
  );

  if (onboardingMode) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-8">
        <div className="w-full max-w-md space-y-5">
          <div className="flex flex-col items-center text-center">
            <BrandMark className="w-14 h-auto" />
            <h1 className="mt-3 text-xl font-bold tracking-tight text-[var(--text)]">
              Welcome to My Gee
            </h1>
            {pendingInviteCode ? (
              <p className="mt-1 text-xs font-medium text-[var(--orange-text)]">
                Finish your profile to join circle {pendingInviteCode}
              </p>
            ) : null}
          </div>

          {editForm}

          <div className="text-center">
            <button
              type="button"
              onClick={signOut}
              className="min-h-[44px] px-4 text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)]"
            >
              Use a different account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card>
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={profile?.name} avatarUrl={profile?.avatar_url} size="lg" />
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-[var(--text)]">
                {profile?.name || 'Your Profile'}
              </h1>
              <p className="mt-0.5 text-sm font-medium text-[var(--text-2)] tabular-nums">
                {displayNumber}
              </p>
              {user?.email ? (
                <p className="mt-0.5 truncate text-xs text-[var(--text-2)]">{user.email}</p>
              ) : null}
            </div>
          </div>

          {!isEditing ? (
            <Button
              variant="secondary"
              onClick={() => setIsEditing(true)}
              className="min-h-[44px] px-3.5 text-xs"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </Button>
          ) : null}
        </div>
      </Card>

      {isEditing ? editForm : null}

      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)]">Appearance</h2>
          <p className="mt-0.5 text-xs text-[var(--text-2)]">
            Choose how My Gee looks on this device.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Appearance"
          className="grid grid-cols-3 gap-2"
        >
          {THEME_OPTIONS.map(({value, label, Icon}) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPreference(value)}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-center text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--link)] bg-[var(--blue-tint-bg)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[var(--link)]' : 'text-[var(--text-2)]'}`}
                  aria-hidden="true"
                />
                <span className="leading-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--orange-tint-bg)] text-[var(--orange-text)]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">Reminders</h2>
              <p className="mt-0.5 text-xs text-[var(--text-2)]">
                Get gentle nudges for new Gees and confirmations.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={notifyReminders}
            aria-label="Reminders"
            disabled={togglingReminders}
            onClick={handleToggleReminders}
            className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
              notifyReminders ? 'bg-[var(--primary)]' : 'bg-[var(--border-strong)]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                notifyReminders ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </Card>

      <Card className="space-y-3.5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--blue-tint-bg)] text-[var(--link)]">
            <BellRing className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-[var(--text)]">Phone notifications</h2>
            <p className="mt-0.5 text-xs text-[var(--text-2)]">
              Get a gentle nudge on your phone before a cycle ends
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs">
          <span className="font-medium text-[var(--text-2)]">Status</span>
          <span
            className={`font-bold ${
              pushStatus === 'on'
                ? 'text-[var(--green-text)]'
                : pushStatus === 'blocked'
                  ? 'text-[var(--orange-text)]'
                  : 'text-[var(--text)]'
            }`}
          >
            {pushStatus === 'on'
              ? 'On'
              : pushStatus === 'off'
                ? 'Off'
                : pushStatus === 'blocked'
                  ? 'Blocked'
                  : 'Not supported'}
          </span>
        </div>

        {pushStatus === 'blocked' ? (
          <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 text-xs leading-relaxed text-[var(--text-2)]">
            <p className="text-[var(--text)]">{BLOCKED_STEPS[detectedDevice].text}</p>

            <button
              type="button"
              onClick={() => setShowOtherDevices((prev) => !prev)}
              aria-expanded={showOtherDevices}
              className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
            >
              {showOtherDevices ? 'Hide other devices' : 'Show other devices'}
            </button>

            {showOtherDevices ? (
              <div className="space-y-2 border-t border-[var(--border)] pt-2.5">
                {(Object.keys(BLOCKED_STEPS) as NotificationDeviceType[])
                  .filter((device) => device !== detectedDevice)
                  .map((device) => (
                    <div key={device}>
                      <p className="font-semibold text-[var(--text)]">
                        {BLOCKED_STEPS[device].label}
                      </p>
                      <p>{BLOCKED_STEPS[device].text}</p>
                    </div>
                  ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {pushError || pushDetails ? (
          <div className="space-y-2">
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p>{pushError || 'Could not turn on notifications right now.'}</p>
                {pushDetails ? (
                  <button
                    type="button"
                    onClick={() => setShowPushDetails((prev) => !prev)}
                    className="text-xs font-semibold text-[var(--link)] underline underline-offset-2"
                  >
                    {showPushDetails ? 'Hide details' : 'Show details'}
                  </button>
                ) : null}
              </div>
            </div>

            {showPushDetails && pushDetails ? (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-2)] break-words">
                <dl className="space-y-1.5">
                  <div>
                    <dt className="font-semibold text-[var(--text)]">Error message</dt>
                    <dd className="font-mono text-[11px]">{pushDetails.rawError}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--text)]">Current page address</dt>
                    <dd className="font-mono text-[11px]">{pushDetails.origin}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--text)]">Browser support</dt>
                    <dd>
                      Service workers: {pushDetails.supportsServiceWorkers ? 'Yes' : 'No'} ·
                      Notifications: {pushDetails.supportsNotifications ? 'Yes' : 'No'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--text)]">Service worker registered</dt>
                    <dd className="font-mono text-[11px]">
                      {pushDetails.serviceWorkerRegistered
                        ? `Yes (${pushDetails.serviceWorkerScriptUrls.join(', ') || 'URL unavailable'})`
                        : 'No'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--text)]">
                      /OneSignalSDKWorker.js fetch
                    </dt>
                    <dd className="font-mono text-[11px]">
                      {pushDetails.oneSignalWorkerStatus} · Content-Type:{' '}
                      {pushDetails.oneSignalWorkerContentType}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--text)]">Config App ID empty</dt>
                    <dd>{pushDetails.appIdEmpty ? 'Yes' : 'No'}</dd>
                  </div>
                </dl>
              </div>
            ) : null}
          </div>
        ) : null}

        {isIOS && !isInstalled ? (
          <div className="rounded-2xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] p-3.5">
            <p className="flex flex-wrap items-center gap-1 text-xs leading-relaxed text-[var(--text)]">
              <span>Tap</span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 font-semibold text-[var(--text)]">
                <Share className="h-3.5 w-3.5 text-[var(--link)]" aria-hidden="true" />
                Share
              </span>
              <span>, then</span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2 py-0.5 font-semibold text-[var(--text)]">
                <PlusSquare className="h-3.5 w-3.5 text-[var(--link)]" aria-hidden="true" />
                Add to Home Screen
              </span>
              <span>, then open My Gee from your home screen and turn notifications on</span>
            </p>
          </div>
        ) : pushStatus === 'off' ? (
          <Button
            fullWidth
            loading={requestingPush}
            disabled={requestingPush}
            onClick={async () => {
              const outcome = await turnOnNotifications();
              if (outcome.error) {
                showError(outcome.error);
              } else if (outcome.status === 'on') {
                showSuccess('Phone notifications turned on.');
              }
            }}
          >
            <BellRing className="h-4 w-4" aria-hidden="true" />
            {requestingPush ? 'Turning on...' : 'Turn on notifications'}
          </Button>
        ) : null}

        <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
          <div>
            <h3 className="text-xs font-bold text-[var(--text)]">Notification style</h3>
          </div>

          <div
            role="radiogroup"
            aria-label="Notification style"
            className="space-y-2"
          >
            {NOTIFICATION_STYLE_OPTIONS.map((option) => {
              const active = notificationLevel === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={loadingNotifSettings || savingNotifLevel}
                  onClick={() => handleSelectNotificationLevel(option.value)}
                  className={`flex min-h-[48px] w-full items-start gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors disabled:opacity-60 ${
                    active
                      ? 'border-[var(--link)] bg-[var(--blue-tint-bg)] text-[var(--text)]'
                      : 'border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      active
                        ? 'border-[var(--primary)] bg-[var(--primary)]'
                        : 'border-[var(--border-strong)] bg-[var(--card)]'
                    }`}
                  >
                    {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-[var(--text)]">
                      {option.label}
                    </span>
                    {option.description ? (
                      <span className="mt-0.5 block text-xs text-[var(--text-2)]">
                        {option.description}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="text-xs leading-relaxed text-[var(--text-2)]">
            We send at most 2 a day, never at night, and never show names on your lock screen.
          </p>
        </div>

        <div className="space-y-2 border-t border-[var(--border)] pt-3.5">
          <Button
            variant="secondary"
            fullWidth
            loading={sendingTestPush}
            disabled={sendingTestPush || testPushCooldown > 0}
            onClick={handleSendTestPush}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {sendingTestPush
              ? 'Sending test notification...'
              : testPushCooldown > 0
                ? `Send me a test notification (${testPushCooldown}s)`
                : 'Send me a test notification'}
          </Button>

          {testPushMessage ? (
            <p
              role={testPushMessage.tone === 'error' ? 'alert' : 'status'}
              className={`rounded-2xl px-3.5 py-2.5 text-xs font-medium ${
                testPushMessage.tone === 'error'
                  ? 'border border-[var(--error-border)] bg-[var(--error-bg)] text-[var(--text)]'
                  : 'border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] text-[var(--text)]'
              }`}
            >
              {testPushMessage.text}
            </p>
          ) : null}
        </div>
      </Card>

      <InstallAppCard />

      <Card className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--green-tint-bg)] text-[var(--green)]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-[var(--text)]">Privacy and data</h2>
            <p className="mt-0.5 text-xs text-[var(--text-2)]">
              Your number stays private and is shared only with your assigned Gees.
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          fullWidth
          loading={exportingData}
          disabled={exportingData}
          onClick={handleDownloadMyData}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {exportingData ? 'Preparing your data...' : 'Download my data'}
        </Button>

        {exportError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
              aria-hidden="true"
            />
            <span>{exportError}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            to="/privacy"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-semibold text-[var(--link)] transition-colors hover:bg-[var(--surface-elevated)]"
          >
            <span>Privacy notice</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link
            to="/terms"
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs font-semibold text-[var(--link)] transition-colors hover:bg-[var(--surface-elevated)]"
          >
            <span>Terms</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="border-t border-[var(--border)] pt-3.5">
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmInput('');
              setDeleteError(null);
              setDeleteSheetOpen(true);
            }}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-4 text-sm font-semibold text-[var(--error-text)] transition-opacity hover:opacity-90"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete my account
          </button>
        </div>
      </Card>

      <Card>
        <Button variant="secondary" fullWidth onClick={signOut}>
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </Button>
      </Card>

      <BottomSheet
        open={deleteSheetOpen}
        onClose={() => {
          if (deletingAccount) return;
          setDeleteSheetOpen(false);
          setDeleteError(null);
        }}
        title="Delete my account"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <p className="rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] p-3.5 text-xs leading-relaxed text-[var(--text)]">
            This permanently deletes your account, WhatsApp number, Circle memberships and Gees.
            Gees that involved you will disappear from other members&apos; history. This cannot be
            undone.
          </p>

          <div>
            <label
              htmlFor="delete-confirm-input"
              className="block text-xs font-semibold text-[var(--text)]"
            >
              Type <span className="font-mono font-bold">DELETE</span> to confirm
            </label>
            <input
              id="delete-confirm-input"
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              value={deleteConfirmInput}
              onChange={(e) => {
                setDeleteConfirmInput(e.target.value);
                setDeleteError(null);
              }}
              placeholder="DELETE"
              disabled={deletingAccount}
              className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 font-mono text-sm font-semibold tracking-wider text-[var(--text)] placeholder:text-[var(--text-2)]/60 focus:border-[var(--error-text)] focus:bg-[var(--card)] focus:outline-none"
            />
          </div>

          {deleteError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
                aria-hidden="true"
              />
              <span>{deleteError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              disabled={deletingAccount}
              onClick={() => {
                setDeleteSheetOpen(false);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            <button
              type="submit"
              disabled={deleteConfirmInput !== 'DELETE' || deletingAccount}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#C82828] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#AE1F1F] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#DC3545] dark:hover:bg-[#BB2D3B]"
            >
              {deletingAccount ? 'Deleting...' : 'Delete forever'}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
