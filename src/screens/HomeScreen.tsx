import {useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent} from 'react';
import {
  ArrowDown,
  Bell,
  Check,
  ChevronRight,
  Flame,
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
} from '../components/UiPrimitives';
import {
  formatCycleEndsLabel,
  getFriendlyGeeStatus,
  getLagosGreeting,
} from '../lib/labels';
import {callRpc} from '../lib/rpc';
import type {GeeAssignment, MyCircle, StartCycleResult} from '../types/mygee';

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
  const [startingCycle, setStartingCycle] = useState<boolean>(false);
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

    if (requestedCircleId && circles.some((c) => c.circle_id === requestedCircleId)) {
      if (rememberedCircleId && rememberedCircleId !== requestedCircleId) {
        rememberedHomeTab = 'outgoing';
        setActiveTab('outgoing');
      }
      rememberedCircleId = requestedCircleId;
      setSelectedCircleId(requestedCircleId);
      setSearchParams({}, {replace: true});
      return;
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
  }, [circles, requestedCircleId, selectedCircleId, setSearchParams]);

  const activeCircle = useMemo(
    () => circles.find((c) => c.circle_id === selectedCircleId) ?? circles[0] ?? null,
    [circles, selectedCircleId],
  );

  const loadCircleGees = useCallback(async () => {
    if (!activeCircle) {
      setGees([]);
      setStreak(0);
      setGeesError(null);
      return;
    }

    setGeesLoading(true);
    setGeesError(null);

    const [geesRes, streakRes] = await Promise.all([
      callRpc<GeeAssignment[]>('my_gees', {p_circle_id: activeCircle.circle_id}),
      callRpc<number>('my_streak', {p_circle_id: activeCircle.circle_id}),
    ]);

    setGeesLoading(false);

    if (geesRes.error) {
      setGeesError(geesRes.error);
      setGees([]);
      return;
    }

    setGees(Array.isArray(geesRes.data) ? geesRes.data : []);
    setStreak(typeof streakRes.data === 'number' ? streakRes.data : 0);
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

  const displayOutgoing =
    currentOutgoing.length > 0
      ? currentOutgoing
      : gees.filter((g) => g.direction === 'outgoing');
  const displayIncoming =
    currentIncoming.length > 0
      ? currentIncoming
      : gees.filter((g) => g.direction === 'incoming');

  const confirmedOutgoingCount = displayOutgoing.filter((g) => g.status === 'confirmed').length;
  const totalOutgoingCount = displayOutgoing.length;
  const progressPercent =
    totalOutgoingCount > 0 ? Math.round((confirmedOutgoingCount / totalOutgoingCount) * 100) : 0;

  const incomingActionCount = useMemo(
    () =>
      displayIncoming.filter(
        (gee) =>
          gee.status === 'pending_confirmation' ||
          (activeCircle?.verification_method === 'code' &&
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

  const cycleEndIso =
    currentOutgoing[0]?.cycle_end ||
    currentIncoming[0]?.cycle_end ||
    gees[0]?.cycle_end ||
    null;

  const firstName = profile?.name?.trim().split(/\s+/)[0] || 'friend';
  const greeting = getLagosGreeting(firstName);

  const handleStartCycleNow = async () => {
    if (!activeCircle || startingCycle) return;
    setStartingCycle(true);
    const {data, error} = await callRpc<StartCycleResult>('start_cycle_now', {
      p_circle_id: activeCircle.circle_id,
    });
    setStartingCycle(false);

    if (error) {
      showError(error);
      return;
    }

    showSuccess(data?.message || 'First cycle started!');
    await loadCircleGees();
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
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">{greeting}</h1>
            <p className="mt-1 text-sm text-stone-600">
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
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-teal-50/70 py-2 text-xs font-semibold text-teal-900">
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
          className="flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/75 px-4 py-3 text-left transition-colors hover:bg-amber-50"
        >
          <div className="flex min-w-0 items-center gap-3">
            <Bell className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span className="truncate text-xs font-semibold text-stone-900">
              You have {unreadCount} unread {unreadCount === 1 ? 'reminder' : 'reminders'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 whitespace-nowrap shrink-0">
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
                    ? 'bg-teal-700 text-white'
                    : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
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
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">{greeting}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-stone-600">
            {activeCircle ? (
              <span className="font-semibold text-stone-800">{activeCircle.name}</span>
            ) : null}
            {cycleEndIso ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatCycleEndsLabel(cycleEndIso)}</span>
              </>
            ) : null}
          </div>
        </div>

        <StatusChip
          tone="amber"
          icon={<Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />}
          className="self-start px-3.5 py-2"
        >
          <span className="tabular-nums">{streak}-cycle Gee streak</span>
        </StatusChip>
      </section>

      {geesLoading ? <LoadingState message="Checking your Gees for this cycle..." /> : null}

      {!geesLoading && geesError ? (
        <ErrorState message={geesError} onRetry={loadCircleGees} />
      ) : null}

      {!geesLoading && !geesError && gees.length === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
          title="Your first Gees arrive when the next cycle starts."
          description={
            activeCircle?.my_role === 'admin'
              ? 'You can start the first cycle right now, or wait for the automatic morning start.'
              : 'Once the next cycle begins, your assigned Gees will appear right here.'
          }
          action={
            activeCircle?.my_role === 'admin' ? (
              <Button loading={startingCycle} disabled={startingCycle} onClick={handleStartCycleNow}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Start now
              </Button>
            ) : undefined
          }
        />
      ) : null}

      {!geesLoading && !geesError && gees.length > 0 && activeCircle ? (
        <div className="space-y-4">
          {/* Overall Progress Bar (always visible above the tabs) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-stone-900">Your Gees this cycle</h2>
              <span className="text-xs font-semibold text-teal-800 tabular-nums">
                {confirmedOutgoingCount} of {totalOutgoingCount} of your Gees connected
              </span>
            </div>

            {totalOutgoingCount > 0 ? (
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200/80">
                <div
                  className="h-full rounded-full bg-teal-700 transition-all duration-300"
                  style={{width: `${progressPercent}%`}}
                />
              </div>
            ) : null}
          </div>

          {/* Sticky Two-Tab Switcher */}
          <div className="sticky top-14 z-20 -mx-4 bg-[#F8F7F4]/95 px-4 py-2 backdrop-blur-md sm:-mx-6 sm:px-6 md:top-16">
            <div
              role="tablist"
              aria-label="Gee lists"
              className="grid w-full grid-cols-2 gap-1 rounded-2xl bg-stone-200/70 p-1"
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
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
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
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <span>Reaching out to you</span>
                {incomingActionCount > 0 ? (
                  <span
                    aria-label={`${incomingActionCount} needing action`}
                    className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-stone-950 tabular-nums"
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
              className="rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              {displayOutgoing.length === 0 ? (
                <Card>
                  <p className="text-sm text-stone-600">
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
                            <h3 className="truncate text-base font-bold text-stone-900">{name}</h3>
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
              className="rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              {displayIncoming.length === 0 ? (
                <Card>
                  <p className="text-sm text-stone-600">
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
                      gee.verification_method === 'recipient';
                    const showCodeBtn =
                      activeCircle.verification_method === 'code' &&
                      (gee.status === 'assigned' || gee.status === 'in_progress');

                    return (
                      <Card key={gee.assignment_id} className="flex flex-col justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <Avatar name={name} avatarUrl={gee.other_avatar_url} size="md" />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-base font-bold text-stone-900">{name}</h3>
                            <div className="mt-1.5">
                              <StatusChip tone={statusMeta.tone}>{statusMeta.label}</StatusChip>
                            </div>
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
