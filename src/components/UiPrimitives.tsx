import {
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import {AlertCircle, Loader2, RefreshCw, X} from 'lucide-react';

export function BrandMark({className = 'h-8 w-8'}: {className?: string}) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="#0F766E" />
      <circle cx="15" cy="20" r="6.5" stroke="#FAF8F5" strokeWidth="2.6" />
      <circle cx="25" cy="20" r="6.5" stroke="#F59E0B" strokeWidth="2.6" />
    </svg>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary: 'bg-teal-700 text-white hover:bg-teal-800',
    secondary: 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-50',
    soft: 'border border-teal-200 bg-teal-50/70 text-teal-900 hover:bg-teal-100/80',
    ghost: 'text-stone-600 hover:bg-stone-100 hover:text-stone-900',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition-colors active:scale-[0.99] disabled:opacity-60 whitespace-nowrap ${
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
      className={`rounded-3xl border border-stone-200/80 bg-white p-5 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export type StatusTone = 'teal' | 'amber' | 'neutral';

export function StatusChip({
  tone = 'neutral',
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
    teal: 'bg-teal-50 text-teal-900 border border-teal-200/80',
    amber: 'bg-amber-50 text-amber-900 border border-amber-200/90',
    neutral: 'bg-stone-100 text-stone-700 border border-stone-200/80',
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

const AVATAR_TONES = [
  'bg-teal-100 text-teal-900',
  'bg-amber-100 text-amber-900',
  'bg-stone-200 text-stone-800',
  'bg-emerald-100 text-emerald-900',
];

function getInitial(name: string | null | undefined): string {
  if (!name) return 'G';
  const trimmed = name.trim();
  return trimmed ? trimmed[0].toUpperCase() : 'G';
}

function getToneIndex(seed: string): number {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) {
    sum += seed.charCodeAt(i);
  }
  return sum % AVATAR_TONES.length;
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

  const tone = AVATAR_TONES[getToneIndex(name || 'My Gee')];

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name ? `${name}'s avatar` : 'Member avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} shrink-0 rounded-full border border-stone-200 object-cover`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dims} ${tone} flex shrink-0 items-center justify-center rounded-full font-bold`}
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
          className="animate-pulse rounded-3xl border border-stone-200/80 bg-white p-5"
        >
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 shrink-0 rounded-full bg-stone-200" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/5 rounded-lg bg-stone-200" />
              <div className="h-3 w-1/3 rounded-lg bg-stone-100" />
            </div>
          </div>
          <div className="mt-4 h-11 w-full rounded-2xl bg-stone-100" />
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
    <div className="flex flex-col items-center justify-center rounded-3xl border border-stone-200/80 bg-white px-6 py-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-stone-900">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-stone-600">{description}</p>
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
    <div className="flex flex-col items-center justify-center rounded-3xl border border-amber-200 bg-amber-50/70 px-6 py-9 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-stone-900">{title}</h3>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-stone-700">{message}</p>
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" />
        <div className="flex items-start justify-between gap-4 border-b border-stone-100 px-5 pb-4 pt-4">
          <div className="min-w-0">
            <h2 id="sheet-title" className="text-lg font-bold text-stone-900">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-sm text-stone-600">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-2xl text-stone-500 hover:bg-stone-100 hover:text-stone-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="max-h-[calc(90vh-88px)] overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}
