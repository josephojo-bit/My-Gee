import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {AlertCircle, CheckCircle2, Info, X} from 'lucide-react';

type ToastKind = 'success' | 'info' | 'error';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({children}: {children: ReactNode}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-2), {id, kind, message}]);
      window.setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss],
  );

  const showError = useCallback(
    (message: string) => {
      showToast(message || 'Something went wrong. Please try again.', 'error');
    },
    [showToast],
  );

  const showSuccess = useCallback(
    (message: string) => {
      showToast(message, 'success');
    },
    [showToast],
  );

  return (
    <ToastContext.Provider value={{showToast, showError, showSuccess}}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => {
          const isSuccess = toast.kind === 'success';
          const isError = toast.kind === 'error';

          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border px-4 py-3 shadow-lg transition-all duration-200 ${
                isSuccess
                  ? 'border-[var(--mg-border-teal)] bg-[#ECFDF5] text-teal-950 dark:bg-[#122D2A] dark:text-[#E8F1F0]'
                  : isError
                    ? 'border-[var(--mg-border-amber)] bg-[#FFFBEB] text-stone-900 dark:bg-[#2F230D] dark:text-[#E8F1F0]'
                    : 'border-[var(--mg-border)] bg-[var(--mg-surface)] text-[var(--mg-ink)]'
              }`}
            >
              <span className="shrink-0">
                {isSuccess ? (
                  <CheckCircle2
                    className="h-5 w-5 text-teal-700 dark:text-[#5EEAD4]"
                    aria-hidden="true"
                  />
                ) : isError ? (
                  <AlertCircle
                    className="h-5 w-5 text-amber-700 dark:text-[#FBBF24]"
                    aria-hidden="true"
                  />
                ) : (
                  <Info
                    className="h-5 w-5 text-teal-700 dark:text-[#5EEAD4]"
                    aria-hidden="true"
                  />
                )}
              </span>
              <p className="min-w-0 flex-1 text-sm font-medium leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[var(--mg-muted)] hover:bg-black/5 hover:text-[var(--mg-ink)] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
