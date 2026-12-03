import {useEffect, useState} from 'react';
import {
  AlertCircle,
  Bell,
  Check,
  LogOut,
  Moon,
  Pencil,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import {useAuth} from '../components/AuthContext';
import {InstallAppCard} from '../components/InstallPromptBanner';
import {useTheme, type ThemePreference} from '../components/ThemeContext';
import {useToast} from '../components/Toast';
import {Avatar, BrandMark, Button, Card} from '../components/UiPrimitives';
import {normalizeNigerianInput, toLocalNigerianFormat} from '../lib/phone';
import {callRpc} from '../lib/rpc';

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

export function ProfileScreen({
  onboardingMode = false,
  pendingInviteCode,
  onCompleted,
}: {
  onboardingMode?: boolean;
  pendingInviteCode?: string | null;
  onCompleted?: () => void;
}) {
  const {user, profile, profilePrivate, refreshProfile, signOut} = useAuth();
  const {preference, setPreference} = useTheme();
  const {showError, showSuccess} = useToast();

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

  const displayNumber = profilePrivate?.whatsapp_number
    ? toLocalNigerianFormat(profilePrivate.whatsapp_number)
    : 'Not set';

  const editForm = (
    <Card className="sm:p-6">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--mg-ink)]">
              {onboardingMode ? 'Set up your profile' : 'Edit profile'}
            </h2>
            <p className="mt-0.5 text-sm text-[var(--mg-muted)]">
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
              className="min-h-[40px] px-2 text-xs font-semibold text-[var(--mg-muted)] hover:text-[var(--mg-ink)]"
            >
              Cancel
            </button>
          ) : null}
        </div>

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] px-3.5 py-3 text-xs font-medium text-[var(--mg-ink)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mg-amber-text)]"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="profile-name" className="block text-sm font-semibold text-[var(--mg-ink)]">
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
            className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[var(--mg-border-strong)] bg-[var(--mg-surface-subtle)] px-4 text-sm text-[var(--mg-ink)] placeholder:text-[var(--mg-subtle)] focus:border-[var(--mg-accent)] focus:bg-[var(--mg-surface)] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="profile-whatsapp"
            className="block text-sm font-semibold text-[var(--mg-ink)]"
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
            className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[var(--mg-border-strong)] bg-[var(--mg-surface-subtle)] px-4 text-sm text-[var(--mg-ink)] tabular-nums placeholder:text-[var(--mg-subtle)] focus:border-[var(--mg-accent)] focus:bg-[var(--mg-surface)] focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-[var(--mg-muted)]">Nigerian mobile number</p>
        </div>

        <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] p-3.5">
          <input
            type="checkbox"
            required={onboardingMode}
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              setFormError(null);
            }}
            className="mt-0.5 h-5 w-5 shrink-0 rounded accent-[var(--mg-teal)]"
          />
          <span className="text-xs leading-relaxed text-[var(--mg-ink)]">{CONSENT_LABEL}</span>
        </label>

        <Button type="submit" fullWidth loading={saving} className="min-h-[50px]">
          <Check className="h-4 w-4" aria-hidden="true" />
          {saving ? 'Saving...' : onboardingMode ? 'Save and continue' : 'Save changes'}
        </Button>
      </form>
    </Card>
  );

  if (onboardingMode) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--mg-bg)] px-4 py-8">
        <div className="w-full max-w-md space-y-5">
          <div className="flex flex-col items-center text-center">
            <BrandMark className="w-14 h-auto" />
            <h1 className="mt-3 text-xl font-bold tracking-tight text-[var(--mg-ink)]">
              Welcome to My Gee
            </h1>
            {pendingInviteCode ? (
              <p className="mt-1 text-xs font-medium text-[var(--mg-amber-text)]">
                Finish your profile to join circle {pendingInviteCode}
              </p>
            ) : null}
          </div>

          {editForm}

          <div className="text-center">
            <button
              type="button"
              onClick={signOut}
              className="min-h-[44px] px-4 text-xs font-semibold text-[var(--mg-muted)] hover:text-[var(--mg-ink)]"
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
              <h1 className="truncate text-lg font-bold text-[var(--mg-ink)]">
                {profile?.name || 'Your Profile'}
              </h1>
              <p className="mt-0.5 text-sm font-medium text-[var(--mg-muted)] tabular-nums">
                {displayNumber}
              </p>
              {user?.email ? (
                <p className="mt-0.5 truncate text-xs text-[var(--mg-subtle)]">{user.email}</p>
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
          <h2 className="text-sm font-bold text-[var(--mg-ink)]">Appearance</h2>
          <p className="mt-0.5 text-xs text-[var(--mg-muted)]">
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
                    ? 'border-[var(--mg-accent)] bg-[var(--mg-surface-tint)] text-[var(--mg-ink)]'
                    : 'border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] text-[var(--mg-muted)] hover:bg-[var(--mg-surface-elevated)] hover:text-[var(--mg-ink)]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[var(--mg-accent)]' : 'text-[var(--mg-muted)]'}`}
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--mg-surface-amber)] text-[var(--mg-amber-text)]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--mg-ink)]">Reminders</h2>
              <p className="mt-0.5 text-xs text-[var(--mg-muted)]">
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
              notifyReminders ? 'bg-[var(--mg-teal)]' : 'bg-[var(--mg-border-strong)]'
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

      <InstallAppCard />

      <Card>
        <div className="flex items-center gap-3 text-xs text-[var(--mg-muted)]">
          <ShieldCheck className="h-5 w-5 shrink-0 text-[var(--mg-accent)]" aria-hidden="true" />
          <span>Your number stays private and is shared only with your assigned Gees.</span>
        </div>
        <Button variant="secondary" fullWidth onClick={signOut} className="mt-4">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </Button>
      </Card>
    </div>
  );
}
