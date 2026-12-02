import {useCallback, useEffect, useState} from 'react';
import {ArrowLeft, KeyRound, RefreshCw} from 'lucide-react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {useToast} from '../components/Toast';
import {
  Avatar,
  Button,
  Card,
  ErrorState,
  LoadingState,
} from '../components/UiPrimitives';
import {callRpc} from '../lib/rpc';
import type {GeeAssignment, GeeCodeResponse, MyCircle} from '../types/mygee';

interface RouteState {
  gee?: GeeAssignment;
  circle?: MyCircle;
}

export function RecipientCodeScreen({circles}: {circles: MyCircle[]}) {
  const {assignmentId = ''} = useParams<{assignmentId: string}>();
  const location = useLocation();
  const navigate = useNavigate();
  const {showError} = useToast();

  const routeState = (location.state as RouteState | null) ?? null;

  const [gee, setGee] = useState<GeeAssignment | null>(routeState?.gee ?? null);
  const [circle, setCircle] = useState<MyCircle | null>(routeState?.circle ?? null);
  const [loading, setLoading] = useState(!routeState?.gee || !routeState?.circle);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [codeData, setCodeData] = useState<GeeCodeResponse | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const loadAssignment = useCallback(async () => {
    if (!assignmentId) {
      setLoadError('Assignment not found.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);

    let list = circles;
    if (list.length === 0) {
      const circlesRes = await callRpc<MyCircle[]>('list_my_circles');
      if (circlesRes.error) {
        setLoadError(circlesRes.error);
        setLoading(false);
        return;
      }
      list = Array.isArray(circlesRes.data) ? circlesRes.data : [];
    }

    for (const c of list) {
      const geesRes = await callRpc<GeeAssignment[]>('my_gees', {p_circle_id: c.circle_id});
      if (!geesRes.error && Array.isArray(geesRes.data)) {
        const match = geesRes.data.find((g) => g.assignment_id === assignmentId);
        if (match) {
          setGee(match);
          setCircle(c);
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

  useEffect(() => {
    if (!codeData?.expires_at) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(codeData.expires_at).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [codeData?.expires_at]);

  if (loading) {
    return <LoadingState message="Loading Gee Code screen..." />;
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
        <ErrorState message={loadError || 'Unable to load this screen.'} onRetry={loadAssignment} />
      </div>
    );
  }

  const otherName = gee.other_name?.trim() || 'your Gee';

  const handleFetchCode = async () => {
    if (codeBusy) return;
    setCodeBusy(true);
    setCodeError(null);
    const {data, error} = await callRpc<GeeCodeResponse>('get_gee_code', {
      p_assignment_id: gee.assignment_id,
    });
    setCodeBusy(false);

    if (error || !data?.code) {
      const msg = error || 'Could not generate a Gee Code right now.';
      setCodeError(msg);
      showError(msg);
      return;
    }

    setCodeData(data);
  };

  const minutesLeft = Math.floor(secondsLeft / 60);
  const remSeconds = secondsLeft % 60;
  const countdownText = `${minutesLeft}:${String(remSeconds).padStart(2, '0')}`;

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

      <Card className="p-6 text-center">
        <div className="flex justify-center">
          <Avatar name={otherName} avatarUrl={gee.other_avatar_url} size="lg" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[var(--mg-ink)]">
          Your Gee Code for {otherName}
        </h1>
        <p className="mt-1 text-xs font-medium text-[var(--mg-muted)]">{circle.name}</p>

        {codeData ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-3xl border border-[var(--mg-border-teal)] bg-[var(--mg-surface-tint)] px-4 py-6">
              <p className="font-mono text-5xl font-bold tracking-[0.28em] text-[var(--mg-ink)] tabular-nums">
                {codeData.code}
              </p>
              <p className="mt-3 text-xs font-semibold text-[var(--mg-amber-text)] tabular-nums">
                {secondsLeft > 0
                  ? `Expires in ${countdownText}`
                  : 'This code has expired — get a new code'}
              </p>
            </div>

            <Button
              variant="secondary"
              fullWidth
              loading={codeBusy}
              disabled={codeBusy}
              onClick={handleFetchCode}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Get a new code
            </Button>
          </div>
        ) : (
          <div className="mt-6">
            <Button
              fullWidth
              loading={codeBusy}
              disabled={codeBusy}
              className="min-h-[52px]"
              onClick={handleFetchCode}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Show code
            </Button>
          </div>
        )}

        {codeError ? (
          <p className="mt-3 text-xs font-medium text-[var(--mg-amber-text)]">{codeError}</p>
        ) : null}

        <p className="mt-5 text-xs leading-relaxed text-[var(--mg-muted)]">
          Only share this code once you have really connected.
        </p>
      </Card>
    </div>
  );
}
