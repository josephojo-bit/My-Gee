import {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, UserPlus} from 'lucide-react';
import {useNavigate, useParams} from 'react-router-dom';
import {useToast} from '../components/Toast';
import {Button, Card} from '../components/UiPrimitives';
import {clearPendingInvite} from '../lib/inviteStorage';
import {callRpc} from '../lib/rpc';
import type {JoinCircleResult} from '../types/mygee';

export function JoinCircleScreen({onJoined}: {onJoined: () => Promise<void>}) {
  const {code: paramCode = ''} = useParams<{code?: string}>();
  const navigate = useNavigate();
  const {showError, showSuccess} = useToast();

  const [code, setCode] = useState(paramCode.replace(/\s+/g, '').toUpperCase());
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinedResult, setJoinedResult] = useState<{
    circleId: string;
    name: string;
    alreadyMember: boolean;
  } | null>(null);

  useEffect(() => {
    if (paramCode) {
      setCode(paramCode.replace(/\s+/g, '').toUpperCase());
    }
  }, [paramCode]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\s+/g, '').toUpperCase();
    if (!cleaned) {
      const msg = 'Enter an invite code to join.';
      setJoinError(msg);
      showError(msg);
      return;
    }

    setJoining(true);
    setJoinError(null);
    const {data, error} = await callRpc<JoinCircleResult>('join_circle', {
      p_code: cleaned,
    });
    setJoining(false);

    if (error || !data?.ok || !data.circle_id) {
      const msg = error || data?.error || 'Could not join with that invite code.';
      setJoinError(msg);
      showError(msg);
      return;
    }

    clearPendingInvite();
    setJoinedResult({
      circleId: data.circle_id,
      name: data.name || 'your Circle',
      alreadyMember: Boolean(data.already_member),
    });
    showSuccess(`You're in ${data.name || 'the Circle'}!`);
    await onJoined();
  };

  if (joinedResult) {
    return (
      <div className="mx-auto max-w-md py-6">
        <Card className="p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-stone-900">You&apos;re in!</h1>
          <p className="mt-1.5 text-base font-semibold text-teal-800">{joinedResult.name}</p>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            You&apos;ll get your first Gees when the next cycle starts.
          </p>

          <div className="mt-6 space-y-2.5">
            <Button
              fullWidth
              onClick={() => navigate(`/circles/${joinedResult.circleId}`, {replace: true})}
            >
              Open Circle
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => navigate('/circles', {replace: true})}
            >
              Back to Circles
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <Card className="p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
          <UserPlus className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-stone-900">Join a Circle</h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Enter the invite code shared with you to join the Circle.
        </p>

        <form onSubmit={handleJoin} className="mt-5 space-y-4">
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\s+/g, '').toUpperCase());
              setJoinError(null);
            }}
            placeholder="ABCD2345"
            aria-label="Invite code"
            className="min-h-[54px] w-full rounded-2xl border border-stone-300 bg-stone-50 px-4 text-center font-mono text-xl font-bold tracking-[0.22em] text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:bg-white focus:outline-none"
          />

          {joinError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-left text-xs font-medium text-stone-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{joinError}</span>
            </div>
          ) : null}

          <Button type="submit" fullWidth loading={joining} className="min-h-[50px]">
            {joining ? 'Joining Circle...' : 'Join a Circle'}
          </Button>

          <button
            type="button"
            onClick={() => {
              clearPendingInvite();
              navigate('/circles', {replace: true});
            }}
            className="min-h-[44px] w-full text-xs font-semibold text-stone-500 hover:text-stone-800"
          >
            Back to Circles
          </button>
        </form>
      </Card>
    </div>
  );
}
