import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, Check} from 'lucide-react';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import {GeeSuccessView} from '../components/GeeSuccessView';
import {useToast} from '../components/Toast';
import {
  Avatar,
  Button,
  Card,
  ErrorState,
  LoadingState,
} from '../components/UiPrimitives';
import {callRpc} from '../lib/rpc';
import type {GeeAssignment, MyCircle} from '../types/mygee';

interface RouteState {
  gee?: GeeAssignment;
  circle?: MyCircle;
}

export function RecipientConfirmScreen({circles}: {circles: MyCircle[]}) {
  const {assignmentId = ''} = useParams<{assignmentId: string}>();
  const location = useLocation();
  const navigate = useNavigate();
  const {showError, showToast} = useToast();

  const routeState = (location.state as RouteState | null) ?? null;

  const [gee, setGee] = useState<GeeAssignment | null>(routeState?.gee ?? null);
  const [circle, setCircle] = useState<MyCircle | null>(routeState?.circle ?? null);
  const [loading, setLoading] = useState(!routeState?.gee || !routeState?.circle);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'confirm' | 'deny' | null>(null);
  const [confirmedSuccess, setConfirmedSuccess] = useState(false);
  const redirectedRef = useRef(false);

  const redirectNothingToConfirm = useCallback(() => {
    if (redirectedRef.current) return;
    redirectedRef.current = true;
    showToast('Nothing to confirm right now.', 'info');
    navigate('/', {replace: true});
  }, [navigate, showToast]);

  const loadAssignment = useCallback(async () => {
    if (!assignmentId) {
      redirectNothingToConfirm();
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

    let hadRpcError = false;
    for (const c of list) {
      const geesRes = await callRpc<GeeAssignment[]>('my_gees', {p_circle_id: c.circle_id});
      if (geesRes.error) {
        hadRpcError = true;
        continue;
      }
      if (Array.isArray(geesRes.data)) {
        const match = geesRes.data.find((g) => g.assignment_id === assignmentId);
        if (match) {
          if (match.direction !== 'incoming' || match.status !== 'pending_confirmation') {
            redirectNothingToConfirm();
            return;
          }
          setGee(match);
          setCircle(c);
          setLoading(false);
          return;
        }
      }
    }

    if (hadRpcError) {
      setLoadError('Could not load this confirmation request.');
      setLoading(false);
      return;
    }

    redirectNothingToConfirm();
  }, [assignmentId, circles, redirectNothingToConfirm]);

  useEffect(() => {
    if (!gee || !circle) {
      void loadAssignment();
    } else if (
      !confirmedSuccess &&
      (gee.direction !== 'incoming' || gee.status !== 'pending_confirmation')
    ) {
      redirectNothingToConfirm();
    }
  }, [circle, confirmedSuccess, gee, loadAssignment, redirectNothingToConfirm]);

  if (loading) {
    return <LoadingState message="Loading confirmation..." />;
  }

  if (loadError || !gee || !circle) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--link)] hover:opacity-80"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </button>
        <ErrorState message={loadError || 'Unable to load this request.'} onRetry={loadAssignment} />
      </div>
    );
  }

  const otherName = gee.other_name?.trim() || 'Your Gee';

  if (confirmedSuccess) {
    return (
      <GeeSuccessView
        circleId={circle.circle_id}
        otherName={otherName}
        direction="incoming"
      />
    );
  }

  const handleConfirm = async () => {
    if (busy) return;
    setBusy('confirm');
    const {error} = await callRpc('confirm_gee', {p_assignment_id: gee.assignment_id});
    setBusy(null);

    if (error) {
      showError(error);
      return;
    }

    setConfirmedSuccess(true);
  };

  const handleDeny = async () => {
    if (busy) return;
    setBusy('deny');
    const {error} = await callRpc('deny_gee', {p_assignment_id: gee.assignment_id});
    setBusy(null);

    if (error) {
      showError(error);
      return;
    }

    showToast(`Got it — we let ${otherName} know you haven't connected yet.`, 'info');
    navigate('/', {replace: true});
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[var(--link)] hover:opacity-80"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Home
      </button>

      <Card className="p-6 text-center">
        <div className="flex justify-center">
          <Avatar name={otherName} avatarUrl={gee.other_avatar_url} size="lg" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[var(--text)]">
          {otherName} says you two connected
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-2)]">{circle.name}</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            loading={busy === 'deny'}
            disabled={busy !== null}
            onClick={handleDeny}
          >
            Not yet
          </Button>
          <Button
            loading={busy === 'confirm'}
            disabled={busy !== null}
            onClick={handleConfirm}
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            Yes, confirm
          </Button>
        </div>
      </Card>
    </div>
  );
}
