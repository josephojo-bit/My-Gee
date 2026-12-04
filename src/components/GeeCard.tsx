import {Check, KeyRound} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {
  INTERACTION_TYPE_LABELS,
  formatCycleRange,
  formatShortDayMonth,
  getFriendlyGeeStatus,
} from '../lib/labels';
import type {GeeAssignment, InteractionType} from '../types/mygee';
import {Avatar, Button, Card, StatusChip} from './UiPrimitives';

interface GeeCardProps {
  gee: GeeAssignment;
  acceptedTypes?: InteractionType[];
  circleName?: string;
  onUpdated?: () => void;
}

export function GeeCard({gee, circleName}: GeeCardProps) {
  const navigate = useNavigate();
  const displayName = gee.other_name?.trim() || 'Circle member';
  const statusMeta = getFriendlyGeeStatus(gee.status);
  const isEarlierPendingIncoming =
    !gee.cycle_is_current &&
    gee.direction === 'incoming' &&
    gee.status === 'pending_confirmation';
  const cycleRange = isEarlierPendingIncoming && gee.cycle_end
    ? `From ${formatShortDayMonth(gee.cycle_end)}`
    : formatCycleRange(gee.cycle_start, gee.cycle_end, {isCurrent: gee.cycle_is_current});

  const canConnect =
    gee.direction === 'outgoing' &&
    (gee.status === 'assigned' || gee.status === 'in_progress');

  const canConfirm =
    gee.direction === 'incoming' &&
    gee.verification_method === 'recipient' &&
    gee.status === 'pending_confirmation';

  const canShowCode =
    gee.direction === 'incoming' &&
    gee.verification_method === 'code' &&
    (gee.status === 'assigned' || gee.status === 'in_progress');

  return (
    <Card className="flex flex-col justify-between gap-4">
      <div className="flex items-start gap-3.5">
        <Avatar name={displayName} avatarUrl={gee.other_avatar_url} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold text-[var(--text)]">{displayName}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusChip tone={statusMeta.tone}>{statusMeta.label}</StatusChip>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-2)]">
            {circleName ? <span>{circleName}</span> : null}
            {circleName && cycleRange ? <span aria-hidden="true">·</span> : null}
            {cycleRange ? <span className="tabular-nums">{cycleRange}</span> : null}
            {gee.interaction_type && gee.status === 'confirmed' ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{INTERACTION_TYPE_LABELS[gee.interaction_type]}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {canConnect ? (
        <Button fullWidth onClick={() => navigate(`/gee/${gee.assignment_id}`)}>
          Connect
        </Button>
      ) : null}

      {canConfirm ? (
        <Button fullWidth onClick={() => navigate(`/gee/${gee.assignment_id}/confirm`)}>
          <Check className="h-4 w-4" aria-hidden="true" />
          Confirm
        </Button>
      ) : null}

      {canShowCode ? (
        <Button
          variant="soft"
          fullWidth
          onClick={() => navigate(`/gee/${gee.assignment_id}/code`)}
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Show my Gee Code
        </Button>
      ) : null}
    </Card>
  );
}
