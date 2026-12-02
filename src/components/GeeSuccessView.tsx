import {useEffect, useState} from 'react';
import {CheckCircle2, Flame} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {callRpc} from '../lib/rpc';
import type {GeeAssignment} from '../types/mygee';
import {Button, Card, StatusChip} from './UiPrimitives';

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
  const [progressText, setProgressText] = useState<string | null>(null);
  const [streak, setStreak] = useState<number | null>(null);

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

  return (
    <div className="mx-auto max-w-md py-4">
      <Card className="p-6 text-center">
        {/* Warm Celebration Emblem */}
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
          <svg viewBox="0 0 88 88" className="h-20 w-20" fill="none" aria-hidden="true">
            <circle cx="44" cy="44" r="38" fill="var(--mg-illus-teal-bg)" />
            <circle cx="72" cy="18" r="6" fill="var(--mg-amber)" />
            <circle cx="16" cy="24" r="4" fill="var(--mg-accent)" fillOpacity="0.4" />
            <circle cx="72" cy="68" r="4.5" fill="var(--mg-accent)" fillOpacity="0.4" />
          </svg>
          <CheckCircle2
            className="absolute h-10 w-10 text-[var(--mg-accent)]"
            strokeWidth={2.4}
            aria-hidden="true"
          />
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-[var(--mg-ink)]">Gee completed</h1>
        <p className="mt-1.5 text-sm text-[var(--mg-muted)]">
          {otherName
            ? direction === 'incoming'
              ? `You confirmed your connection with ${otherName}.`
              : `You connected with ${otherName}. Keep the warmth going.`
            : 'Nice one — every check-in keeps your circle close.'}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] px-3 py-3.5">
            <p className="text-xs font-medium text-[var(--mg-muted)]">Cycle progress</p>
            <p className="mt-1 text-lg font-bold text-[var(--mg-accent)] tabular-nums">
              {progressText ?? '—'}
            </p>
          </div>
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] px-3 py-3.5">
            <p className="text-xs font-medium text-[var(--mg-amber-text)]">Current streak</p>
            <div className="mt-1">
              <StatusChip
                tone="amber"
                icon={<Flame className="h-4 w-4 text-[var(--mg-amber)]" aria-hidden="true" />}
              >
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
    </div>
  );
}
