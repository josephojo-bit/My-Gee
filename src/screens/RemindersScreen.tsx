import {useCallback, useEffect, useState} from 'react';
import {Bell, CheckCheck} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {useToast} from '../components/Toast';
import {Button, EmptyState, ErrorState, LoadingState} from '../components/UiPrimitives';
import {formatRelativeTime} from '../lib/labels';
import {callRpc} from '../lib/rpc';
import type {ReminderItem} from '../types/mygee';

export function RemindersScreen({
  onUnreadChanged,
}: {
  onUnreadChanged: () => Promise<void>;
}) {
  const navigate = useNavigate();
  const {showError, showSuccess} = useToast();
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadReminders = useCallback(async () => {
    setLoading(true);
    setError(null);
    const {data, error: rpcErr} = await callRpc<ReminderItem[]>('my_reminders', {p_limit: 50});
    setLoading(false);

    if (rpcErr) {
      setError(rpcErr);
      return;
    }

    const sorted = (Array.isArray(data) ? data : [])
      .slice()
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
    setReminders(sorted);
  }, []);

  useEffect(() => {
    void loadReminders();
  }, [loadReminders]);

  const unreadCount = reminders.filter((r) => !r.read_at).length;

  const handleMarkAllRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    const {error: rpcErr} = await callRpc('mark_reminders_read');
    setMarkingAll(false);

    if (rpcErr) {
      showError(rpcErr);
      return;
    }

    const nowIso = new Date().toISOString();
    setReminders((prev) => prev.map((r) => (r.read_at ? r : {...r, read_at: nowIso})));
    await onUnreadChanged();
    showSuccess('All reminders marked as read.');
  };

  const handleOpenReminder = async (item: ReminderItem) => {
    if (!item.read_at) {
      const {error: rpcErr} = await callRpc('mark_reminders_read', {p_ids: [item.id]});
      if (!rpcErr) {
        setReminders((prev) =>
          prev.map((r) => (r.id === item.id ? {...r, read_at: new Date().toISOString()} : r)),
        );
        void onUnreadChanged();
      }
    }

    if (item.kind === 'confirm_waiting' && item.assignment_id) {
      navigate(`/gee/${item.assignment_id}/confirm`);
      return;
    }

    if (item.circle_id) {
      navigate(`/?circle=${encodeURIComponent(item.circle_id)}`);
      return;
    }

    navigate('/');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">Reminders</h1>
          <p className="mt-0.5 text-sm text-[var(--text-2)]">
            Gentle nudges for check-ins and confirmations.
          </p>
        </div>

        {unreadCount > 0 ? (
          <Button
            variant="secondary"
            loading={markingAll}
            disabled={markingAll}
            onClick={handleMarkAllRead}
            className="min-h-[44px] px-4 text-xs"
          >
            <CheckCheck className="h-4 w-4 text-[var(--link)]" aria-hidden="true" />
            {markingAll ? 'Updating...' : 'Mark all as read'}
          </Button>
        ) : null}
      </div>

      {loading ? <LoadingState message="Loading your reminders..." /> : null}

      {!loading && error ? <ErrorState message={error} onRetry={loadReminders} /> : null}

      {!loading && !error && reminders.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" aria-hidden="true" />}
          title="All caught up"
          description="You don't have any reminders yet. When new cycles or confirmations arrive, they'll show up here."
        />
      ) : null}

      {!loading && !error && reminders.length > 0 ? (
        <div className="space-y-2.5">
          {reminders.map((item) => {
            const isUnread = !item.read_at;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleOpenReminder(item)}
                className={`flex min-h-[76px] w-full flex-col gap-1.5 rounded-3xl border p-4 text-left transition-colors ${
                  isUnread
                    ? 'border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] hover:brightness-105'
                    : 'border-[var(--border)] bg-[var(--card)] hover:bg-[var(--surface-elevated)]'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-3">
                  <p className="text-sm font-bold text-[var(--text)]">{item.title}</p>
                  <span
                    className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                      isUnread ? 'text-[var(--orange-text)]' : 'text-[var(--text-2)]'
                    }`}
                  >
                    {isUnread ? 'New · ' : ''}
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-[var(--text-2)]">{item.body}</p>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
