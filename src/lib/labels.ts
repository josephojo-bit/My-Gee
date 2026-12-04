import type {
  CircleCycle,
  CircleType,
  GeeStatus,
  InteractionType,
  VerificationMethod,
} from '../types/mygee';

export const CIRCLE_TYPE_LABELS: Record<CircleType, string> = {
  friends: 'Friends',
  family: 'Family',
  church: 'Church',
  alumni: 'Alumni',
  work: 'Work',
  other: 'Other',
};

export const CIRCLE_CYCLES: CircleCycle[] = [
  'daily',
  'every_3_days',
  'weekly',
  'biweekly',
  'monthly',
];

export const CIRCLE_CYCLE_LABELS: Record<CircleCycle, string> = {
  daily: 'Every day',
  every_3_days: 'Every 3 days',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  monthly: 'Every month',
};

export const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  call: 'Call',
  chat: 'Chat',
  voice_video: 'Voice or video message',
  in_person: 'In person',
};

export const INTERACTION_SHORT_LABELS: Record<InteractionType, string> = {
  call: 'Call',
  chat: 'Chat',
  voice_video: 'Voice/Video',
  in_person: 'In person',
};

export const VERIFICATION_LABELS: Record<VerificationMethod, string> = {
  self: 'Self-report',
  recipient: 'Recipient confirmation',
  code: 'Gee Code',
};

export const VERIFICATION_DESCRIPTIONS: Record<VerificationMethod, string> = {
  self: 'Self-report: tap to say you connected',
  recipient: 'Recipient confirmation: the other person confirms',
  code: 'Gee Code: the other person gives you a short code',
};

export function getLagosGreeting(firstName: string): string {
  try {
    const hourStr = new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      hour: 'numeric',
      hour12: false,
    }).format(new Date());
    const hour = Number.parseInt(hourStr, 10);
    const period =
      hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return `${period}, ${firstName}`;
  } catch {
    return `Hello, ${firstName}`;
  }
}

function parseCycleDate(iso: string): Date {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00Z`) : new Date(iso);
}

function toLagosYmd(iso: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);
}

export function isSameCycleDay(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): boolean {
  if (!startIso || !endIso) return false;
  if (startIso === endIso) return true;
  try {
    const startYmd = toLagosYmd(startIso);
    const endYmd = toLagosYmd(endIso);
    return Boolean(startYmd && endYmd && startYmd === endYmd);
  } catch {
    return false;
  }
}

export function getCycleDays(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): number | null {
  if (!startIso || !endIso) return null;
  try {
    const startYmd = toLagosYmd(startIso);
    const endYmd = toLagosYmd(endIso);
    if (!startYmd || !endYmd) return null;
    const [sy, sm, sd] = startYmd.split('-').map(Number);
    const [ey, em, ed] = endYmd.split('-').map(Number);
    if (!sy || !sm || !sd || !ey || !em || !ed) return null;
    const startUtc = Date.UTC(sy, sm - 1, sd);
    const endUtc = Date.UTC(ey, em - 1, ed);
    const days = Math.round((endUtc - startUtc) / 86_400_000) + 1;
    return days >= 1 ? days : null;
  } catch {
    return null;
  }
}

export function getRunningCycleLength(days: number): {
  label: string;
  matchingSetting: CircleCycle | null;
} {
  if (days === 1) return {label: 'Daily', matchingSetting: 'daily'};
  if (days === 3) return {label: 'Every 3 days', matchingSetting: 'every_3_days'};
  if (days === 7) return {label: 'Weekly', matchingSetting: 'weekly'};
  if (days === 14) return {label: 'Every 2 weeks', matchingSetting: 'biweekly'};
  if (days >= 28 && days <= 31) return {label: 'Monthly', matchingSetting: 'monthly'};
  return {label: `${days}-day cycle`, matchingSetting: null};
}

export function formatCycleDateSpan(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): string {
  if (!startIso || !endIso) return '';
  try {
    const days = getCycleDays(startIso, endIso);
    if (days === 1) {
      return 'Today, ends at midnight';
    }
    const start = parseCycleDate(startIso);
    const end = parseCycleDate(endIso);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return '';
    }
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: 'numeric',
      month: 'short',
    });
    return `${fmt.format(start)} to ${fmt.format(end)}`;
  } catch {
    return '';
  }
}

export function getRunningCycleDisplay(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  settingCycle: CircleCycle,
): {
  days: number;
  lengthLabel: string;
  dateLabel: string;
  matchesSetting: boolean;
  nextCycleLabel: string;
} | null {
  const days = getCycleDays(startIso, endIso);
  if (days === null) return null;
  const {label, matchingSetting} = getRunningCycleLength(days);
  const dateLabel = formatCycleDateSpan(startIso, endIso);
  if (!dateLabel) return null;
  return {
    days,
    lengthLabel: label,
    dateLabel,
    matchesSetting: matchingSetting === settingCycle,
    nextCycleLabel: CIRCLE_CYCLE_LABELS[settingCycle],
  };
}

export function formatCycleEndsLabel(endIso: string): string {
  try {
    const date = parseCycleDate(endIso);
    if (Number.isNaN(date.getTime())) return '';
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    }).format(date);
    return `This cycle ends ${formatted}`;
  } catch {
    return '';
  }
}

export function formatCycleHeaderDate(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): string {
  if (!endIso) return '';
  if (isSameCycleDay(startIso, endIso)) {
    return 'Today, ends at midnight';
  }
  return formatCycleEndsLabel(endIso);
}

export function getFriendlyGeeStatus(status: GeeStatus): {
  label: string;
  tone: 'not_started' | 'in_progress' | 'waiting' | 'connected' | 'missed';
} {
  switch (status) {
    case 'assigned':
      return {label: 'Not started', tone: 'not_started'};
    case 'in_progress':
      return {label: 'In progress', tone: 'in_progress'};
    case 'pending_confirmation':
      return {label: 'Waiting for confirmation', tone: 'waiting'};
    case 'confirmed':
      return {label: 'Connected', tone: 'connected'};
    case 'missed':
      return {label: 'This one slipped by, no worries', tone: 'missed'};
  }
}

export function formatGeeStatusText(status: GeeStatus, _direction: 'outgoing' | 'incoming'): string {
  return getFriendlyGeeStatus(status).label;
}

export function formatCycleRange(
  startIso: string,
  endIso: string,
  options?: {isCurrent?: boolean},
): string {
  if (!startIso || !endIso) return '';
  try {
    const start = parseCycleDate(startIso);
    const end = parseCycleDate(endIso);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return '';
    }
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: 'numeric',
      month: 'short',
    });
    if (isSameCycleDay(startIso, endIso)) {
      if (options?.isCurrent === false) {
        return fmt.format(end);
      }
      return 'Today, ends at midnight';
    }
    return `${fmt.format(start)} to ${fmt.format(end)}`;
  } catch {
    return '';
  }
}

export function isCycleEndTodayOrLater(cycleEnd: string | null | undefined): boolean {
  if (!cycleEnd) return false;
  try {
    const todayLagos = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Lagos',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    let cycleEndYmd: string;
    if (/^\d{4}-\d{2}-\d{2}$/.test(cycleEnd)) {
      cycleEndYmd = cycleEnd;
    } else {
      const parsed = new Date(cycleEnd);
      if (Number.isNaN(parsed.getTime())) return false;
      cycleEndYmd = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Lagos',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(parsed);
    }

    return cycleEndYmd >= todayLagos;
  } catch {
    return false;
  }
}

export function formatShortCycleEndDate(cycleEnd: string | null | undefined): string {
  if (!cycleEnd) return '';
  try {
    const date = parseCycleDate(cycleEnd);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    })
      .format(date)
      .replace(',', '');
  } catch {
    return '';
  }
}

export function formatShortDayMonth(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    const date = parseCycleDate(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: 'numeric',
      month: 'short',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatJoinedDate(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    const date = parseCycleDate(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Lagos',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatDateTimeShort(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat('en-NG', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}

export function formatRelativeTime(iso: string): string {
  try {
    const now = Date.now();
    const then = new Date(iso).getTime();
    const diffSec = Math.max(0, Math.floor((now - then) / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) {
      return `${diffMin} ${diffMin === 1 ? 'minute' : 'minutes'} ago`;
    }
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) {
      return `${diffHr} ${diffHr === 1 ? 'hour' : 'hours'} ago`;
    }
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay === 1) return 'Yesterday';
    if (diffDay < 7) return `${diffDay} days ago`;
    return new Intl.DateTimeFormat('en-NG', {month: 'short', day: 'numeric'}).format(
      new Date(iso),
    );
  } catch {
    return '';
  }
}
