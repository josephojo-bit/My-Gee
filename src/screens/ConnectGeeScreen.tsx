import {useCallback, useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  MessageCircle,
  Phone,
  Users,
  Video,
} from 'lucide-react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {GeeSuccessView} from '../components/GeeSuccessView';
import {useToast} from '../components/Toast';
import {
  Avatar,
  Button,
  Card,
  ErrorState,
  LoadingState,
} from '../components/UiPrimitives';
import {INTERACTION_TYPE_LABELS} from '../lib/labels';
import {buildPhoneLinks} from '../lib/phone';
import {callRpc} from '../lib/rpc';
import type {
  GeeAssignment,
  InteractionType,
  MyCircle,
  VerifyGeeCodeResponse,
} from '../types/mygee';

interface ConnectRouteState {
  gee?: GeeAssignment;
  circle?: MyCircle;
}

type FlowStage =
  | 'choose'
  | 'waiting_recipient'
  | 'recipient_not_yet'
  | 'enter_code'
  | 'success';

function getButtonIcon(type: InteractionType) {
  switch (type) {
    case 'call':
      return <Phone className="h-5 w-5" aria-hidden="true" />;
    case 'chat':
      return <MessageCircle className="h-5 w-5" aria-hidden="true" />;
    case 'voice_video':
      return <Video className="h-5 w-5" aria-hidden="true" />;
    case 'in_person':
      return <Users className="h-5 w-5" aria-hidden="true" />;
  }
}

export function ConnectGeeScreen({circles}: {circles: MyCircle[]}) {
  const {assignmentId = ''} = useParams<{assignmentId: string}>();
  const location = useLocation();
  const navigate = useNavigate();
  const {profile} = useAuth();
  const {showError} = useToast();

  const routeState = (location.state as ConnectRouteState | null) ?? null;

  // Phone number stays strictly in React component memory while screen is open
  const [gee, setGee] = useState<GeeAssignment | null>(routeState?.gee ?? null);
  const [circle, setCircle] = useState<MyCircle | null>(routeState?.circle ?? null);
  const [loading, setLoading] = useState(!routeState?.gee || !routeState?.circle);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [busyType, setBusyType] = useState<InteractionType | null>(null);
  const [selectedType, setSelectedType] = useState<InteractionType | null>(
    routeState?.gee?.interaction_type ?? null,
  );
  const [hasReachedOut, setHasReachedOut] = useState(
    routeState?.gee?.status === 'in_progress' ||
      routeState?.gee?.status === 'pending_confirmation',
  );
  const [inPersonNote, setInPersonNote] = useState(false);

  const [stage, setStage] = useState<FlowStage>(() => {
    if (routeState?.gee?.status === 'pending_confirmation') return 'waiting_recipient';
    if (routeState?.gee?.status === 'confirmed') return 'success';
    return 'choose';
  });

  const [completing, setCompleting] = useState(false);

  // 4-digit code boxes for 'code' verification
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [isExpired, setIsExpired] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const loadAssignment = useCallback(async () => {
    if (!assignmentId) {
      setLoadError('Assignment not found.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    let circleList = circles;
    if (circleList.length === 0) {
      const circlesRes = await callRpc<MyCircle[]>('list_my_circles');
      if (circlesRes.error) {
        setLoadError(circlesRes.error);
        setLoading(false);
        return;
      }
      circleList = Array.isArray(circlesRes.data) ? circlesRes.data : [];
    }

    for (const c of circleList) {
      const geesRes = await callRpc<GeeAssignment[]>('my_gees', {p_circle_id: c.circle_id});
      if (!geesRes.error && Array.isArray(geesRes.data)) {
        const match = geesRes.data.find((g) => g.assignment_id === assignmentId);
        if (match) {
          setGee(match);
          setCircle(c);
          setSelectedType((prev) => prev ?? match.interaction_type ?? c.accepted_types[0] ?? 'call');
          if (match.status === 'pending_confirmation') {
            setStage('waiting_recipient');
          } else if (match.status === 'confirmed') {
            setStage('success');
          } else if (match.status === 'in_progress') {
            setHasReachedOut(true);
          }
          setLoading(false);
          return;
        }
      }
    }

    setLoadError('Could not find this Gee assignment.');
    setLoading(false);
  }, [assignmentId, circles]);

  useEffect(() => {
    if (!gee || !circle) {
      void loadAssignment();
    }
  }, [circle, gee, loadAssignment]);

  // Detect when user returns to the app after opening WhatsApp or Phone dialer
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === 'visible' && selectedType) {
        setHasReachedOut(true);
      }
    };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('focus', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('focus', onReturn);
    };
  }, [selectedType]);

  // Poll my_gees every 10 seconds ONLY while waiting for recipient confirmation
  useEffect(() => {
    if (stage !== 'waiting_recipient' || !circle?.circle_id || !assignmentId) {
      return;
    }

    const intervalId = window.setInterval(async () => {
      const {data, error} = await callRpc<GeeAssignment[]>('my_gees', {
        p_circle_id: circle.circle_id,
      });
      if (error || !Array.isArray(data)) return;

      const latest = data.find((g) => g.assignment_id === assignmentId);
      if (!latest) return;

      setGee(latest);
      if (latest.status === 'confirmed') {
        setStage('success');
      } else if (latest.status === 'in_progress') {
        setStage('recipient_not_yet');
      }
    }, 10000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [assignmentId, circle?.circle_id, stage]);

  if (loading) {
    return <LoadingState message="Opening connection screen..." />;
  }

  if (loadError || !gee || !circle) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--mg-accent)] hover:text-[var(--mg-accent-hover)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </button>
        <ErrorState message={loadError || 'Unable to load this Gee.'} onRetry={loadAssignment} />
      </div>
    );
  }

  const otherName = gee.other_name?.trim() || 'your Gee';
  const myName = profile?.name?.trim() || 'me';
  const acceptedTypes: InteractionType[] =
    circle.accepted_types.length > 0
      ? circle.accepted_types
      : ['call', 'chat', 'voice_video', 'in_person'];

  if (stage === 'success') {
    return <GeeSuccessView circleId={circle.circle_id} otherName={otherName} direction="outgoing" />;
  }

  const prefilledMessage = `Hi ${otherName}, it's ${myName} from ${circle.name}. Thinking of you, how are you doing?`;
  const {whatsappUrl, telUrl} = buildPhoneLinks(gee.other_whatsapp, prefilledMessage);

  const launchExternalLink = (href: string, newTab: boolean) => {
    const link = document.createElement('a');
    link.href = href;
    if (newTab) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleTapConnectMethod = async (type: InteractionType) => {
    if (busyType !== null || completing) return;
    setBusyType(type);
    const {error} = await callRpc('start_gee', {
      p_assignment_id: gee.assignment_id,
      p_interaction_type: type,
    });
    setBusyType(null);

    if (error) {
      showError(error);
      return;
    }

    setSelectedType(type);
    setHasReachedOut(true);

    if (type === 'in_person') {
      setInPersonNote(true);
      return;
    }

    setInPersonNote(false);

    if (type === 'call') {
      if (!telUrl) {
        showError('Phone number is unavailable for this member.');
        return;
      }
      launchExternalLink(telUrl, false);
      return;
    }

    if (!whatsappUrl) {
      showError('WhatsApp number is unavailable for this member.');
      return;
    }
    launchExternalLink(whatsappUrl, true);
  };

  const handleYesConnected = async () => {
    if (completing || busyType !== null) return;

    if (gee.verification_method === 'code') {
      setStage('enter_code');
      window.setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 50);
      return;
    }

    const method = selectedType ?? acceptedTypes[0];
    setCompleting(true);
    const {data, error} = await callRpc<{ok?: boolean; status?: string}>('complete_gee', {
      p_assignment_id: gee.assignment_id,
      p_interaction_type: method,
    });
    setCompleting(false);

    if (error) {
      showError(error);
      return;
    }

    if (gee.verification_method === 'self' || data?.status === 'confirmed') {
      setStage('success');
    } else {
      setStage('waiting_recipient');
    }
  };

  const handleDigitChange = (index: number, rawValue: string) => {
    if (isLocked || completing) return;
    const cleaned = rawValue.replace(/\D/g, '');

    // Handle paste of full 4-digit code
    if (cleaned.length > 1) {
      const next = ['', '', '', ''];
      for (let i = 0; i < 4; i++) {
        next[i] = cleaned[i] ?? '';
      }
      setDigits(next);
      setCodeError(null);
      setIsExpired(false);
      const focusIdx = Math.min(3, cleaned.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    setCodeError(null);
    setIsExpired(false);

    if (cleaned && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (completing || isLocked) return;

    const code = digits.join('');
    if (code.length !== 4) {
      const msg = 'Enter all 4 numbers from your Gee.';
      setCodeError(msg);
      showError(msg);
      return;
    }

    setCompleting(true);
    setCodeError(null);
    setAttemptsLeft(null);
    setIsExpired(false);

    const {data, error} = await callRpc<VerifyGeeCodeResponse>('verify_gee_code', {
      p_assignment_id: gee.assignment_id,
      p_code: code,
    });
    setCompleting(false);

    if (error) {
      setCodeError(error);
      if (typeof data?.attempts_left === 'number') {
        setAttemptsLeft(data.attempts_left);
      }
      if (data?.locked) {
        setIsLocked(true);
      }
      if (data?.expired) {
        setIsExpired(true);
      }
      showError(error);
      return;
    }

    setStage('success');
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--mg-accent)] hover:text-[var(--mg-accent-hover)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Home
      </button>

      {stage === 'waiting_recipient' ? (
        <Card className="p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--mg-surface-amber)] text-[var(--mg-amber-text)]">
            <Clock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--mg-ink)]">
            Waiting for {otherName} to confirm
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--mg-muted)]">
            We sent a quick prompt to {otherName}. This screen updates automatically once they
            confirm.
          </p>
          <Button
            variant="secondary"
            fullWidth
            className="mt-6"
            onClick={() => navigate('/', {replace: true})}
          >
            Back to Home
          </Button>
        </Card>
      ) : null}

      {stage === 'recipient_not_yet' ? (
        <Card className="p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--mg-surface-amber)] text-[var(--mg-amber-text)]">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[var(--mg-ink)]">Not confirmed yet</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--mg-muted)]">
            It looks like {otherName} hasn&apos;t marked this yet. Try again when you&apos;ve
            connected.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => navigate('/', {replace: true})}>
              Back to Home
            </Button>
            <Button
              onClick={() => {
                setStage('choose');
                setHasReachedOut(true);
              }}
            >
              Try again
            </Button>
          </div>
        </Card>
      ) : null}

      {stage === 'enter_code' ? (
        <Card className="p-6 text-center">
          <div className="flex justify-center">
            <Avatar name={otherName} avatarUrl={gee.other_avatar_url} size="md" />
          </div>
          <h1 className="mt-3 text-xl font-bold text-[var(--mg-ink)]">
            Ask {otherName} for their Gee Code
          </h1>
          <p className="mt-1 text-sm text-[var(--mg-muted)]">
            Enter the 4-digit code they share with you.
          </p>

          <form onSubmit={handleVerifyCode} className="mt-6 space-y-4">
            <div className="grid grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  disabled={isLocked || completing}
                  value={digits[idx]}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                  aria-label={`Digit ${idx + 1}`}
                  className="h-16 w-full rounded-2xl border border-[var(--mg-border-strong)] bg-[var(--mg-surface-subtle)] text-center font-mono text-2xl font-bold text-[var(--mg-ink)] tabular-nums focus:border-[var(--mg-accent)] focus:bg-[var(--mg-surface)] focus:outline-none disabled:cursor-not-allowed disabled:opacity-45"
                />
              ))}
            </div>

            {codeError ? (
              <div
                role="alert"
                className="rounded-2xl border border-[var(--mg-border-amber)] bg-[var(--mg-surface-amber)] px-4 py-3 text-xs font-medium text-[var(--mg-ink)]"
              >
                <p>{codeError}</p>
                {attemptsLeft !== null ? (
                  <p className="mt-1 font-semibold text-[var(--mg-amber-text)] tabular-nums">
                    {attemptsLeft} {attemptsLeft === 1 ? 'try' : 'tries'} left
                  </p>
                ) : null}
                {isExpired ? (
                  <p className="mt-1 text-[var(--mg-muted)]">
                    Ask {otherName} to tap &ldquo;Get a new code&rdquo; and share the fresh code.
                  </p>
                ) : null}
              </div>
            ) : null}

            <Button
              type="submit"
              fullWidth
              loading={completing}
              disabled={isLocked || completing}
              className="min-h-[50px]"
            >
              Verify Gee Code
            </Button>

            <button
              type="button"
              disabled={completing}
              onClick={() => setStage('choose')}
              className="min-h-[44px] w-full text-xs font-semibold text-[var(--mg-muted)] hover:text-[var(--mg-ink)] disabled:opacity-45"
            >
              Back
            </button>
          </form>
        </Card>
      ) : null}

      {stage === 'choose' ? (
        <>
          <Card className="p-6 text-center">
            <div className="flex justify-center">
              <Avatar name={otherName} avatarUrl={gee.other_avatar_url} size="lg" />
            </div>
            <h1 className="mt-3 text-xl font-bold text-[var(--mg-ink)]">{otherName}</h1>
            <p className="mt-1 text-xs font-medium text-[var(--mg-muted)]">{circle.name}</p>

            <div className="mt-6 space-y-3">
              {acceptedTypes.map((type) => (
                <Button
                  key={type}
                  variant={type === 'chat' || type === 'call' ? 'primary' : 'soft'}
                  fullWidth
                  loading={busyType === type}
                  disabled={(busyType !== null && busyType !== type) || completing}
                  className="min-h-[54px] text-base"
                  onClick={() => handleTapConnectMethod(type)}
                >
                  {getButtonIcon(type)}
                  {INTERACTION_TYPE_LABELS[type]}
                </Button>
              ))}
            </div>

            {inPersonNote ? (
              <div className="mt-5 rounded-2xl border border-[var(--mg-border-teal)] bg-[var(--mg-surface-tint)] px-4 py-3 text-sm font-medium text-[var(--mg-ink)]">
                Enjoy meeting up! Come back here afterwards.
              </div>
            ) : null}
          </Card>

          {hasReachedOut ? (
            <Card className="space-y-4 p-5 text-center">
              <h2 className="text-base font-bold text-[var(--mg-ink)]">
                Did you connect with {otherName}?
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="secondary"
                  disabled={completing || busyType !== null}
                  onClick={() => navigate('/', {replace: true})}
                >
                  Not yet
                </Button>
                <Button
                  loading={completing}
                  disabled={completing || busyType !== null}
                  onClick={handleYesConnected}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Yes, we connected
                </Button>
              </div>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
