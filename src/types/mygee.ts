export type CircleType = 'friends' | 'family' | 'church' | 'alumni' | 'work' | 'other';
export type CircleCycle = 'daily' | 'every_3_days' | 'weekly' | 'biweekly' | 'monthly';
export type InteractionType = 'call' | 'chat' | 'voice_video' | 'in_person';
export type VerificationMethod = 'self' | 'recipient' | 'code';
export type MemberRole = 'admin' | 'member';
export type MemberStatus = 'active' | 'paused';

export type GeeDirection = 'outgoing' | 'incoming';
export type GeeStatus =
  | 'assigned'
  | 'in_progress'
  | 'pending_confirmation'
  | 'confirmed'
  | 'missed';

export interface UserProfile {
  id: string;
  name: string | null;
  avatar_url: string | null;
  consent_shared_at: string | null;
}

export interface UserProfilePrivate {
  whatsapp_number: string;
  notify_reminders: boolean;
}

export interface MyCircle {
  circle_id: string;
  name: string;
  type: CircleType;
  cycle: CircleCycle;
  gees_per_cycle: number;
  accepted_types: InteractionType[];
  verification_method: VerificationMethod;
  my_role: MemberRole;
  my_status: MemberStatus;
  member_count: number;
  invite_code: string | null;
}

export interface CircleMember {
  user_id: string;
  name: string | null;
  avatar_url: string | null;
  role: MemberRole;
  status: MemberStatus;
  joined_at: string;
}

export interface GeeAssignment {
  direction: GeeDirection;
  assignment_id: string;
  other_user_id: string;
  other_name: string | null;
  other_avatar_url: string | null;
  other_whatsapp?: string | null;
  status: GeeStatus;
  interaction_type: InteractionType | null;
  verification_method: VerificationMethod;
  cycle_start: string;
  cycle_end: string;
  cycle_is_current: boolean;
}

export interface GeeCodeResponse {
  code: string;
  expires_at: string;
}

export interface VerifyGeeCodeResponse {
  ok: boolean;
  status?: GeeStatus;
  error?: string;
  locked?: boolean;
  expired?: boolean;
  attempts_left?: number;
}

export interface CircleDashboardMember {
  user_id: string;
  name: string | null;
  avatar_url: string | null;
  connected: number;
  assigned: number;
  label: string;
}

export type CircleDashboard =
  | {
      has_cycle: false;
      member_count: number;
    }
  | {
      has_cycle: true;
      cycle_start: string;
      cycle_end: string;
      connected: number;
      assigned: number;
      percent: number;
      members: CircleDashboardMember[];
    };

export interface ReminderItem {
  id: string;
  circle_id: string | null;
  assignment_id: string | null;
  kind: string;
  title: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface JoinCircleResult {
  ok: boolean;
  error?: string;
  circle_id?: string;
  name?: string;
  already_member?: boolean;
}

export interface LeaveCircleResult {
  ok: boolean;
  circle_deleted?: boolean;
  error?: string;
}

export interface StartCycleResult {
  ok: boolean;
  message?: string;
  error?: string;
}

export interface UpdateCircleResult {
  ok: boolean;
  applied?: boolean | string;
  message?: string;
  error?: string;
}

export type NotificationLevel = 'full' | 'essential' | 'off';

export interface NotificationSettings {
  level: NotificationLevel;
  push_subscribed: boolean;
  in_app_reminders: boolean;
}

export interface SendTestPushResult {
  ok?: boolean;
  message?: string;
  error?: string;
}

export type CircleReportPeriod = 'day' | 'week' | 'month' | 'year';

export type CircleReportMemberLabel =
  | 'on_track'
  | 'getting_going'
  | 'needs_check_in'
  | 'new'
  | 'paused';

export interface CircleReportTotals {
  assigned: number;
  confirmed: number;
  waiting: number;
  missed: number;
  rate_percent: number | null;
  cycles_counted: number;
  cycles_cut_short_excluded: number;
}

export interface CircleReportSeriesItem {
  bucket: string;
  label: string;
  assigned: number;
  confirmed: number;
  waiting: number;
  missed: number;
  rate_percent: number | null;
}

export interface CircleReportMethodItem {
  type: InteractionType | string;
  count: number;
}

export interface CircleReportMember {
  user_id: string;
  name: string | null;
  role: MemberRole | string;
  status: MemberStatus | string;
  assigned: number;
  confirmed: number;
  waiting: number;
  missed: number;
  rate_percent: number | null;
  missed_in_a_row: number;
  last_connected_at: string | null;
  label: CircleReportMemberLabel | string;
}

export interface CircleReportFollowUp {
  user_id: string;
  name: string | null;
  missed_in_a_row: number;
  last_connected_at: string | null;
}

export interface CircleReportData {
  circle_cycle?: CircleCycle;
  totals: CircleReportTotals;
  series: CircleReportSeriesItem[];
  methods: CircleReportMethodItem[];
  members: CircleReportMember[];
  follow_up: CircleReportFollowUp[];
  as_of: string;
}

