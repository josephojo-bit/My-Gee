import {useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent} from 'react';
import {
  ArrowDown,
  Bell,
  Check,
  ChevronRight,
  HeartHandshake,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {useNavigate, useSearchParams} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {CreateCircleSheet} from '../components/CircleModals';
import {InstallBanner} from '../components/InstallPromptBanner';
import {useToast} from '../components/Toast';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusChip,
  StreakFlame,
} from '../components/UiPrimitives';
import {
  CIRCLE_CYCLE_LABELS,
  formatShortCycleEndDate,
  formatShortDayMonth,
  getFriendlyGeeStatus,
  getLagosGreeting,
  getRunningCycleDisplay,
  isCycleEndTodayOrLater,
} from '../lib/labels';
import {callRpc} from '../lib/rpc';
import {supabase} from '../lib/supabase';
import type {CircleDashboard, GeeAssignment, MyCircle, StartCycleResult} from '../types/mygee';

type HomeGeeTab = 'outgoing' | 'incoming';

let rememberedHomeTab: HomeGeeTab = 'outgoing';
let rememberedCircleId = '';

export function HomeScreen({
  circles,
  circlesLoading,
  circlesError,
  unreadCount,
  onReloadCircles,
  onRefreshUnread,
}: {
  circles: MyCircle[];
  circlesLoading: boolean;
  circlesError: string | null;
  unreadCount: number;
  onReloadCircles: () => Promise<void>;
  onRefreshUnread: () => Promise<void>;
}) {
  const {profile} = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {showError, showSuccess} = useToast();

  const requestedCircleId = searchParams.get('circle');
  const [selectedCircleId, setSelectedCircleId] = useState<string>(() => rememberedCircleId);
  const [activeTab, setActiveTab] = useState<HomeGeeTab>(() => rememberedHomeTab);
  const [geesLoading, setGeesLoading] = useState<boolean>(false);
  const [geesError, setGeesError] = useState<string | null>(null);
  const [gees, setGees] = useState<GeeAssignment[]>([]);
  const [streak, setStreak] = useState<number>(0);
  const [dashboard, setDashboard] = useState<CircleDashboard | null>(null);
  const [startingCycle, setStartingCycle] = useState<boolean>(false);
  const [startCycleNotice, setStartCycleNotice] = useState<{
    tone: 'info' | 'success';
    text: string;
  } | null>(null);
  const [showCreate, setShowCreate] = useState<boolean>(false);

  const outgoingTabRef = useRef<HTMLButtonElement | null>(null);
  const incomingTabRef = useRef<HTMLButtonElement | null>(null);

  // Pull-to-refresh state
  const touchStartY = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const selectTab = useCallback((nextTab: HomeGeeTab) => {
    rememberedHomeTab = nextTab;
    setActiveTab(nextTab);
  }, []);

  const handleSelectCircle = useCallback(
    (circleId: string) => {
      if (circleId !== selectedCircleId) {
        rememberedCircleId = circleId;
        setSelectedCircleId(circleId);
        rememberedHomeTab = 'outgoing';
        setActiveTab('outgoing');
        setStartCycleNotice(null);
      }
    },
    [selectedCircleId],
  );

  useEffect(() => {
    if (circles.length === 0) {
      rememberedCircleId = '';
      rememberedHomeTab = 'outgoing';
      setSelectedCircleId('');
      setActiveTab('outgoing');
      return;
    }

    if (requestedCircleId) {
      const exists = circles.some((c) => c.circle_id === requestedCircleId);
      if (exists) {
        if (rememberedCircleId && rememberedCircleId !== requestedCircleId) {
          rememberedHomeTab = 'outgoing';
          setActiveTab('outgoing');
        }
        rememberedCircleId = requestedCircleId;
        setSelectedCircleId(requestedCircleId);
      }
      if (exists || !circlesLoading) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('circle');
        setSearchParams(nextParams, {replace: true});
      }
      if (exists) {
        return;
      }
    }

    if (!selectedCircleId || !circles.some((c) => c.circle_id === selectedCircleId)) {
      const fallbackId = circles[0].circle_id;
      if (rememberedCircleId && rememberedCircleId !== fallbackId) {
        rememberedHomeTab = 'outgoing';
        setActiveTab('outgoing');
      }
      rememberedCircleId = fallbackId;
      setSelectedCircleId(fallbackId);
    }
  }, [circles, circlesLoading, requestedCircleId, searchParams, selectedCircleId, setSearchParams]);

  const activeCircle = useMemo(
    () => circles.find((c) => c.circle_id === selectedCircleId) ?? circles[0] ?? null,
    [circles, selectedCircleId],
  );

  const loadCircleGees = useCallback(async () => {
    if (!activeCircle) {
      setGees([]);
      setStreak(0);
      setDashboard(null);
      setGeesError(null);
      return;
    }

    setGeesLoading(true);
    setGeesError(null);

    const [geesRes, streakRes, dashRes] = await Promise.all([
      callRpc<GeeAssignment[]>('my_gees', {p_circle_id: activeCircle.circle_id}),
      callRpc<number>('my_streak', {p_circle_id: activeCircle.circle_id}),
      callRpc<CircleDashboard>('circle_dashboard', {p_circle_id: activeCircle.circle_id}),
    ]);

    setGeesLoading(false);

    if (geesRes.error) {
      setGeesError(geesRes.error);
      setGees([]);
      setDashboard(null);
      return;
    }

    setGees(Array.isArray(geesRes.data) ? geesRes.data : []);
    setStreak(typeof streakRes.data === 'number' ? streakRes.data : 0);
    setDashboard(dashRes.error ? null : (dashRes.data ?? null));
  }, [activeCircle]);

  useEffect(() => {
    if (!circlesLoading && !circlesError && activeCircle) {
      void loadCircleGees();
    }
  }, [activeCircle, circlesError, circlesLoading, loadCircleGees]);

  const triggerPullRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await Promise.all([onReloadCircles(), loadCircleGees(), onRefreshUnread()]);
    setRefreshing(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 0 && !refreshing) {
      touchStartY.current = e.touches[0]?.clientY ?? null;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current === null || refreshing) return;
    const currentY = e.touches[0]?.clientY ?? touchStartY.current;
    const delta = currentY - touchStartY.current;
    if (delta > 0 && window.scrollY <= 0) {
      setPullDistance(Math.min(84, delta * 0.5));
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 56 && !refreshing) {
      void triggerPullRefresh();
    }
    touchStartY.current = null;
    setPullDistance(0);
  };

  const currentOutgoing = useMemo(
    () => gees.filter((g) => g.direction === 'outgoing' && g.cycle_is_current),
    [gees],
  );

  const currentIncoming = useMemo(
    () => gees.filter((g) => g.direction === 'incoming' && g.cycle_is_current),
    [gees],
  );

  const earlierPendingIncoming = useMemo(
    () =>
      gees.filter(
        (g) =>
          g.direction === 'incoming' &&
          !g.cycle_is_current &&
          g.status === 'pending_confirmation',
      ),
    [gees],
  );

  const hasCurrentCycleRows = useMemo(
    () => gees.some((g) => g.cycle_is_current),
    [gees],
  );

  const displayOutgoing = useMemo(
    () =>
      hasCurrentCycleRows || earlierPendingIncoming.length > 0
        ? currentOutgoing
        : gees.filter((g) => g.direction === 'outgoing'),
    [currentOutgoing, earlierPendingIncoming.length, gees, hasCurrentCycleRows],
  );

  const displayIncoming = useMemo(
    () =>
      hasCurrentCycleRows || earlierPendingIncoming.length > 0
        ? [...currentIncoming, ...earlierPendingIncoming]
        : gees.filter((g) => g.direction === 'incoming'),
    [currentIncoming, earlierPendingIncoming, gees, hasCurrentCycleRows],
  );

  const confirmedOutgoingCount = displayOutgoing.filter((g) => g.status === 'confirmed').length;
  const totalOutgoingCount = displayOutgoing.length;
  const progressPercent =
    totalOutgoingCount > 0 ? Math.round((confirmedOutgoingCount / totalOutgoingCount) * 100) : 0;

  const incomingActionCount = useMemo(
    () =>
      displayIncoming.filter(
        (gee) =>
          gee.status === 'pending_confirmation' ||
          (gee.cycle_is_current &&
            activeCircle?.verification_method === 'code' &&
            (gee.status === 'assigned' || gee.status === 'in_progress')),
      ).length,
    [activeCircle?.verification_method, displayIncoming],
  );

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    let nextTab: HomeGeeTab | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      nextTab = activeTab === 'outgoing' ? 'incoming' : 'outgoing';
    } else if (e.key === 'Home') {
      nextTab = 'outgoing';
    } else if (e.key === 'End') {
      nextTab = 'incoming';
    }

    if (!nextTab) return;
    e.preventDefault();
    selectTab(nextTab);
    if (nextTab === 'outgoing') {
      outgoingTabRef.current?.focus();
    } else {
      incomingTabRef.current?.focus();
    }
  };

  const currentCycleRefGee = currentOutgoing[0] ?? currentIncoming[0] ?? null;
  const cycleStartIso =
    currentCycleRefGee?.cycle_start ?? (dashboard?.has_cycle ? dashboard.cycle_start : null);
  const cycleEndIso =
    currentCycleRefGee?.cycle_end ?? (dashboard?.has_cycle ? dashboard.cycle_end : null);
  const runningCycle = activeCircle
    ? getRunningCycleDisplay(cycleStartIso, cycleEndIso, activeCircle.cycle)
    : null;

  const firstName = profile?.name?.trim().split(/\s+/)[0] || 'friend';
  const greeting = getLagosGreeting(firstName);

  const cycleIsRunning = Boolean(
    dashboard?.has_cycle && isCycleEndTodayOrLater(dashboard.cycle_end),
  );
  const runningCycleUntilLabel =
    dashboard?.has_cycle ? formatShortCycleEndDate(dashboard.cycle_end) : '';

  const handleStartCycleNow = async () => {
    if (!activeCircle || startingCycle) return;
    setStartingCycle(true);
    setStartCycleNotice(null);
    try {
      const {data, error} = await supabase.rpc('start_cycle_now', {
        p_circle_id: activeCircle.circle_id,
      });

      if (error) {
        showError(error.message || 'Could not start a cycle right now.');
        return;
      }

      const result = data as StartCycleResult | null;
      if (result && result.ok === false) {
        const notice =
          result.message || result.error || 'A cycle is already running for this Circle.';
        setStartCycleNotice({tone: 'info', text: notice});
        return;
      }

      const successText = 'The new cycle has started.';
      setStartCycleNotice({tone: 'success', text: successText});
      showSuccess(successText);
      await loadCircleGees();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not start a cycle right now.';
      showError(message);
    } finally {
      setStartingCycle(false);
    }
  };

  if (circlesLoading && circles.length === 0) {
    return <LoadingState message="Loading your Circles..." />;
  }

  if (circlesError && circles.length === 0) {
    return <ErrorState message={circlesError} onRetry={onReloadCircles} />;
  }

  if (circles.length === 0) {
    return (
      <>
        <div className="space-y-5">
          <InstallBanner />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{greeting}</h1>
            <p className="mt-1 text-sm text-[var(--text-2)]">
              Create a Circle or join one to start connecting regularly.
            </p>
          </div>

          <EmptyState
            icon={<HeartHandshake className="h-6 w-6" aria-hidden="true" />}
            title="No Circles yet"
            description="Bring your close friends, family, or church group together. Each cycle, you'll be paired to check in."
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
        </div>

        <CreateCircleSheet
          open={showCreate}
          onClose={() => setShowCreate(false)}
          onCreated={async (id) => {
            await onReloadCircles();
            navigate(`/circles/${id}`);
          }}
        />
      </>
    );
  }

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="space-y-6"
    >
      {/* Pull-to-refresh indicator */}
      {pullDistance > 12 || refreshing ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] py-2 text-xs font-semibold text-[var(--link)]">
          {refreshing ? (
            <>
              <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Refreshing your Gees...
            </>
          ) : (
            <>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              {pullDistance >= 56 ? 'Release to refresh' : 'Pull down to refresh'}
            </>
          )}
        </div>
      ) : null}

      <InstallBanner />

      {/* Gentle Unread Reminders Banner */}
      {unreadCount > 0 ? (
        <button
          type="button"
          onClick={() => navigate('/reminders')}
          className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] px-4 py-3 text-left transition-colors hover:brightness-105"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Bell className="h-4 w-4 shrink-0 text-[var(--orange-text)]" aria-hidden="true" />
            <span className="truncate text-xs font-semibold text-[var(--text)]">
              You have {unreadCount} unread {unreadCount === 1 ? 'reminder' : 'reminders'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--link)] whitespace-nowrap shrink-0">
            View
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
      ) : null}

      {/* Circle Switcher Chips (shown when user belongs to multiple Circles) */}
      {circles.length > 1 ? (
        <div
          role="tablist"
          aria-label="Switch Circle"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {circles.map((circle) => {
            const active = circle.circle_id === activeCircle?.circle_id;
            return (
              <button
                key={circle.circle_id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectCircle(circle.circle_id)}
                className={`min-h-[44px] rounded-2xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--primary)] text-white'
                    : 'border border-[var(--border)] bg-[var(--card)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                }`}
              >
                {circle.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Greeting, Streak, and Cycle End Date */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text)]">{greeting}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-2)]">
            {activeCircle ? (
              <>
                <span className="font-semibold text-[var(--text)]">{activeCircle.name}</span>
                <span aria-hidden="true">·</span>
                {runningCycle ? (
                  <>
                    <span className="tabular-nums">
                      {runningCycle.lengthLabel} · {runningCycle.dateLabel}
                    </span>
                    {!runningCycle.matchesSetting ? (
                      <StatusChip tone="not_started">
                        Next cycles: {runningCycle.nextCycleLabel}
                      </StatusChip>
                    ) : null}
                  </>
                ) : (
                  <span>{CIRCLE_CYCLE_LABELS[activeCircle.cycle]}</span>
                )}
              </>
            ) : null}
          </div>
        </div>

        <StatusChip
          tone="orange"
          icon={<StreakFlame className="h-4 w-4" />}
          className="self-start px-3.5 py-2"
        >
          <span className="tabular-nums">{streak}-cycle Gee streak</span>
        </StatusChip>
      </section>

      {geesLoading ? <LoadingState message="Checking your Gees for this cycle..." /> : null}

      {!geesLoading && geesError ? (
        <ErrorState message={geesError} onRetry={loadCircleGees} />
      ) : null}

      {!geesLoading && !geesError && displayOutgoing.length === 0 && displayIncoming.length === 0 ? (
        <div className="space-y-3">
          <EmptyState
            icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
            title="Your first Gees arrive when the next cycle starts."
            description={
              cycleIsRunning
                ? `A cycle is running until ${runningCycleUntilLabel}. The next cycle starts the morning after it ends.`
                : activeCircle?.my_role === 'admin'
                  ? 'You can start the first cycle right now, or wait for the automatic morning start.'
                  : 'Once the next cycle begins, your assigned Gees will appear right here.'
            }
            action={
              activeCircle?.my_role === 'admin' && dashboard && !cycleIsRunning ? (
                <div className="flex flex-col items-center gap-2">
                  <Button
                    loading={startingCycle}
                    disabled={startingCycle}
                    onClick={handleStartCycleNow}
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    Start now
                  </Button>
                  {activeCircle.cycle === 'daily' ? (
                    <p className="text-xs text-[var(--text-2)]">
                      This cycle ends at midnight tonight.
                    </p>
                  ) : null}
                </div>
              ) : undefined
            }
          />
          {startCycleNotice ? (
            <p
              role="status"
              className={`rounded-2xl px-4 py-3 text-xs font-medium ${
                startCycleNotice.tone === 'success'
                  ? 'border border-[var(--green-tint-border)] bg-[var(--green-tint-bg)] text-[var(--green-text)]'
                  : 'border border-[var(--orange-tint-border)] bg-[var(--orange-tint-bg)] text-[var(--text)]'
              }`}
            >
              {startCycleNotice.text}
            </p>
          ) : null}
        </div>
      ) : null}

      {!geesLoading &&
      !geesError &&
      (displayOutgoing.length > 0 || displayIncoming.length > 0) &&
      activeCircle ? (
        <div className="space-y-4">
          {/* Overall Progress Bar (always visible above the tabs) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-[var(--text)]">Your Gees this cycle</h2>
              <span
                className={`text-xs font-semibold tabular-nums ${
                  progressPercent === 100 ? 'text-[var(--green-text)]' : 'text-[var(--link)]'
                }`}
              >
                {confirmedOutgoingCount} of {totalOutgoingCount}{' '}
                {totalOutgoingCount === 1 ? 'Gee' : 'Gees'} connected
              </span>
            </div>

            {totalOutgoingCount > 0 ? (
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--track)]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    progressPercent === 100 ? 'bg-[var(--green)]' : 'bg-[var(--blue-fill)]'
                  }`}
                  style={{width: `${progressPercent}%`}}
                />
              </div>
            ) : null}
          </div>

          {/* Sticky Two-Tab Switcher */}
          <div className="sticky top-14 z-20 -mx-4 bg-[var(--header-bg)] px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 md:top-16">
            <div
              role="tablist"
              aria-label="Gee lists"
              className="grid w-full grid-cols-2 gap-1 rounded-2xl bg-[var(--track)] p-1"
            >
              <button
                ref={outgoingTabRef}
                id="home-tab-outgoing"
                type="button"
                role="tab"
                aria-selected={activeTab === 'outgoing'}
                aria-controls="home-panel-outgoing"
                tabIndex={activeTab === 'outgoing' ? 0 : -1}
                onClick={() => selectTab('outgoing')}
                onKeyDown={handleTabKeyDown}
                className={`flex min-h-[48px] items-center justify-center rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                  activeTab === 'outgoing'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-2)] hover:text-[var(--text)]'
                }`}
              >
                <span className="tabular-nums">
                  Your Gees ({confirmedOutgoingCount}/{totalOutgoingCount})
                </span>
              </button>

              <button
                ref={incomingTabRef}
                id="home-tab-incoming"
                type="button"
                role="tab"
                aria-selected={activeTab === 'incoming'}
                aria-controls="home-panel-incoming"
                tabIndex={activeTab === 'incoming' ? 0 : -1}
                onClick={() => selectTab('incoming')}
                onKeyDown={handleTabKeyDown}
                className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                  activeTab === 'incoming'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-2)] hover:text-[var(--text)]'
                }`}
              >
                <span>Reaching out to you</span>
                {incomingActionCount > 0 ? (
                  <span
                    aria-label={`${incomingActionCount} needing action`}
                    className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--orange)] px-1.5 text-[11px] font-bold text-[var(--on-orange)] tabular-nums"
                  >
                    {incomingActionCount}
                  </span>
                ) : null}
              </button>
            </div>
          </div>

          {/* Tab 1 Panel: Your Gees */}
          {activeTab === 'outgoing' ? (
            <div
              id="home-panel-outgoing"
              role="tabpanel"
              aria-labelledby="home-tab-outgoing"
              tabIndex={0}
              className="rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
            >
              {displayOutgoing.length === 0 ? (
                <Card>
                  <p className="text-sm text-[var(--text-2)]">
                    No outgoing Gees assigned in this cycle right now.
                  </p>
                </Card>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {displayOutgoing.map((gee) => {
                    const statusMeta = getFriendlyGeeStatus(gee.status);
                    const name = gee.other_name?.trim() || 'Circle member';
                    const canConnect = gee.status === 'assigned' || gee.status === 'in_progress';

                    return (
                      <Card key={gee.assignment_id} className="flex flex-col justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <Avatar name={name} avatarUrl={gee.other_avatar_url} size="md" />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-base font-bold text-[var(--text)]">{name}</h3>
                            <div className="mt-1.5">
                              <StatusChip tone={statusMeta.tone}>{statusMeta.label}</StatusChip>
                            </div>
                          </div>
                        </div>

                        {canConnect ? (
                          <Button
                            fullWidth
                            onClick={() =>
                              navigate(`/gee/${gee.assignment_id}`, {
                                state: {gee, circle: activeCircle},
                              })
                            }
                          >
                            Connect
                          </Button>
                        ) : null}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Tab 2 Panel: Reaching out to you */
            <div
              id="home-panel-incoming"
              role="tabpanel"
              aria-labelledby="home-tab-incoming"
              tabIndex={0}
              className="rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
            >
              {displayIncoming.length === 0 ? (
                <Card>
                  <p className="text-sm text-[var(--text-2)]">
                    No one is assigned to reach out to you this cycle.
                  </p>
                </Card>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {displayIncoming.map((gee) => {
                    const statusMeta = getFriendlyGeeStatus(gee.status);
                    const name = gee.other_name?.trim() || 'Circle member';
                    const showConfirmBtn =
                      gee.status === 'pending_confirmation' &&
                      (gee.verification_method === 'recipient' || !gee.verification_method);
                    const showCodeBtn =
                      gee.cycle_is_current &&
                      activeCircle.verification_method === 'code' &&
                      (gee.status === 'assigned' || gee.status === 'in_progress');
                    const isEarlierPending =
                      !gee.cycle_is_current && gee.status === 'pending_confirmation';

                    return (
                      <Card key={gee.assignment_id} className="flex flex-col justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <Avatar name={name} avatarUrl={gee.other_avatar_url} size="md" />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-base font-bold text-[var(--text)]">{name}</h3>
                            <div className="mt-1.5">
                              <StatusChip tone={statusMeta.tone}>{statusMeta.label}</StatusChip>
                            </div>
                            {isEarlierPending && gee.cycle_end ? (
                              <p className="mt-1.5 text-xs text-[var(--text-2)] tabular-nums">
                                From {formatShortDayMonth(gee.cycle_end)}
                              </p>
                            ) : null}
                          </div>
                        </div>

                        {showConfirmBtn ? (
                          <Button
                            fullWidth
                            onClick={() =>
                              navigate(`/gee/${gee.assignment_id}/confirm`, {
                                state: {gee, circle: activeCircle},
                              })
                            }
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Confirm
                          </Button>
                        ) : null}

                        {showCodeBtn ? (
                          <Button
                            variant="soft"
                            fullWidth
                            onClick={() =>
                              navigate(`/gee/${gee.assignment_id}/code`, {
                                state: {gee, circle: activeCircle},
                              })
                            }
                          >
                            <KeyRound className="h-4 w-4" aria-hidden="true" />
                            Show my Gee Code
                          </Button>
                        ) : null}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
