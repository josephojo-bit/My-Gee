import {useState} from 'react';
import {ChevronRight, Plus, UserPlus, Users} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {CreateCircleSheet} from '../components/CircleModals';
import {Button, EmptyState, ErrorState, LoadingState, StatusChip} from '../components/UiPrimitives';
import {getRememberedCircleTab} from '../lib/circleTabMemory';
import {CIRCLE_CYCLE_LABELS, CIRCLE_TYPE_LABELS} from '../lib/labels';
import type {MyCircle} from '../types/mygee';

export function CirclesScreen({
  circles,
  loading,
  error,
  onReload,
}: {
  circles: MyCircle[];
  loading: boolean;
  error: string | null;
  onReload: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Circles</h1>
          <p className="mt-0.5 text-sm text-[var(--text-2)]">
            Your groups for regular calls, chats, and catch-ups.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex">
          <Button variant="secondary" onClick={() => navigate('/join')}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Join a Circle
          </Button>
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create a Circle
          </Button>
        </div>
      </div>

      {loading ? <LoadingState message="Loading your circles..." /> : null}

      {!loading && error ? <ErrorState message={error} onRetry={onReload} /> : null}

      {!loading && !error && circles.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title="No Circles yet"
          description="Create a Circle for your close friends, family, or church group — or join one using an invite code."
          action={
            <>
              <Button onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create a Circle
              </Button>
              <Button variant="secondary" onClick={() => navigate('/join')}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                Join a Circle
              </Button>
            </>
          }
        />
      ) : null}

      {!loading && !error && circles.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {circles.map((circle) => (
            <button
              key={circle.circle_id}
              type="button"
              onClick={() =>
                navigate(
                  `/circles/${circle.circle_id}/${getRememberedCircleTab(
                    circle.circle_id,
                    circle.my_role === 'admin',
                  )}`,
                )
              }
              className="flex min-h-[84px] w-full items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 text-left transition-colors hover:border-[var(--link)] hover:bg-[var(--surface-elevated)] active:scale-[0.995]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="truncate text-base font-bold text-[var(--text)]">{circle.name}</h2>
                  <StatusChip tone={circle.my_role === 'admin' ? 'in_progress' : 'not_started'}>
                    {circle.my_role === 'admin' ? 'Admin' : 'Member'}
                  </StatusChip>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-2)]">
                  <span>{CIRCLE_TYPE_LABELS[circle.type]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{CIRCLE_CYCLE_LABELS[circle.cycle]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {circle.member_count} {circle.member_count === 1 ? 'member' : 'members'}
                  </span>
                  {circle.my_status === 'paused' ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--orange-text)]">Paused</span>
                    </>
                  ) : null}
                </div>
              </div>

              <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-2)]" aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : null}

      <CreateCircleSheet
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={async (id) => {
          await onReload();
          navigate(`/circles/${id}`);
        }}
      />
    </div>
  );
}
