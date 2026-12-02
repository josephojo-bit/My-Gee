import {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Flame,
  Info,
  LogOut,
  MessageCircle,
  PauseCircle,
  Play,
  PlayCircle,
  RefreshCw,
  Shield,
  Sparkles,
  UserMinus,
  Users,
} from 'lucide-react';
import {useNavigate, useParams} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {GeeCard} from '../components/GeeCard';
import {useToast} from '../components/Toast';
import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusChip,
  type StatusTone,
} from '../components/UiPrimitives';
import {
  CIRCLE_CYCLE_LABELS,
  CIRCLE_TYPE_LABELS,
  INTERACTION_TYPE_LABELS,
  VERIFICATION_DESCRIPTIONS,
  VERIFICATION_LABELS,
  formatCycleRange,
  formatShortCycleEndDate,
  isCycleEndTodayOrLater,
} from '../lib/labels';
import {callRpc} from '../lib/rpc';
import {supabase} from '../lib/supabase';
import type {
  CircleCycle,
  CircleDashboard,
  CircleMember,
  CircleType,
  GeeAssignment,
  InteractionType,
  LeaveCircleResult,
  MyCircle,
  StartCycleResult,
  VerificationMethod,
} from '../types/mygee';

type CircleTab = 'gees' | 'circle' | 'settings';

const CIRCLE_TYPES: CircleType[] = ['friends', 'family', 'church', 'alumni', 'work', 'other'];
const CIRCLE_CYCLES: CircleCycle[] = ['weekly', 'biweekly', 'monthly'];
const INTERACTION_TYPES: InteractionType[] = ['call', 'chat', 'voice_video', 'in_person'];
const VERIFICATION_METHODS: VerificationMethod[] = ['self', 'recipient', 'code'];

function getDashboardChipTone(label: string): StatusTone {
  const lower = label.toLowerCase();
  if (lower.includes('all connected')) return 'teal';
  if (lower.includes('in progress')) return 'amber';
  return 'neutral';
}

function ProgressRing({percent}: {percent: number}) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="h-24 w-24 shrink-0">
      <svg
        width="96"
        height="96"
        viewBox="0 0 96 96"
        role="img"
        aria-label={`${clamped}% connected`}
        className="block h-24 w-24"
      >
        <g transform="rotate(-90 48 48)">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="var(--mg-ring-track)"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="var(--mg-ring-fill)"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-300"
          />
        </g>
        <text
          x="48"
          y="48"
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--mg-ink)"
          fontSize="18"
          fontWeight="700"
          className="tabular-nums"
        >
          {clamped}%
        </text>
      </svg>
    </div>
  );
}

export function CircleDetailScreen({
  circles,
  circlesLoading,
  onReloadCircles,
}: {
  circles: MyCircle[];
  circlesLoading: boolean;
  onReloadCircles: () => Promise<void>;
}) {
  const {circleId = ''} = useParams<{circleId: string}>();
  const {user} = useAuth();
  const navigate = useNavigate();
  const {showError, showSuccess, showToast} = useToast();

  const circle = circles.find((c) => c.circle_id === circleId) ?? null;

  const [tab, setTab] = useState<CircleTab>('gees');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [gees, setGees] = useState<GeeAssignment[]>([]);
  const [streak, setStreak] = useState<number>(0);
  const [dashboard, setDashboard] = useState<CircleDashboard | null>(null);
  const [members, setMembers] = useState<CircleMember[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [startCycleNotice, setStartCycleNotice] = useState<{
    tone: 'info' | 'success';
    text: string;
  } | null>(null);
  const [showConnectionsInfo, setShowConnectionsInfo] = useState(false);

  // Confirm dialogs & friendly inline errors
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<CircleMember | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [confirmRegenOpen, setConfirmRegenOpen] = useState(false);

  // Edit circle settings state (admin)
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<CircleType>('friends');
  const [editCycle, setEditCycle] = useState<CircleCycle>('weekly');
  const [editGeesPerCycle, setEditGeesPerCycle] = useState<number>(2);
  const [editAcceptedTypes, setEditAcceptedTypes] = useState<InteractionType[]>([
    'call',
    'chat',
    'voice_video',
    'in_person',
  ]);
  const [editVerification, setEditVerification] = useState<VerificationMethod>('recipient');

  const settingsMemberCount = members.length || circle?.member_count || 0;
  const maxSettingsGeesPerCycle =
    settingsMemberCount > 0 ? Math.max(1, Math.min(4, settingsMemberCount - 1)) : 4;

  useEffect(() => {
    if (circle) {
      setEditName(circle.name);
      setEditType(circle.type);
      setEditCycle(circle.cycle);
      setEditGeesPerCycle(Math.min(circle.gees_per_cycle, maxSettingsGeesPerCycle));
      setEditAcceptedTypes(circle.accepted_types);
      setEditVerification(circle.verification_method);
      if (circle.invite_code) {
        setInviteCode(circle.invite_code);
      }
    }
  }, [circle, maxSettingsGeesPerCycle]);

  const loadCircleData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [geesRes, streakRes, dashRes, membersRes] = await Promise.all([
      callRpc<GeeAssignment[]>('my_gees', {p_circle_id: circleId}),
      callRpc<number>('my_streak', {p_circle_id: circleId}),
      callRpc<CircleDashboard>('circle_dashboard', {p_circle_id: circleId}),
      callRpc<CircleMember[]>('circle_members_list', {p_circle_id: circleId}),
    ]);

    if (geesRes.error && dashRes.error && membersRes.error) {
      setError(geesRes.error || dashRes.error || 'Could not load circle details.');
      setLoading(false);
      return;
    }

    setGees(Array.isArray(geesRes.data) ? geesRes.data : []);
    setStreak(typeof streakRes.data === 'number' ? streakRes.data : 0);
    setDashboard(dashRes.data ?? null);
    setMembers(Array.isArray(membersRes.data) ? membersRes.data : []);

    if (circle?.my_role === 'admin') {
      if (circle.invite_code) {
        setInviteCode(circle.invite_code);
      } else {
        const codeRes = await callRpc<string>('get_invite_code', {p_circle_id: circleId});
        if (!codeRes.error && typeof codeRes.data === 'string') {
          setInviteCode(codeRes.data);
        }
      }
    }

    setLoading(false);
  }, [circle?.invite_code, circle?.my_role, circleId]);

  const isAdmin = circle?.my_role === 'admin';

  useEffect(() => {
    setStartCycleNotice(null);
    void loadCircleData();
  }, [loadCircleData]);

  useEffect(() => {
    if (circle && !isAdmin && tab === 'settings') {
      setTab('gees');
    }
  }, [circle, isAdmin, tab]);

  if (circlesLoading && !circle) {
    return <LoadingState message="Opening Circle..." />;
  }

  if (!circlesLoading && !circle) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6" aria-hidden="true" />}
        title="Circle not found"
        description="This Circle may have been deleted or you're no longer a member."
        action={
          <Button onClick={() => navigate('/circles')}>Back to Circles</Button>
        }
      />
    );
  }

  const availableTabs: Array<{id: CircleTab; label: string}> = isAdmin
    ? [
        {id: 'gees', label: 'My Gees'},
        {id: 'circle', label: 'Circle'},
        {id: 'settings', label: 'Settings'},
      ]
    : [
        {id: 'gees', label: 'My Gees'},
        {id: 'circle', label: 'Circle'},
      ];

  const currentOutgoing = gees.filter((g) => g.cycle_is_current && g.direction === 'outgoing');
  const currentIncoming = gees.filter((g) => g.cycle_is_current && g.direction === 'incoming');
  const pastGees = gees.filter((g) => !g.cycle_is_current);

  const inviteUrl = inviteCode ? `${window.location.origin}/join/${inviteCode}` : '';
  const whatsappShareUrl =
    inviteUrl && circle
      ? `https://wa.me/?text=${encodeURIComponent(
          `Join my "${circle.name}" Gee Circle on My Gee! Tap here to join: ${inviteUrl}`,
        )}`
      : '';

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showSuccess('Invite link copied!');
    } catch {
      showToast(`Invite code: ${inviteCode}`, 'info');
    }
  };

  const handleRegenerateCode = async () => {
    if (busyAction !== null) return;
    setBusyAction('regen-code');
    const {data, error: rpcErr} = await callRpc<string>('regenerate_invite_code', {
      p_circle_id: circleId,
    });
    setBusyAction(null);

    if (rpcErr) {
      showError(rpcErr);
      return;
    }
    if (typeof data === 'string') {
      setInviteCode(data);
      setConfirmRegenOpen(false);
      showSuccess('New invite code created.');
      await onReloadCircles();
    }
  };

  const cycleIsRunning = Boolean(
    dashboard?.has_cycle && isCycleEndTodayOrLater(dashboard.cycle_end),
  );
  const runningCycleUntilLabel =
    dashboard?.has_cycle ? formatShortCycleEndDate(dashboard.cycle_end) : '';

  const handleStartCycleNow = async () => {
    if (busyAction !== null) return;
    setBusyAction('start-cycle');
    setStartCycleNotice(null);
    try {
      const {data, error: rpcErr} = await supabase.rpc('start_cycle_now', {
        p_circle_id: circleId,
      });

      if (rpcErr) {
        showError(rpcErr.message || 'Could not start a cycle right now.');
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
      await loadCircleData();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not start a cycle right now.';
      showError(message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleOwnStatus = async () => {
    if (!user?.id || !circle || busyAction !== null) return;
    const nextStatus = circle.my_status === 'active' ? 'paused' : 'active';
    setBusyAction('self-status');
    const {error: rpcErr} = await callRpc('set_member_status', {
      p_circle_id: circleId,
      p_user_id: user.id,
      p_status: nextStatus,
    });
    setBusyAction(null);

    if (rpcErr) {
      showError(rpcErr);
      return;
    }
    showSuccess(
      nextStatus === 'paused'
        ? "You're paused for upcoming cycles."
        : "Welcome back — you're active again!",
    );
    await onReloadCircles();
    await loadCircleData();
  };

  const handleMemberRoleChange = async (member: CircleMember, role: 'admin' | 'member') => {
    if (busyAction !== null) return;
    setBusyAction(`role-${member.user_id}`);
    const {error: rpcErr} = await callRpc('set_member_role', {
      p_circle_id: circleId,
      p_user_id: member.user_id,
      p_role: role,
    });
    setBusyAction(null);

    if (rpcErr) {
      showError(rpcErr);
      return;
    }
    showSuccess(`${member.name || 'Member'} is now ${role === 'admin' ? 'an admin' : 'a member'}.`);
    await loadCircleData();
  };

  const handleMemberStatusChange = async (member: CircleMember, status: 'active' | 'paused') => {
    if (busyAction !== null) return;
    setBusyAction(`status-${member.user_id}`);
    const {error: rpcErr} = await callRpc('set_member_status', {
      p_circle_id: circleId,
      p_user_id: member.user_id,
      p_status: status,
    });
    setBusyAction(null);

    if (rpcErr) {
      showError(rpcErr);
      return;
    }
    showSuccess(
      `${member.name || 'Member'} is now ${status === 'paused' ? 'paused' : 'active'}.`,
    );
    await loadCircleData();
  };

  const handleRemoveMember = async (member: CircleMember) => {
    if (busyAction !== null) return;
    setBusyAction('remove-member');
    setRemoveError(null);
    const {error: rpcErr} = await callRpc('remove_member', {
      p_circle_id: circleId,
      p_user_id: member.user_id,
    });
    setBusyAction(null);

    if (rpcErr) {
      const friendly =
        rpcErr.toLowerCase().includes('admin')
          ? `${rpcErr} Make them a member first, then remove them.`
          : rpcErr;
      setRemoveError(friendly);
      showError(friendly);
      return;
    }
    showSuccess(`${member.name || 'Member'} was removed from the Circle.`);
    setConfirmRemoveMember(null);
    setRemoveError(null);
    await onReloadCircles();
    await loadCircleData();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!circle || busyAction !== null) return;
    if (!editName.trim()) {
      showError('Circle name cannot be empty.');
      return;
    }
    if (editAcceptedTypes.length === 0) {
      showError('Choose at least one way to connect.');
      return;
    }

    const safeGeesPerCycle = Math.min(editGeesPerCycle, maxSettingsGeesPerCycle);

    setBusyAction('save-settings');
    const {error: rpcErr} = await callRpc('update_circle', {
      p_circle_id: circleId,
      p_name: editName.trim(),
      p_type: editType,
      p_cycle: editCycle,
      p_gees_per_cycle: safeGeesPerCycle,
      p_accepted_types: editAcceptedTypes,
      p_verification_method: editVerification,
    });
    setBusyAction(null);

    if (rpcErr) {
      showError(rpcErr);
      return;
    }
    showSuccess('Circle settings saved.');
    await onReloadCircles();
    await loadCircleData();
  };

  const handleLeaveCircle = async () => {
    if (busyAction !== null) return;
    setBusyAction('leave-circle');
    setLeaveError(null);
    const {data, error: rpcErr} = await callRpc<LeaveCircleResult>('leave_circle', {
      p_circle_id: circleId,
    });
    setBusyAction(null);

    if (rpcErr) {
      setLeaveError(rpcErr);
      showError(rpcErr);
      return;
    }

    setConfirmLeaveOpen(false);
    setLeaveError(null);
    if (data?.circle_deleted) {
      showToast('You left and the Circle was closed.', 'info');
    } else {
      showToast('You left the Circle.', 'info');
    }
    await onReloadCircles();
    navigate('/circles', {replace: true});
  };

  const toggleEditAcceptedType = (item: InteractionType) => {
    setEditAcceptedTypes((prev) => {
      if (prev.includes(item)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== item);
      }
      return [...prev, item];
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => navigate('/circles')}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--mg-accent)] hover:text-[var(--mg-accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All circles
        </button>

        {circle ? (
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--mg-ink)]">{circle.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--mg-muted)]">
              <span>{CIRCLE_TYPE_LABELS[circle.type]}</span>
              <span aria-hidden="true">·</span>
              <span>{CIRCLE_CYCLE_LABELS[circle.cycle]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {circle.gees_per_cycle} {circle.gees_per_cycle === 1 ? 'Gee' : 'Gees'} per cycle
              </span>
              <span aria-hidden="true">·</span>
              <span>{VERIFICATION_LABELS[circle.verification_method]}</span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Segmented Tabs: My Gees | Circle | Settings (admin only) */}
      <div
        role="tablist"
        className={`grid gap-1 rounded-2xl bg-[var(--mg-track)] p-1 ${
          isAdmin ? 'grid-cols-3' : 'grid-cols-2'
        }`}
      >
        {availableTabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--mg-surface)] text-[var(--mg-ink)] shadow-xs'
                  : 'text-[var(--mg-muted)] hover:text-[var(--mg-ink)]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? <LoadingState message="Loading Circle..." /> : null}

      {!loading && error ? <ErrorState message={error} onRetry={loadCircleData} /> : null}

      {/* TAB 1: MY GEES */}
      {!loading && !error && circle && tab === 'gees' ? (
        <div className="space-y-5">
          <Card className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--mg-surface-amber)] text-[var(--mg-amber)]">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-bold text-[var(--mg-ink)] tabular-nums">
                  {streak > 0 ? `${streak}-cycle Gee streak` : 'Your streak starts this cycle'}
                </p>
                <p className="text-xs text-[var(--mg-muted)]">
                  {streak > 0
                    ? 'Keep showing up for your people.'
                    : 'Confirm a connection to begin.'}
                </p>
              </div>
            </div>

            {circle.my_status === 'paused' ? (
              <Button
                loading={busyAction === 'self-status'}
                disabled={busyAction !== null}
                onClick={handleToggleOwnStatus}
                className="min-h-[44px] px-4 text-xs"
              >
                <PlayCircle className="h-4 w-4" aria-hidden="true" />
                Resume
              </Button>
            ) : null}
          </Card>

          {currentOutgoing.length === 0 && currentIncoming.length === 0 ? (
            <div className="space-y-3">
              <EmptyState
                icon={<Sparkles className="h-6 w-6" aria-hidden="true" />}
                title="Your first Gees arrive when the next cycle starts."
                description={
                  cycleIsRunning
                    ? `A cycle is running until ${runningCycleUntilLabel}. The next cycle starts the morning after it ends.`
                    : 'Check the Circle tab to see progress or invite more members.'
                }
                action={
                  isAdmin && dashboard && !cycleIsRunning ? (
                    <Button
                      loading={busyAction === 'start-cycle'}
                      disabled={busyAction !== null}
                      onClick={handleStartCycleNow}
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Start a cycle now
                    </Button>
                  ) : undefined
                }
              />
              {startCycleNotice ? (
                <p
                  role="status"
                  className={`rounded-2xl px-4 py-3 text-xs font-medium ${
                    startCycleNotice.tone === 'success'
                      ? 'border border-[var(--mg-border-teal)] bg-[var(--mg-surface-tint)] text-[var(--mg-accent)]'
                      : 'border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] text-[var(--mg-ink)]'
                  }`}
                >
                  {startCycleNotice.text}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-6">
              {currentOutgoing.length > 0 ? (
                <section className="space-y-3">
                  <h2 className="text-base font-bold text-[var(--mg-ink)]">Your Gees this cycle</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {currentOutgoing.map((gee) => (
                      <GeeCard
                        key={gee.assignment_id}
                        gee={gee}
                        acceptedTypes={circle.accepted_types}
                        onUpdated={loadCircleData}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {currentIncoming.length > 0 ? (
                <section className="space-y-3">
                  <h2 className="text-base font-bold text-[var(--mg-ink)]">People reaching out to you</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {currentIncoming.map((gee) => (
                      <GeeCard
                        key={gee.assignment_id}
                        gee={gee}
                        acceptedTypes={circle.accepted_types}
                        onUpdated={loadCircleData}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {pastGees.length > 0 ? (
                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-[var(--mg-muted)]">Previous cycles</h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {pastGees.map((gee) => (
                      <GeeCard
                        key={gee.assignment_id}
                        gee={gee}
                        acceptedTypes={circle.accepted_types}
                        onUpdated={loadCircleData}
                      />
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: CIRCLE (Dashboard, Members names/avatars, Pause/Resume & Leave) */}
      {!loading && !error && circle && tab === 'circle' ? (
        <div className="space-y-5">
          {!dashboard ? (
            <ErrorState message="Could not load Circle progress." onRetry={loadCircleData} />
          ) : !dashboard.has_cycle ? (
            <EmptyState
              icon={<PlayCircle className="h-6 w-6" aria-hidden="true" />}
              title="No active cycle yet"
              description={`${dashboard.member_count} ${
                dashboard.member_count === 1 ? 'member' : 'members'
              } in ${circle.name}. The first Gees will be paired when a cycle begins.`}
            />
          ) : (() => {
            const membersWithGees = dashboard.members.filter((m) => m.assigned > 0);
            const finishedMembers = membersWithGees.filter(
              (m) => m.connected === m.assigned,
            ).length;
            const totalMembersWithGees = membersWithGees.length;
            const everyoneFinished =
              totalMembersWithGees > 0 && finishedMembers === totalMembersWithGees;

            const uniformAssigned =
              dashboard.members.length > 0 &&
              dashboard.members[0].assigned > 0 &&
              dashboard.members.every((m) => m.assigned === dashboard.members[0].assigned)
                ? dashboard.members[0].assigned
                : null;

            return (
              <>
                <Card className="space-y-5">
                  <div>
                    {formatCycleRange(dashboard.cycle_start, dashboard.cycle_end) ? (
                      <p className="mb-1 text-xs font-medium text-[var(--mg-muted)] tabular-nums">
                        {formatCycleRange(dashboard.cycle_start, dashboard.cycle_end)}
                      </p>
                    ) : null}
                    <h2 className="text-xl font-bold leading-snug text-[var(--mg-ink)] tabular-nums">
                      {everyoneFinished
                        ? 'Everyone has finished their Gees this cycle!'
                        : `${finishedMembers} of ${totalMembersWithGees} members have finished their Gees`}
                    </h2>
                  </div>

                  <div className="flex flex-col items-center text-center">
                    <ProgressRing percent={dashboard.percent} />

                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      <p className="text-sm font-semibold text-[var(--mg-ink)] tabular-nums">
                        {dashboard.connected} of {dashboard.assigned} connections made
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowConnectionsInfo((prev) => !prev)}
                        aria-expanded={showConnectionsInfo}
                        aria-controls="connections-explainer"
                        aria-label="How connections are counted"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--mg-accent)] transition-colors hover:bg-[var(--mg-surface-tint)]"
                      >
                        <Info className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {uniformAssigned !== null ? (
                      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--mg-muted)] tabular-nums">
                        Each person reaches out to{' '}
                        {uniformAssigned === 1 ? '1 person' : `${uniformAssigned} people`}, so{' '}
                        {dashboard.members.length}{' '}
                        {dashboard.members.length === 1 ? 'person makes' : 'people make'}{' '}
                        {dashboard.assigned}{' '}
                        {dashboard.assigned === 1 ? 'connection' : 'connections'}.
                      </p>
                    ) : null}

                    {showConnectionsInfo ? (
                      <div
                        id="connections-explainer"
                        role="region"
                        aria-label="How connections work"
                        className="mt-3 w-full rounded-2xl border border-[var(--mg-border-teal)] bg-[var(--mg-surface-tint)] px-4 py-3 text-left text-xs leading-relaxed text-[var(--mg-ink)]"
                      >
                        A Gee is one person you reach out to. Each Gee is one connection. If Ada
                        reaches out to Bola and Bola reaches out to Ada, that counts as two
                        connections. A connection counts once it is confirmed.
                      </div>
                    ) : null}
                  </div>
                </Card>

                <Card className="p-0 overflow-hidden">
                  <div className="border-b border-[var(--mg-border)] px-5 py-4">
                    <h3 className="text-sm font-bold text-[var(--mg-ink)]">This cycle</h3>
                  </div>
                  <div className="divide-y divide-[var(--mg-border)]">
                    {dashboard.members.map((m) => (
                      <div
                        key={m.user_id}
                        className="flex min-h-[68px] items-center justify-between gap-3 px-5 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <Avatar name={m.name} avatarUrl={m.avatar_url} size="sm" />
                          <span className="truncate text-sm font-semibold text-[var(--mg-ink)]">
                            {m.name || 'Circle member'}
                          </span>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0 sm:flex-row sm:items-center sm:gap-2.5">
                          {m.label ? (
                            <StatusChip tone={getDashboardChipTone(m.label)}>
                              {m.label}
                            </StatusChip>
                          ) : null}
                          <span className="text-xs font-semibold text-[var(--mg-muted)] tabular-nums whitespace-nowrap">
                            {m.connected} of {m.assigned} connected
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </>
            );
          })()}

          {/* Members list: names and avatars only */}
          <Card className="p-0 overflow-hidden">
            <div className="border-b border-[var(--mg-border)] px-5 py-4">
              <h3 className="text-sm font-bold text-[var(--mg-ink)]">
                Members ({members.length})
              </h3>
            </div>
            <div className="divide-y divide-[var(--mg-border)]">
              {members.map((m) => (
                <div key={m.user_id} className="flex min-h-[58px] items-center gap-3 px-5 py-2.5">
                  <Avatar name={m.name} avatarUrl={m.avatar_url} size="sm" />
                  <span className="truncate text-sm font-semibold text-[var(--mg-ink)]">
                    {m.name || 'Circle member'}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* For me (any member): Pause me / Resume + Leave Circle */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[var(--mg-ink)]">Your participation</h3>
                <p className="mt-0.5 text-xs text-[var(--mg-muted)]">
                  {circle.my_status === 'active'
                    ? 'You are included in Gee pairings each cycle.'
                    : 'You are paused — take a break and resume anytime.'}
                </p>
              </div>
              <Button
                variant={circle.my_status === 'active' ? 'secondary' : 'primary'}
                loading={busyAction === 'self-status'}
                disabled={busyAction !== null}
                onClick={handleToggleOwnStatus}
                className="min-h-[44px] px-4 text-xs shrink-0"
              >
                {circle.my_status === 'active' ? (
                  <>
                    <PauseCircle className="h-4 w-4" aria-hidden="true" />
                    Pause me
                  </>
                ) : (
                  <>
                    <PlayCircle className="h-4 w-4" aria-hidden="true" />
                    Resume
                  </>
                )}
              </Button>
            </div>

            <div className="border-t border-[var(--mg-border)] pt-4">
              <Button
                variant="secondary"
                fullWidth
                disabled={busyAction !== null}
                onClick={() => {
                  setLeaveError(null);
                  setConfirmLeaveOpen(true);
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Leave Circle
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 3: SETTINGS (Admins only) */}
      {!loading && !error && circle && isAdmin && tab === 'settings' ? (
        <div className="space-y-5">
          {/* Invite Section */}
          <Card className="border-[var(--mg-border-teal)] bg-[var(--mg-surface-tint)] space-y-4">
            <div>
              <h2 className="text-base font-bold text-[var(--mg-ink)]">Invite</h2>
              <p className="mt-0.5 text-xs text-[var(--mg-muted)]">
                Share this code or link so people can join {circle.name}.
              </p>
            </div>

            {inviteCode ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[var(--mg-border-teal)] bg-[var(--mg-surface)] px-4 py-4 text-center">
                  <p className="font-mono text-2xl font-bold tracking-[0.25em] text-[var(--mg-ink)] tabular-nums">
                    {inviteCode}
                  </p>
                  <p className="mt-1 break-all text-xs text-[var(--mg-muted)]">{inviteUrl}</p>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button variant="secondary" onClick={handleCopyInvite}>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy
                  </Button>
                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[var(--mg-teal)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--mg-teal-hover)] whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    Share on WhatsApp
                  </a>
                </div>

                <div className="rounded-2xl border border-[var(--mg-border)] bg-[var(--mg-surface)] p-3.5 text-center">
                  <Button
                    variant="ghost"
                    fullWidth
                    disabled={busyAction !== null}
                    onClick={() => setConfirmRegenOpen(true)}
                    className="min-h-[44px] text-xs"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    Make a new code
                  </Button>
                  <p className="mt-1 text-[11px] text-[var(--mg-muted)]">
                    The old code will stop working.
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--mg-muted)]">Loading invite code...</p>
            )}
          </Card>

          {/* Start a cycle now */}
          <Card className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-[var(--mg-ink)]">Cycle control</h2>
              <p className="mt-0.5 text-xs text-[var(--mg-muted)]">
                Start a cycle immediately instead of waiting for the scheduled morning run.
              </p>
            </div>
            {cycleIsRunning ? (
              <p className="rounded-2xl border border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] px-3.5 py-3 text-xs leading-relaxed text-[var(--mg-ink)]">
                A cycle is running until {runningCycleUntilLabel}. The next cycle starts the
                morning after it ends.
              </p>
            ) : dashboard ? (
              <Button
                variant="soft"
                fullWidth
                loading={busyAction === 'start-cycle'}
                disabled={busyAction !== null}
                onClick={handleStartCycleNow}
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                Start a cycle now
              </Button>
            ) : null}
            {startCycleNotice ? (
              <p
                role="status"
                className={`rounded-2xl px-3.5 py-2.5 text-xs font-semibold ${
                  startCycleNotice.tone === 'success'
                    ? 'border border-[var(--mg-border-teal)] bg-[var(--mg-surface-tint)] text-[var(--mg-accent)]'
                    : 'border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] text-[var(--mg-ink)]'
                }`}
              >
                {startCycleNotice.text}
              </p>
            ) : null}
          </Card>

          {/* Members Admin Controls */}
          <Card className="p-0 overflow-hidden">
            <div className="border-b border-[var(--mg-border)] px-5 py-4">
              <h2 className="text-base font-bold text-[var(--mg-ink)]">
                Members ({members.length})
              </h2>
            </div>

            <div className="divide-y divide-[var(--mg-border)]">
              {members.map((member) => {
                const isMe = member.user_id === user?.id;
                const memberBusy =
                  busyAction === `role-${member.user_id}` ||
                  busyAction === `status-${member.user_id}` ||
                  busyAction === 'remove-member';

                return (
                  <div key={member.user_id} className="space-y-3 px-5 py-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={member.name} avatarUrl={member.avatar_url} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[var(--mg-ink)]">
                            {member.name || 'Circle member'}
                            {isMe ? ' (You)' : ''}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--mg-muted)]">
                            <span>{member.role === 'admin' ? 'Admin' : 'Member'}</span>
                            {member.status === 'paused' ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[var(--mg-amber-text)]">
                                  Paused
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>

                    {!isMe ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="secondary"
                          disabled={busyAction !== null}
                          loading={busyAction === `role-${member.user_id}`}
                          onClick={() =>
                            handleMemberRoleChange(
                              member,
                              member.role === 'admin' ? 'member' : 'admin',
                            )
                          }
                          className="min-h-[42px] px-3 text-xs"
                        >
                          <Shield
                            className="h-3.5 w-3.5 text-[var(--mg-accent)]"
                            aria-hidden="true"
                          />
                          {member.role === 'admin' ? 'Make member' : 'Make admin'}
                        </Button>

                        <Button
                          variant="secondary"
                          disabled={busyAction !== null}
                          loading={busyAction === `status-${member.user_id}`}
                          onClick={() =>
                            handleMemberStatusChange(
                              member,
                              member.status === 'active' ? 'paused' : 'active',
                            )
                          }
                          className="min-h-[42px] px-3 text-xs"
                        >
                          {member.status === 'active' ? (
                            <>
                              <PauseCircle
                                className="h-3.5 w-3.5 text-[var(--mg-amber-text)]"
                                aria-hidden="true"
                              />
                              Pause
                            </>
                          ) : (
                            <>
                              <PlayCircle
                                className="h-3.5 w-3.5 text-[var(--mg-accent)]"
                                aria-hidden="true"
                              />
                              Resume
                            </>
                          )}
                        </Button>

                        <Button
                          variant="ghost"
                          disabled={busyAction !== null || memberBusy}
                          onClick={() => {
                            setRemoveError(null);
                            setConfirmRemoveMember(member);
                          }}
                          className="min-h-[42px] border border-[var(--mg-border-strong)] px-3 text-xs text-[var(--mg-ink)]"
                        >
                          <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Circle Settings Form */}
          <Card>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-[var(--mg-ink)]">Circle settings</h2>
                <p className="mt-1 rounded-2xl border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] px-3.5 py-2.5 text-xs font-medium text-[var(--mg-ink)]">
                  Change how Gees are confirmed between cycles, not in the middle of one.
                </p>
              </div>

              <div>
                <label
                  htmlFor="edit-circle-name"
                  className="block text-xs font-semibold text-[var(--mg-ink)]"
                >
                  Circle name
                </label>
                <input
                  id="edit-circle-name"
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 min-h-[48px] w-full rounded-2xl border border-[var(--mg-border-strong)] bg-[var(--mg-surface-subtle)] px-4 text-sm text-[var(--mg-ink)] focus:border-[var(--mg-accent)] focus:bg-[var(--mg-surface)] focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mg-ink)]">Type</span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {CIRCLE_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setEditType(t)}
                      className={`min-h-[44px] rounded-2xl px-2 text-xs font-semibold transition-colors ${
                        editType === t
                          ? 'bg-[var(--mg-teal)] text-white'
                          : 'border border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] text-[var(--mg-muted)] hover:bg-[var(--mg-surface-elevated)] hover:text-[var(--mg-ink)]'
                      }`}
                    >
                      {CIRCLE_TYPE_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mg-ink)]">Cycle</span>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {CIRCLE_CYCLES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditCycle(c)}
                      className={`min-h-[44px] rounded-2xl px-2 text-xs font-semibold transition-colors ${
                        editCycle === c
                          ? 'bg-[var(--mg-teal)] text-white'
                          : 'border border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] text-[var(--mg-muted)] hover:bg-[var(--mg-surface-elevated)] hover:text-[var(--mg-ink)]'
                      }`}
                    >
                      {CIRCLE_CYCLE_LABELS[c]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mg-ink)]">Gees per cycle</span>
                <div className="mt-1.5 grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((n) => {
                    const disabledChoice = n > maxSettingsGeesPerCycle;
                    const active = Math.min(editGeesPerCycle, maxSettingsGeesPerCycle) === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={disabledChoice}
                        onClick={() => setEditGeesPerCycle(n)}
                        className={`min-h-[44px] rounded-2xl text-sm font-bold tabular-nums transition-colors ${
                          active
                            ? 'bg-[var(--mg-teal)] text-white'
                            : 'border border-[var(--mg-border)] bg-[var(--mg-surface-subtle)] text-[var(--mg-muted)] hover:bg-[var(--mg-surface-elevated)] hover:text-[var(--mg-ink)]'
                        } disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--mg-muted)]">
                  Each person reaches out to this many different people each cycle.{' '}
                  {settingsMemberCount >= 2 ? (
                    <>
                      A Circle of {settingsMemberCount} people with{' '}
                      {Math.min(editGeesPerCycle, maxSettingsGeesPerCycle)}{' '}
                      {Math.min(editGeesPerCycle, maxSettingsGeesPerCycle) === 1 ? 'Gee' : 'Gees'}{' '}
                      each makes{' '}
                      {settingsMemberCount * Math.min(editGeesPerCycle, maxSettingsGeesPerCycle)}{' '}
                      connections. With a small group, start with 1 or 2. Since each Gee must be a
                      different person, the maximum right now is {maxSettingsGeesPerCycle} (
                      {settingsMemberCount} members minus 1).
                    </>
                  ) : (
                    <>
                      With a small group, start with 1 or 2. Since each Gee must be a different
                      person, the maximum is the number of members minus 1 (up to 4), so invite more
                      people before raising this.
                    </>
                  )}
                </p>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mg-ink)]">
                  Accepted ways to connect
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {INTERACTION_TYPES.map((item) => {
                    const active = editAcceptedTypes.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleEditAcceptedType(item)}
                        className={`min-h-[44px] rounded-2xl px-3 text-xs font-semibold transition-colors ${
                          active
                            ? 'border border-[var(--mg-accent)] bg-[var(--mg-surface-tint)] text-[var(--mg-ink)]'
                            : 'border border-[var(--mg-border)] bg-[var(--mg-surface)] text-[var(--mg-muted)] hover:bg-[var(--mg-surface-elevated)]'
                        }`}
                      >
                        {INTERACTION_TYPE_LABELS[item]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--mg-ink)]">
                  Verification method
                </span>
                <div className="mt-1.5 space-y-2">
                  {VERIFICATION_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setEditVerification(method)}
                      className={`w-full rounded-2xl border p-3 text-left transition-colors ${
                        editVerification === method
                          ? 'border-[var(--mg-accent)] bg-[var(--mg-surface-tint)]'
                          : 'border-[var(--mg-border)] bg-[var(--mg-surface)] hover:bg-[var(--mg-surface-elevated)]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[var(--mg-ink)]">
                        {VERIFICATION_DESCRIPTIONS[method]}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                fullWidth
                loading={busyAction === 'save-settings'}
                disabled={busyAction !== null}
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {busyAction === 'save-settings' ? 'Saving...' : 'Save Circle settings'}
              </Button>
            </form>
          </Card>
        </div>
      ) : null}

      {/* Confirm Make a New Invite Code */}
      <BottomSheet
        open={confirmRegenOpen}
        onClose={() => setConfirmRegenOpen(false)}
        title="Make a new invite code?"
        subtitle="The old code will stop working."
      >
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            disabled={busyAction !== null}
            onClick={() => setConfirmRegenOpen(false)}
          >
            Cancel
          </Button>
          <Button
            loading={busyAction === 'regen-code'}
            disabled={busyAction !== null}
            onClick={handleRegenerateCode}
          >
            Make a new code
          </Button>
        </div>
      </BottomSheet>

      {/* Confirm Remove Member */}
      <BottomSheet
        open={Boolean(confirmRemoveMember)}
        onClose={() => {
          setConfirmRemoveMember(null);
          setRemoveError(null);
        }}
        title="Remove member?"
        subtitle={
          confirmRemoveMember
            ? confirmRemoveMember.role === 'admin'
              ? `${confirmRemoveMember.name || 'This person'} is an admin. To remove an admin, make them a member first.`
              : `Remove ${confirmRemoveMember.name || 'this member'} from ${circle?.name}?`
            : undefined
        }
      >
        {confirmRemoveMember ? (
          <div className="space-y-4">
            {removeError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] px-3.5 py-2.5 text-xs font-medium text-[var(--mg-ink)]"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mg-amber-text)]"
                  aria-hidden="true"
                />
                <span>{removeError}</span>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="secondary"
                disabled={busyAction !== null}
                onClick={() => {
                  setConfirmRemoveMember(null);
                  setRemoveError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                loading={busyAction === 'remove-member'}
                disabled={busyAction !== null}
                onClick={() => handleRemoveMember(confirmRemoveMember)}
              >
                Remove
              </Button>
            </div>
          </div>
        ) : null}
      </BottomSheet>

      {/* Confirm Leave Circle */}
      <BottomSheet
        open={confirmLeaveOpen}
        onClose={() => {
          setConfirmLeaveOpen(false);
          setLeaveError(null);
        }}
        title={`Leave ${circle?.name}?`}
        subtitle={
          members.length <= 1
            ? 'You are the last member here, so leaving will close this Circle.'
            : 'You can rejoin anytime if someone shares the invite link again.'
        }
      >
        <div className="space-y-4">
          {leaveError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] px-3.5 py-3 text-xs font-medium text-[var(--mg-ink)]"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--mg-amber-text)]"
                aria-hidden="true"
              />
              <span>{leaveError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              disabled={busyAction !== null}
              onClick={() => {
                setConfirmLeaveOpen(false);
                setLeaveError(null);
              }}
            >
              Stay
            </Button>
            <Button
              loading={busyAction === 'leave-circle'}
              disabled={busyAction !== null}
              onClick={handleLeaveCircle}
            >
              Leave Circle
            </Button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
