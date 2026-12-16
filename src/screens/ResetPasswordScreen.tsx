import {useEffect, useMemo, useState} from 'react';
import {AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound} from 'lucide-react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {ForgotPasswordCard} from '../components/ForgotPasswordCard';
import {useToast} from '../components/Toast';
import {BrandMark, Button, Card} from '../components/UiPrimitives';
import {supabase} from '../lib/supabase';

function parseUrlAuthError(search: string, hash: string): string | null {
  const queryParams = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));

  const errorCode = hashParams.get('error_code') || queryParams.get('error_code');
  const errorDesc = hashParams.get('error_description') || queryParams.get('error_description');
  const error = hashParams.get('error') || queryParams.get('error');

  if (!error && !errorCode && !errorDesc) return null;

  if (
    errorCode === 'otp_expired' ||
    (errorDesc && /expired|invalid/i.test(errorDesc)) ||
    error === 'access_denied'
  ) {
    return 'This password reset link is invalid or has expired.';
  }

  return errorDesc || 'This password reset link is invalid or has expired.';
}

export function ResetPasswordScreen() {
  const {session} = useAuth();
  const {search, hash} = useLocation();
  const navigate = useNavigate();
  const {showError, showSuccess} = useToast();

  const urlError = useMemo(() => parseUrlAuthError(search, hash), [hash, search]);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const [showRequestNewLink, setShowRequestNewLink] = useState(false);
  const [linkExpiredDuringSubmit, setLinkExpiredDuringSubmit] = useState(false);

  useEffect(() => {
    if (!updated) return;
    const timer = window.setTimeout(() => {
      navigate('/', {replace: true});
    }, 1200);
    return () => {
      window.clearTimeout(timer);
    };
  }, [navigate, updated]);

  const isInvalidOrExpired = Boolean(urlError) || !session || linkExpiredDuringSubmit;

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (newPassword.length < 6) {
      const msg = 'Password must be at least 6 characters.';
      setFormError(msg);
      showError(msg);
      return;
    }

    if (newPassword !== confirmPassword) {
      const msg = 'Passwords do not match.';
      setFormError(msg);
      showError(msg);
      return;
    }

    setSaving(true);
    const {error} = await supabase.auth.updateUser({password: newPassword});
    setSaving(false);

    if (error) {
      const msg = error.message || 'Could not update your password right now.';
      if (/session|expired|invalid|token|auth/i.test(msg)) {
        setLinkExpiredDuringSubmit(true);
      }
      setFormError(msg);
      showError(msg);
      return;
    }

    setUpdated(true);
    showSuccess('Password updated');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <BrandMark className="w-16 h-auto" />
          <span className="mt-3 text-lg font-bold tracking-tight text-[var(--text)]">My Gee</span>
        </div>

        {updated ? (
          <Card className="p-6 text-center sm:p-7">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--green-tint-bg)] text-[var(--green)]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[var(--text)]">Password updated</h1>
            <p className="mt-1.5 text-sm text-[var(--text-2)]">
              Sending you to the home screen...
            </p>
            <Button
              fullWidth
              className="mt-6 min-h-[48px]"
              onClick={() => navigate('/', {replace: true})}
            >
              Go to Home
            </Button>
          </Card>
        ) : showRequestNewLink ? (
          <ForgotPasswordCard
            onBack={() => setShowRequestNewLink(false)}
            backLabel="Back"
          />
        ) : isInvalidOrExpired ? (
          <Card className="space-y-4 p-6 text-center sm:p-7">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--error-icon-bg)] text-[var(--error-text)]">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[var(--text)]">Reset link expired</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-2)]">
                {urlError ||
                  'This password reset link is invalid or has expired. Request a new link to continue.'}
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <Button
                fullWidth
                className="min-h-[50px]"
                onClick={() => setShowRequestNewLink(true)}
              >
                Send a new reset link
              </Button>
              <Button
                variant="secondary"
                fullWidth
                className="min-h-[48px]"
                onClick={() => navigate('/welcome', {replace: true})}
              >
                Back to sign in
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--blue-tint-bg)] text-[var(--link)]">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-[var(--text)]">Choose a new password</h1>
                <p className="mt-0.5 text-xs text-[var(--text-2)]">
                  Use at least 6 characters for your new password.
                </p>
              </div>
            </div>

            {formError ? (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-3.5 py-3 text-xs font-medium text-[var(--text)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
                  aria-hidden="true"
                />
                <span>{formError}</span>
              </div>
            ) : null}

            <form onSubmit={handleSavePassword} className="space-y-3.5">
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  New password
                </label>
                <div className="relative mt-1">
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="At least 6 characters"
                    className="min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] pl-4 pr-12 text-sm text-[var(--text)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-2)] hover:text-[var(--text)]"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Confirm new password
                </label>
                <div className="relative mt-1">
                  <input
                    id="reset-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="At least 6 characters"
                    className="min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] pl-4 pr-12 text-sm text-[var(--text)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-2)] hover:text-[var(--text)]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                fullWidth
                loading={saving}
                className="mt-2 min-h-[50px]"
              >
                {saving ? 'Saving password...' : 'Save new password'}
              </Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
