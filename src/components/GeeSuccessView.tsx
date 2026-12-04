import {useEffect, useState} from 'react';
import {BellRing, CheckCircle2} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {usePushNotifications} from '../hooks/usePushNotifications';
import {callRpc} from '../lib/rpc';
import type {GeeAssignment} from '../types/mygee';
import {useAuth} from './AuthContext';
import {useToast} from './Toast';
import {Button, Card, StatusChip, StreakFlame} from './UiPrimitives';

const PUSH_PROMPTED_KEY = 'mygee-push-prompted';

function hasPromptedPush(): boolean {
  try {
    return localStorage.getItem(PUSH_PROMPTED_KEY) === '1';
  } catch {
    return false;
  }
}

function markPromptedPush(): void {
  try {
    localStorage.setItem(PUSH_PROMPTED_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function GeeSuccessView({
  circleId,
  otherName,
  direction = 'outgoing',
}: {
  circleId: string;
  otherName?: string;
  direction?: 'outgoing' | 'incoming';
}) {
  const navigate = useNavigate();
  const {user} = useAuth();
  const {showError, showSuccess} = useToast();
  const {
    status: pushStatus,
    requesting: requestingPush,
    isIOS,
    isInstalled,
    turnOnNotifications,
  } = usePushNotifications(user?.id);

  const [progressText, setProgressText] = useState<string | null>(null);
  const [streak, setStreak] = useState<number | null>(null);
  const [promptDismissed, setPromptDismissed] = useState<boolean>(hasPromptedPush);

  useEffect(() => {
    let active = true;

    Promise.all([
      callRpc<GeeAssignment[]>('my_gees', {p_circle_id: circleId}),
      callRpc<number>('my_streak', {p_circle_id: circleId}),
    ]).then(([geesRes, streakRes]) => {
      if (!active) return;

      if (Array.isArray(geesRes.data)) {
        const currentOutgoing = geesRes.data.filter(
          (g) => g.direction === 'outgoing' && g.cycle_is_current,
        );
        const list =
          currentOutgoing.length > 0
            ? currentOutgoing
            : geesRes.data.filter((g) => g.direction === 'outgoing');
        if (list.length > 0) {
          const done = list.filter((g) => g.status === 'confirmed').length;
          setProgressText(`${done} / ${list.length}`);
        }
      }

      if (typeof streakRes.data === 'number') {
        setStreak(streakRes.data);
      }
    });

    return () => {
      active = false;
    };
  }, [circleId]);

  const showOneTimePushPrompt =
    !promptDismissed && pushStatus === 'off' && !(isIOS && !isInstalled);

  return (
    <div className="mx-auto max-w-md space-y-4 py-4">
      <Card className="p-6 text-center">
        {/* Celebration Emblem */}
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
          <svg viewBox="0 0 88 88" className="h-20 w-20" fill="none" aria-hidden="true">
            <circle cx="44" cy="44" r="38" fill="var(--green-tint-bg)" />
            <circle cx="72" cy="18" r="6" fill="var(--yellow)" />
            <circle cx="16" cy="24" r="4" fill="var(--green)" fillOpacity="0.45" />
            <circle cx="72" cy="68" r="4.5" fill="var(--yellow)" fillOpacity="0.85" />
          </svg>
          <CheckCircle2
            className="absolute h-10 w-10 text-[var(--green)]"
            strokeWidth={2.4}
            aria-hidden="true"
          />
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--text)]">Gee completed</h1>
        <p className="mt-1.5 text-sm text-[var(--text-2)]">
          {otherName
            ? direction === 'incoming'
              ? `You confirmed your connection with ${otherName}.`
              : `You connected with ${otherName}. Keep the warmth going.`
            : 'Nice one — every check-in keeps your circle close.'}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-3.5">
            <p className="text-xs font-medium text-[var(--text-2)]">Cycle progress</p>
            <p className="mt-1 text-lg font-bold text-[var(--green-text)] tabular-nums">
              {progressText ?? '—'}
            </p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] px-3 py-3.5">
            <p className="text-xs font-medium text-[var(--orange-text)]">Current streak</p>
            <div className="mt-1">
              <StatusChip tone="orange" icon={<StreakFlame className="h-4 w-4" />}>
                <span className="tabular-nums">{streak !== null ? `${streak}-cycle` : '—'}</span>
              </StatusChip>
            </div>
          </div>
        </div>

        <Button
          fullWidth
          className="mt-6 min-h-[50px]"
          onClick={() => navigate('/', {replace: true})}
        >
          Back to My Gees
        </Button>
      </Card>

      {showOneTimePushPrompt ? (
        <Card className="space-y-3 border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary)] text-white">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-[var(--text)]">
                Want a gentle nudge before a cycle ends?
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-2)]">
                Get a gentle nudge on your phone before a cycle ends
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              disabled={requestingPush}
              onClick={() => {
                markPromptedPush();
                setPromptDismissed(true);
              }}
            >
              Not now
            </Button>
            <Button
              loading={requestingPush}
              disabled={requestingPush}
              onClick={async () => {
                markPromptedPush();
                const outcome = await turnOnNotifications();
                setPromptDismissed(true);
                if (outcome.error) {
                  showError(outcome.error);
                } else if (outcome.status === 'on') {
                  showSuccess('Phone notifications turned on.');
                }
              }}
            >
              Turn on notifications
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
