import {useEffect, useState} from 'react';
import {AlertCircle, ArrowLeft, Mail} from 'lucide-react';
import {useToast} from './Toast';
import {Button, Card} from './UiPrimitives';
import {supabase} from '../lib/supabase';

const RESET_COOLDOWN_MS = 60 * 1000;
let lastResetRequestedAt = 0;

function getRemainingResetCooldownSeconds(): number {
  const remaining = lastResetRequestedAt + RESET_COOLDOWN_MS - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

function isRateLimitError(error: {status?: number; message?: string} | null | undefined): boolean {
  if (!error) return false;
  if (error.status === 429) return true;
  const msg = (error.message || '').toLowerCase();
  return (
    msg.includes('too many requests') ||
    msg.includes('rate limit') ||
    msg.includes('over_email_send_rate_limit') ||
    msg.includes('for security purposes') ||
    msg.includes('only request this after')
  );
}

export function ForgotPasswordCard({
  initialEmail = '',
  onBack,
  backLabel = 'Back to sign in',
}: {
  initialEmail?: string;
  onBack: () => void;
  backLabel?: string;
}) {
  const {showError} = useToast();
  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState<number>(getRemainingResetCooldownSeconds);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [rateLimitMessage, setRateLimitMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown(getRemainingResetCooldownSeconds());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending || cooldown > 0) return;

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      showError('Enter your email address.');
      return;
    }

    setSending(true);
    setRateLimitMessage(null);
    setSentMessage(null);

    try {
      const {error} = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (isRateLimitError(error)) {
        const msg = 'Too many requests right now. Please wait a minute and try again.';
        setRateLimitMessage(msg);
        showError(msg);
        return;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (isRateLimitError({message: msg})) {
        const friendly = 'Too many requests right now. Please wait a minute and try again.';
        setRateLimitMessage(friendly);
        showError(friendly);
        return;
      }
    } finally {
      setSending(false);
    }

    lastResetRequestedAt = Date.now();
    setCooldown(60);
    setSentMessage(
      'If an account exists for that email, we have sent a reset link. Check your inbox and spam folder.',
    );
  };

  return (
    <Card className="sm:p-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[var(--text-2)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {backLabel}
      </button>

      <h1 className="text-lg font-bold text-[var(--text)]">Reset your password</h1>
      <p className="mt-1 text-xs leading-relaxed text-[var(--text-2)]">
        Enter your email address and we&apos;ll send you a link to choose a new password.
      </p>

      {sentMessage ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] p-3.5 text-xs leading-relaxed text-[var(--text)]"
        >
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[var(--link)]" aria-hidden="true" />
          <p>{sentMessage}</p>
        </div>
      ) : null}

      {rateLimitMessage ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] p-3.5 text-xs leading-relaxed text-[var(--text)]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
            aria-hidden="true"
          />
          <p>{rateLimitMessage}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label htmlFor="reset-request-email" className="block text-xs font-semibold text-[var(--text)]">
            Email address
          </label>
          <input
            id="reset-request-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-2)]/70 focus:border-[var(--link)] focus:bg-[var(--card)] focus:outline-none"
          />
        </div>

        <Button
          type="submit"
          fullWidth
          loading={sending}
          disabled={sending || cooldown > 0}
          className="min-h-[50px]"
        >
          {sending
            ? 'Sending reset link...'
            : cooldown > 0
              ? `Send reset link (${cooldown}s)`
              : 'Send reset link'}
        </Button>
      </form>
    </Card>
  );
}
