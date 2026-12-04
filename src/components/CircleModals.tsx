import {useState} from 'react';
import {Check, Copy, MessageCircle, Play} from 'lucide-react';
import {
  CIRCLE_CYCLES,
  CIRCLE_CYCLE_LABELS,
  CIRCLE_TYPE_LABELS,
  INTERACTION_TYPE_LABELS,
  VERIFICATION_DESCRIPTIONS,
} from '../lib/labels';
import {callRpc} from '../lib/rpc';
import type {
  CircleCycle,
  CircleType,
  InteractionType,
  JoinCircleResult,
  StartCycleResult,
  VerificationMethod,
} from '../types/mygee';
import {useToast} from './Toast';
import {BottomSheet, Button} from './UiPrimitives';

const CIRCLE_TYPES: CircleType[] = ['friends', 'family', 'church', 'alumni', 'work', 'other'];
const INTERACTION_TYPES: InteractionType[] = ['call', 'chat', 'voice_video', 'in_person'];
const VERIFICATION_METHODS: VerificationMethod[] = ['self', 'recipient', 'code'];

interface CreatedCircleState {
  id: string;
  name: string;
  inviteCode: string;
}

export function CreateCircleSheet({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (circleId: string) => void;
}) {
  const {showError, showSuccess, showToast} = useToast();
  const [name, setName] = useState('');
  const [type, setType] = useState<CircleType>('friends');
  const [cycle, setCycle] = useState<CircleCycle>('weekly');
  const [geesPerCycle, setGeesPerCycle] = useState<number>(2);
  const [acceptedTypes, setAcceptedTypes] = useState<InteractionType[]>([
    'call',
    'chat',
    'voice_video',
    'in_person',
  ]);
  const [verificationMethod, setVerificationMethod] =
    useState<VerificationMethod>('recipient');
  const [saving, setSaving] = useState(false);

  const [createdCircle, setCreatedCircle] = useState<CreatedCircleState | null>(null);
  const [startingCycle, setStartingCycle] = useState(false);
  const [cycleStartedMessage, setCycleStartedMessage] = useState<string | null>(null);

  const resetAndClose = () => {
    const finishedId = createdCircle?.id;
    setName('');
    setType('friends');
    setCycle('weekly');
    setGeesPerCycle(2);
    setAcceptedTypes(['call', 'chat', 'voice_video', 'in_person']);
    setVerificationMethod('recipient');
    setCreatedCircle(null);
    setCycleStartedMessage(null);
    onClose();
    if (finishedId) {
      onCreated(finishedId);
    }
  };

  const toggleAcceptedType = (item: InteractionType) => {
    setAcceptedTypes((prev) => {
      if (prev.includes(item)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== item);
      }
      return [...prev, item];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      showError('Give your Circle a name.');
      return;
    }
    if (acceptedTypes.length === 0) {
      showError('Pick at least one way members can connect.');
      return;
    }

    setSaving(true);
    const {data, error} = await callRpc<{
      id?: string;
      circle_id?: string;
      invite_code?: string;
    }>('create_circle', {
      p_name: trimmed,
      p_type: type,
      p_cycle: cycle,
      p_gees_per_cycle: geesPerCycle,
      p_accepted_types: acceptedTypes,
      p_verification_method: verificationMethod,
    });
    setSaving(false);

    if (error || !data) {
      showError(error || 'Could not create this Circle.');
      return;
    }

    const newId = data.id || data.circle_id || '';
    let code = data.invite_code || '';
    if (!code && newId) {
      const codeRes = await callRpc<string>('get_invite_code', {p_circle_id: newId});
      if (!codeRes.error && typeof codeRes.data === 'string') {
        code = codeRes.data;
      }
    }

    showSuccess(`${trimmed} is created!`);
    setCreatedCircle({
      id: newId,
      name: trimmed,
      inviteCode: code,
    });
  };

  const inviteUrl = createdCircle?.inviteCode
    ? `${window.location.origin}/join/${createdCircle.inviteCode}`
    : '';

  const whatsappShareUrl = createdCircle
    ? `https://wa.me/?text=${encodeURIComponent(
        `Join my "${createdCircle.name}" Gee Circle on My Gee! Tap here to join: ${inviteUrl}`,
      )}`
    : '';

  const handleCopyCodeOrLink = async () => {
    if (!createdCircle) return;
    try {
      await navigator.clipboard.writeText(inviteUrl || createdCircle.inviteCode);
      showSuccess('Invite link copied!');
    } catch {
      showToast(`Code: ${createdCircle.inviteCode}`, 'info');
    }
  };

  const handleStartFirstCycle = async () => {
    if (!createdCircle?.id) return;
    setStartingCycle(true);
    const {data, error} = await callRpc<StartCycleResult>('start_cycle_now', {
      p_circle_id: createdCircle.id,
    });
    setStartingCycle(false);

    if (error) {
      showError(error);
      return;
    }

    const msg = data?.message || 'First cycle started!';
    setCycleStartedMessage(msg);
    showSuccess(msg);
  };

  if (createdCircle) {
    return (
      <BottomSheet
        open={open}
        onClose={resetAndClose}
        title="Invite your people"
        subtitle={`${createdCircle.name} is ready for members.`}
      >
        <div className="space-y-5 text-center">
          <div className="rounded-3xl border border-[var(--blue-tint-border)] bg-[var(--blue-tint-bg)] px-5 py-6">
            <p className="text-xs font-semibold text-[var(--link)]">Circle invite code</p>
            <p className="mt-2 font-mono text-3xl font-bold tracking-[0.26em] text-[var(--text)] tabular-nums">
              {createdCircle.inviteCode || 'READY'}
            </p>
            <p className="mt-2 break-all text-xs text-[var(--text-2)]">{inviteUrl}</p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Button variant="secondary" onClick={handleCopyCodeOrLink}>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy
              </Button>
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[var(--green-solid)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--green-solid-hover)] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Share on WhatsApp
              </a>
            </div>
          </div>

          <div className="space-y-2 rounded-3xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
            {cycleStartedMessage ? (
              <div className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-[var(--green-text)]">
                <Check className="h-4 w-4" aria-hidden="true" />
                {cycleStartedMessage}
              </div>
            ) : (
              <>
                <Button
                  variant="soft"
                  fullWidth
                  loading={startingCycle}
                  onClick={handleStartFirstCycle}
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Start the first cycle now
                </Button>
                {cycle === 'daily' ? (
                  <p className="text-xs text-[var(--text-2)]">This cycle ends at midnight tonight.</p>
                ) : null}
                <p className="text-xs text-[var(--text-2)]">Otherwise it starts tomorrow morning.</p>
              </>
            )}
          </div>

          <Button fullWidth onClick={resetAndClose}>
            Open Circle
          </Button>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet
      open={open}
      onClose={resetAndClose}
      title="Create a Circle"
      subtitle="Set the rhythm for how often everyone checks in."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="circle-name" className="block text-sm font-semibold text-[var(--text)]">
            Circle name
          </label>
          <input
            id="circle-name"
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lagos Day Ones"
            className="mt-1.5 min-h-[48px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm text-[var(--text)] placeholder:text-[var(--text-2)] focus:border-[var(--link)] focus:bg-[var(--card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          />
        </div>

        <div>
          <span className="block text-sm font-semibold text-[var(--text)]">Type</span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {CIRCLE_TYPES.map((t) => {
              const active = type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`min-h-[44px] rounded-2xl px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--primary)] text-white'
                      : 'border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                  }`}
                >
                  {CIRCLE_TYPE_LABELS[t]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-sm font-semibold text-[var(--text)]">Cycle</span>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CIRCLE_CYCLES.map((c) => {
              const active = cycle === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCycle(c)}
                  className={`min-h-[44px] rounded-2xl px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--primary)] text-white'
                      : 'border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                  }`}
                >
                  {CIRCLE_CYCLE_LABELS[c]}
                </button>
              );
            })}
          </div>
          {cycle === 'daily' ? (
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-2)]">
              A new Gee is assigned every morning and ends at midnight. One Gee per cycle is usually
              plenty.
            </p>
          ) : null}
        </div>

        <div>
          <span className="block text-sm font-semibold text-[var(--text)]">Gees per cycle</span>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((count) => {
              const active = geesPerCycle === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setGeesPerCycle(count)}
                  className={`min-h-[48px] rounded-2xl text-sm font-bold tabular-nums transition-colors ${
                    active
                      ? 'bg-[var(--primary)] text-white'
                      : 'border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-2)]">
            Each person reaches out to this many different people each cycle. For example, in a
            Circle of 4 people, 2 Gees each makes 8 connections. With a small group, start with 1 or
            2.
          </p>
        </div>

        <div>
          <span className="block text-sm font-semibold text-[var(--text)]">
            Accepted ways to connect
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {INTERACTION_TYPES.map((item) => {
              const active = acceptedTypes.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleAcceptedType(item)}
                  className={`min-h-[48px] rounded-2xl px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'border border-[var(--link)] bg-[var(--blue-tint-bg)] text-[var(--text)]'
                      : 'border border-[var(--border)] bg-[var(--card)] text-[var(--text-2)] hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  {INTERACTION_TYPE_LABELS[item]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-sm font-semibold text-[var(--text)]">Verification method</span>
          <div className="mt-2 space-y-2">
            {VERIFICATION_METHODS.map((method) => {
              const active = verificationMethod === method;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setVerificationMethod(method)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--link)] bg-[var(--blue-tint-bg)]'
                      : 'border-[var(--border)] bg-[var(--card)] hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--text)]">
                    {VERIFICATION_DESCRIPTIONS[method]}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <Button type="submit" fullWidth loading={saving} className="min-h-[50px]">
          {saving ? 'Creating Circle...' : 'Create a Circle'}
        </Button>
      </form>
    </BottomSheet>
  );
}

export function JoinCircleSheet({
  open,
  onClose,
  onJoined,
}: {
  open: boolean;
  onClose: () => void;
  onJoined: (circleId: string) => void;
}) {
  const {showError, showSuccess, showToast} = useToast();
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\s+/g, '').toUpperCase();
    if (!cleaned) {
      showError('Paste or enter an invite code.');
      return;
    }

    setJoining(true);
    const {data, error} = await callRpc<JoinCircleResult>('join_circle', {
      p_code: cleaned,
    });
    setJoining(false);

    if (error || !data?.circle_id) {
      showError(error || 'Could not join with that code.');
      return;
    }

    if (data.already_member) {
      showToast(`You're already in ${data.name || 'this circle'}.`, 'info');
    } else {
      showSuccess(`Welcome to ${data.name || 'the circle'}!`);
    }
    setCode('');
    onClose();
    onJoined(data.circle_id);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Join a Circle"
      subtitle="Enter the invite code a friend shared with you."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="invite-code-input" className="block text-sm font-semibold text-[var(--text)]">
            Invite code
          </label>
          <input
            id="invite-code-input"
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\s+/g, '').toUpperCase())}
            placeholder="e.g. ABCD2345"
            className="mt-1.5 min-h-[52px] w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-center font-mono text-lg font-bold tracking-[0.2em] text-[var(--text)] placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-[var(--text-2)] focus:border-[var(--link)] focus:bg-[var(--card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--link)]"
          />
        </div>

        <Button type="submit" fullWidth loading={joining} className="min-h-[50px]">
          {joining ? 'Joining...' : 'Join a Circle'}
        </Button>
      </form>
    </BottomSheet>
  );
}
