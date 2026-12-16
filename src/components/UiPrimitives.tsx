import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from 'react';
import {AlertCircle, Loader2, RefreshCw, X} from 'lucide-react';

export function BrandMark({className = 'h-8 w-auto'}: {className?: string}) {
  return (
    <img
      src="/my-gee-logo.png"
      alt="My Gee"
      className={`block shrink-0 select-none ${className}`}
    />
  );
}

export function StreakFlame({className = 'h-4 w-4'}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12.3 2.2c.3 2.5-1.1 4.4-2.5 5.9C8.2 9.8 7 11.4 7 14a5 5 0 0 0 10 0c0-3.2-2-5.4-3.3-7-.5-.6-.9-1.2-1.1-1.9-.1-.9-.1-1.9-.3-2.9Z"
        fill="var(--orange)"
      />
      <path
        d="M12.2 10.6c-.9 1-1.7 2-1.7 3.5a2.3 2.3 0 0 0 4.6 0c0-1.4-.9-2.5-1.7-3.4-.3-.3-.6-.6-.7-1-.1.3-.3.6-.5.9Z"
        fill="var(--yellow)"
      />
    </svg>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ref,
  ...rest
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary: 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]',
    secondary:
      'border border-[var(--border-strong)] bg-[var(--card)] text-[var(--text)] hover:bg-[var(--surface-elevated)]',
    soft: 'border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] text-[var(--link)] hover:opacity-90',
    ghost:
      'text-[var(--text-2)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]',
  };

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-colors active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap ${
        fullWidth ? 'w-full' : ''
      } ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({className = '', children, ...rest}: CardProps) {
  return (
    <div
      className={`rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export type StatusTone =
  | 'not_started'
  | 'in_progress'
  | 'waiting'
  | 'connected'
  | 'missed'
  | 'orange';

export function StatusChip({
  tone = 'not_started',
  icon,
  children,
  className = '',
}: {
  tone?: StatusTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const toneClasses: Record<StatusTone, string> = {
    not_started: 'bg-[var(--chip-not-started-bg)] text-[var(--chip-not-started-text)]',
    in_progress: 'bg-[var(--chip-in-progress-bg)] text-[var(--chip-in-progress-text)]',
    waiting: 'bg-[var(--chip-waiting-bg)] text-[var(--chip-waiting-text)]',
    connected: 'bg-[var(--chip-connected-bg)] text-[var(--chip-connected-text)]',
    missed: 'bg-[var(--chip-missed-bg)] text-[var(--chip-missed-text)]',
    orange:
      'border border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] text-[var(--orange-text)]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${toneClasses[tone]} ${className}`}
    >
      {icon}
      {children}
    </span>
  );
}

function getInitial(name: string | null | undefined): string {
  if (!name) return 'G';
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : 'G';
}

export function Avatar({
  name,
  avatarUrl,
  size = 'md',
}: {
  name: string | null | undefined;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-9 w-9 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-lg'
        : 'h-11 w-11 text-sm';

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name ? `${name}'s avatar` : 'Member avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} shrink-0 rounded-full border border-[var(--border)] object-cover`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dims} flex shrink-0 items-center justify-center rounded-full bg-[var(--blue-fill)] font-bold text-white`}
    >
      {getInitial(name)}
    </div>
  );
}

export function LoadingState({message = 'Getting things ready...'}: {message?: string}) {
  return (
    <div aria-busy="true" aria-label={message} className="space-y-3">
      {[0, 1].map((idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5"
        >
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 shrink-0 rounded-full bg-[var(--skeleton)]" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/5 rounded-lg bg-[var(--skeleton)]" />
              <div className="h-3 w-1/3 rounded-lg bg-[var(--skeleton-soft)]" />
            </div>
          </div>
          <div className="mt-4 h-11 w-full rounded-2xl bg-[var(--skeleton-soft)]" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-[var(--border)] bg-[var(--card)] px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--blue-tint-bg)] text-[var(--link)]">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--text-2)]">
        {description}
      </p>
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load this right now",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-[var(--error-border)] bg-[var(--error-bg)] px-6 py-9 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--error-icon-bg)] text-[var(--error-text)]">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-[var(--text-2)]">{message}</p>
      {onRetry ? (
        <Button onClick={onRetry} className="mt-5">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--scrim)] backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      aria-describedby={subtitle ? 'sheet-subtitle' : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-t-3xl border border-[var(--border)] bg-[var(--card)] sm:rounded-3xl">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-5 pb-4 pt-4">
          <div className="min-w-0">
            <h2 id="sheet-title" className="text-lg font-bold text-[var(--text)]">
              {title}
            </h2>
            {subtitle ? (
              <p id="sheet-subtitle" className="mt-1 text-sm leading-relaxed text-[var(--text-2)]">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl text-[var(--text-2)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[calc(90vh-88px)] overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  loading = false,
  disabled = false,
  danger = false,
  error = null,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  loading?: boolean;
  disabled?: boolean;
  danger?: boolean;
  error?: string | null;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const rafId = window.requestAnimationFrame(() => {
      cancelRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      if (prevFocus && prevFocus.isConnected) {
        prevFocus.focus();
      }
    };
  }, [open]);

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        if (loading) return;
        onClose();
      }}
      title={title}
      subtitle={description}
    >
      <div className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-[var(--error-border)] bg-[var(--error-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--text)]"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--error-text)]"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <Button
            ref={cancelRef}
            variant="secondary"
            disabled={disabled || loading}
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          {danger ? (
            <button
              type="button"
              disabled={disabled || loading}
              onClick={onConfirm}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#C82828] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#AE1F1F] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap dark:bg-[#DC3545] dark:hover:bg-[#BB2D3B]"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {confirmLabel}
            </button>
          ) : (
            <Button loading={loading} disabled={disabled} onClick={onConfirm}>
              {confirmLabel}
            </Button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
