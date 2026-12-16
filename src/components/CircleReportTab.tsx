import {useCallback, useEffect, useRef, useState} from 'react';
import {BarChart3, CheckCircle2, Download, HeartHandshake} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusChip,
  type StatusTone,
} from './UiPrimitives';
import {formatDateTimeShort, formatJoinedDate} from '../lib/labels';
import {callRpc} from '../lib/rpc';
import type {
  CircleCycle,
  CircleReportData,
  CircleReportPeriod,
  CircleReportSeriesItem,
} from '../types/mygee';

const PERIOD_OPTIONS: Array<{value: CircleReportPeriod; label: string}> = [
  {value: 'day', label: 'Daily'},
  {value: 'week', label: 'Weekly'},
  {value: 'month', label: 'Monthly'},
  {value: 'year', label: 'Yearly'},
];

const METHOD_LABELS: Record<string, string> = {
  call: 'Call',
  chat: 'Chat',
  voice_video: 'Voice or video',
  in_person: 'In person',
};

const METHOD_COLORS: Record<string, string> = {
  call: 'var(--blue-fill)',
  chat: 'var(--green)',
  voice_video: 'var(--orange)',
  in_person: 'var(--link)',
};

function getMemberStatusMeta(rawLabel: string): {text: string; tone: StatusTone} {
  switch (rawLabel) {
    case 'on_track':
      return {text: 'On track', tone: 'connected'};
    case 'getting_going':
      return {text: 'Getting going', tone: 'in_progress'};
    case 'needs_check_in':
      return {text: 'Needs a check-in', tone: 'waiting'};
    case 'new':
      return {text: 'New', tone: 'not_started'};
    case 'paused':
      return {text: 'Paused', tone: 'not_started'};
    default:
      return {text: rawLabel || 'New', tone: 'not_started'};
  }
}

function formatAsOf(value: string): string {
  if (!value) return '-';
  const formatted = formatDateTimeShort(value);
  return formatted || value;
}

function formatLastConnected(value: string | null): string {
  if (!value) return 'not yet';
  const formatted = formatJoinedDate(value);
  return formatted || value;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function slugifyFileName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'circle';
}

function getDefaultReportPeriod(cycle?: CircleCycle | null): CircleReportPeriod {
  return cycle === 'daily' || cycle === 'every_3_days' ? 'day' : 'week';
}

interface SeriesTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    name?: string;
    value?: number | null;
    color?: string;
    payload?: CircleReportSeriesItem;
  }>;
  label?: string;
}

function SeriesTooltip({active, payload, label}: SeriesTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="min-w-[180px] rounded-2xl border border-[var(--border-strong)] bg-[var(--card)] px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-bold text-[var(--text)]">{row.label || label}</p>
      <div className="mt-2 space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--text-2)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{backgroundColor: 'var(--blue-fill)'}}
              aria-hidden="true"
            />
            Confirmed
          </span>
          <span className="font-semibold text-[var(--text)]">{row.confirmed}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--text-2)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{backgroundColor: 'var(--chart-waiting)'}}
              aria-hidden="true"
            />
            Waiting
          </span>
          <span className="font-semibold text-[var(--text)]">{row.waiting}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--text-2)]">
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{backgroundColor: 'var(--chart-missed)'}}
              aria-hidden="true"
            />
            Missed
          </span>
          <span className="font-semibold text-[var(--text)]">{row.missed}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-4 border-t border-[var(--border)] pt-1.5">
          <span className="flex items-center gap-1.5 text-[var(--text-2)]">
            <span
              className="inline-block h-0.5 w-3 rounded-full"
              style={{backgroundColor: 'var(--green)'}}
              aria-hidden="true"
            />
            Connection rate
          </span>
          <span className="font-bold text-[var(--text)]">
            {row.rate_percent === null || row.rate_percent === undefined
              ? '-'
              : `${row.rate_percent}%`}
          </span>
        </div>
      </div>
    </div>
  );
}

interface MethodsTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: {
      label: string;
      count: number;
      color: string;
    };
  }>;
}

function MethodsTooltip({active, payload}: MethodsTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--card)] px-3.5 py-2 text-xs shadow-lg">
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-2.5 w-2.5 rounded-sm"
          style={{backgroundColor: item.color}}
          aria-hidden="true"
        />
        <span className="font-semibold text-[var(--text)]">{item.label}:</span>
        <span className="font-bold tabular-nums text-[var(--text)]">
          {item.count} {item.count === 1 ? 'connection' : 'connections'}
        </span>
      </div>
    </div>
  );
}

export function CircleReportTab({
  circleId,
  circleName,
  circleCycle,
}: {
  circleId: string;
  circleName: string;
  circleCycle?: CircleCycle;
}) {
  const [period, setPeriod] = useState<CircleReportPeriod>(() =>
    getDefaultReportPeriod(circleCycle),
  );
  const [report, setReport] = useState<CircleReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const userSwitchedPeriodRef = useRef(false);

  useEffect(() => {
    userSwitchedPeriodRef.current = false;
    setPeriod(getDefaultReportPeriod(circleCycle));
  }, [circleId, circleCycle]);

  const loadReport = useCallback(async () => {
    if (!circleId) return;
    setLoading(true);
    setError(null);

    const {data, error: rpcErr} = await callRpc<CircleReportData>('circle_report', {
      p_circle_id: circleId,
      p_period: period,
      p_from: null,
      p_to: null,
    });

    setLoading(false);

    if (rpcErr) {
      setError(rpcErr);
      return;
    }

    setReport(data ?? null);
    if (data?.circle_cycle && !userSwitchedPeriodRef.current) {
      const preferred = getDefaultReportPeriod(data.circle_cycle);
      if (preferred !== period) {
        setPeriod(preferred);
      }
    }
  }, [circleId, period]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleDownloadCsv = () => {
    if (!report) return;

    const lines: string[] = [];

    lines.push('Members');
    lines.push(['Name', 'Done', 'Assigned', 'Waiting', 'Missed', 'Rate (%)', 'Status'].map(escapeCsvCell).join(','));
    for (const member of report.members) {
      const statusText = getMemberStatusMeta(member.label).text;
      lines.push(
        [
          member.name || 'Circle member',
          member.confirmed,
          member.assigned,
          member.waiting,
          member.missed,
          member.rate_percent === null || member.rate_percent === undefined
            ? '-'
            : `${member.rate_percent}%`,
          statusText,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }

    lines.push('');
    lines.push('Period series');
    lines.push(
      ['Period', 'Bucket', 'Assigned', 'Confirmed', 'Waiting', 'Missed', 'Rate (%)']
        .map(escapeCsvCell)
        .join(','),
    );
    for (const item of report.series) {
      lines.push(
        [
          item.label,
          item.bucket,
          item.assigned,
          item.confirmed,
          item.waiting,
          item.missed,
          item.rate_percent === null || item.rate_percent === undefined
            ? '-'
            : `${item.rate_percent}%`,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }

    const csvContent = lines.join('\r\n');
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slugifyFileName(circleName)}-report-${period}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const isEmptyReport =
    report !== null &&
    report.totals.cycles_counted === 0 &&
    report.series.length === 0;

  const methodsData = (report?.methods ?? []).map((m) => ({
    type: m.type,
    label: METHOD_LABELS[m.type] ?? m.type,
    count: m.count,
    color: METHOD_COLORS[m.type] ?? 'var(--blue-fill)',
  }));
  const hasMethodCounts = methodsData.some((m) => m.count > 0);

  return (
    <div className="space-y-5">
      {/* 1. Segmented period switch */}
      <div
        role="group"
        aria-label="Report time period"
        className="grid w-full grid-cols-4 gap-1 rounded-2xl bg-[var(--track)] p-1"
      >
        {PERIOD_OPTIONS.map((option) => {
          const active = period === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => {
                userSwitchedPeriodRef.current = true;
                setPeriod(option.value);
              }}
              className={`min-h-[44px] rounded-xl px-2 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? 'bg-[var(--primary)] text-white'
                  : 'text-[var(--text-2)] hover:text-[var(--text)]'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingState message="Loading Circle report..." />
      ) : error ? (
        <ErrorState
          title="Couldn't load the report"
          message={error}
          onRetry={loadReport}
        />
      ) : !report || isEmptyReport ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
          title="No cycles in this period yet"
          description="Once cycles run in this timeframe, connection trends and member check-ins will appear here."
        />
      ) : (
        <>
          {/* 2. Four summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4">
              <p className="text-xs font-semibold text-[var(--text-2)]">Connection rate</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                {report.totals.rate_percent === null || report.totals.rate_percent === undefined
                  ? '-'
                  : `${report.totals.rate_percent}%`}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--text-2)]">of settled Gees</p>
            </Card>

            <Card className="p-4">
              <p className="text-xs font-semibold text-[var(--text-2)]">Confirmed</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--blue-fill)] tabular-nums">
                {report.totals.confirmed}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs font-semibold text-[var(--text-2)]">Waiting</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                {report.totals.waiting}
              </p>
            </Card>

            <Card className="p-4">
              <p className="text-xs font-semibold text-[var(--text-2)]">Missed</p>
              <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--text-2)] tabular-nums">
                {report.totals.missed}
              </p>
            </Card>
          </div>

          {/* 3. Stacked bar + Connection rate line chart */}
          <Card className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">Connections over time</h2>
              <p className="mt-0.5 text-xs text-[var(--text-2)]">
                Confirmed, waiting, and missed Gees with the settled connection rate.
              </p>
            </div>

            {report.series.length === 0 ? (
              <p className="rounded-2xl bg-[var(--surface-subtle)] px-4 py-6 text-center text-xs text-[var(--text-2)]">
                No period breakdown available yet.
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={report.series}
                    margin={{top: 10, right: 6, left: -16, bottom: 4}}
                  >
                    <CartesianGrid
                      stroke="var(--border)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{fill: 'var(--text-2)', fontSize: 11}}
                      axisLine={{stroke: 'var(--border)'}}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      allowDecimals={false}
                      tick={{fill: 'var(--text-2)', fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{fill: 'var(--text-2)', fontSize: 11}}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<SeriesTooltip />} />
                    <Legend
                      wrapperStyle={{fontSize: '12px', paddingTop: '8px', color: 'var(--text-2)'}}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="confirmed"
                      name="Confirmed"
                      stackId="gees"
                      fill="var(--blue-fill)"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="waiting"
                      name="Waiting"
                      stackId="gees"
                      fill="var(--chart-waiting)"
                      radius={[0, 0, 0, 0]}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="missed"
                      name="Missed"
                      stackId="gees"
                      fill="var(--chart-missed)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="rate_percent"
                      name="Rate (%)"
                      stroke="var(--green)"
                      strokeWidth={2.5}
                      dot={{r: 3.5, fill: 'var(--green)', stroke: 'var(--card)', strokeWidth: 1.5}}
                      activeDot={{r: 5}}
                      connectNulls
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* 4. How people connected */}
          <Card className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">How people connected</h2>
              <p className="mt-0.5 text-xs text-[var(--text-2)]">
                Breakdown of completed Gees by connection type.
              </p>
            </div>

            {!hasMethodCounts ? (
              <p className="rounded-2xl bg-[var(--surface-subtle)] px-4 py-5 text-center text-xs text-[var(--text-2)]">
                No completed connection methods recorded in this period yet.
              </p>
            ) : (
              <>
                <div
                  className="w-full"
                  style={{height: Math.max(160, methodsData.length * 44 + 24)}}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={methodsData}
                      layout="vertical"
                      margin={{top: 4, right: 36, left: 8, bottom: 4}}
                    >
                      <CartesianGrid
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        tick={{fill: 'var(--text-2)', fontSize: 11}}
                        axisLine={{stroke: 'var(--border)'}}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={108}
                        tick={{fill: 'var(--text)', fontSize: 12, fontWeight: 600}}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{fill: 'var(--surface-subtle)', opacity: 0.6}}
                        content={<MethodsTooltip />}
                      />
                      <Bar dataKey="count" name="Connections" radius={[0, 8, 8, 0]} barSize={22}>
                        {methodsData.map((entry) => (
                          <Cell key={entry.type} fill={entry.color} />
                        ))}
                        <LabelList
                          dataKey="count"
                          position="right"
                          fill="var(--text)"
                          fontSize={12}
                          fontWeight={600}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-2)]">
                  {methodsData.map((item) => (
                    <span key={item.type} className="inline-flex items-center gap-1.5 tabular-nums">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm"
                        style={{backgroundColor: item.color}}
                        aria-hidden="true"
                      />
                      <span>{item.label}:</span>
                      <span className="font-semibold text-[var(--text)]">{item.count}</span>
                    </span>
                  ))}
                </div>
              </>
            )}
          </Card>

          {/* 5. People to check on */}
          <Card className="space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[var(--orange-tint-bg)] text-[var(--orange-text)]">
                <HeartHandshake className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text)]">People to check on</h2>
                <p className="mt-0.5 text-xs text-[var(--text-2)]">A kind message goes a long way.</p>
              </div>
            </div>

            {report.follow_up.length === 0 ? (
              <div className="flex items-center gap-2 rounded-2xl border border-[var(--green-tint-border)] bg-[var(--green-tint-bg)] px-4 py-3 text-xs font-semibold text-[var(--green-text)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Nobody else needs a check-in right now.</span>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)]">
                {report.follow_up.map((person) => {
                  const effectiveCycle = report.circle_cycle ?? circleCycle;
                  const isDailyCircle = effectiveCycle === 'daily';
                  const streakPhrase = isDailyCircle
                    ? `has not connected for ${person.missed_in_a_row} ${
                        person.missed_in_a_row === 1 ? 'day' : 'days'
                      }`
                    : `missed ${person.missed_in_a_row} ${
                        person.missed_in_a_row === 1 ? 'cycle' : 'cycles'
                      } in a row`;

                  return (
                    <div
                      key={person.user_id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <p className="text-sm font-semibold text-[var(--text)]">
                        {person.name || 'Circle member'}
                      </p>
                      <p className="text-xs text-[var(--text-2)] tabular-nums">
                        {streakPhrase} · last connected{' '}
                        {formatLastConnected(person.last_connected_at)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* 6. Members */}
          <Card className="overflow-hidden p-0">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-base font-bold text-[var(--text)]">
                Members ({report.members.length})
              </h2>
            </div>

            {report.members.length === 0 ? (
              <p className="px-5 py-5 text-xs text-[var(--text-2)]">No member data in this period.</p>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text-2)]">
                        <th scope="col" className="px-5 py-3">
                          Name
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Done
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Waiting
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Missed
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Rate
                        </th>
                        <th scope="col" className="px-5 py-3 text-right">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {report.members.map((member) => {
                        const statusMeta = getMemberStatusMeta(member.label);
                        return (
                          <tr key={member.user_id} className="hover:bg-[var(--surface-subtle)]/50">
                            <td className="px-5 py-3.5 font-semibold text-[var(--text)]">
                              {member.name || 'Circle member'}
                            </td>
                            <td className="px-3 py-3.5 text-xs font-medium text-[var(--text)] tabular-nums">
                              {member.confirmed} of {member.assigned}
                            </td>
                            <td className="px-3 py-3.5 text-xs text-[var(--text-2)] tabular-nums">
                              {member.waiting}
                            </td>
                            <td className="px-3 py-3.5 text-xs text-[var(--text-2)] tabular-nums">
                              {member.missed}
                            </td>
                            <td className="px-3 py-3.5 text-xs font-semibold text-[var(--text)] tabular-nums">
                              {member.rate_percent === null || member.rate_percent === undefined
                                ? '-'
                                : `${member.rate_percent}%`}
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <StatusChip tone={statusMeta.tone}>{statusMeta.text}</StatusChip>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="divide-y divide-[var(--border)] md:hidden">
                  {report.members.map((member) => {
                    const statusMeta = getMemberStatusMeta(member.label);
                    return (
                      <div key={member.user_id} className="space-y-2.5 px-5 py-4">
                        <div className="flex items-center justify-between gap-3">
                          <p className="min-w-0 truncate text-sm font-semibold text-[var(--text)]">
                            {member.name || 'Circle member'}
                          </p>
                          <StatusChip tone={statusMeta.tone}>{statusMeta.text}</StatusChip>
                        </div>
                        <div className="grid grid-cols-4 gap-2 rounded-2xl bg-[var(--surface-subtle)] px-3 py-2.5 text-center tabular-nums">
                          <div>
                            <p className="text-[11px] font-medium text-[var(--text-2)]">Done</p>
                            <p className="mt-0.5 text-xs font-semibold text-[var(--text)]">
                              {member.confirmed} of {member.assigned}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-medium text-[var(--text-2)]">Waiting</p>
                            <p className="mt-0.5 text-xs font-semibold text-[var(--text)]">
                              {member.waiting}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-medium text-[var(--text-2)]">Missed</p>
                            <p className="mt-0.5 text-xs font-semibold text-[var(--text)]">
                              {member.missed}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-medium text-[var(--text-2)]">Rate</p>
                            <p className="mt-0.5 text-xs font-semibold text-[var(--text)]">
                              {member.rate_percent === null || member.rate_percent === undefined
                                ? '-'
                                : `${member.rate_percent}%`}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>

          {/* 7 & 8. Bottom notes + Download CSV */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1 text-xs text-[var(--text-2)]">
              <p>Waiting Gees are not counted as missed</p>
              {report.totals.cycles_cut_short_excluded > 0 ? (
                <p>
                  {report.totals.cycles_cut_short_excluded}{' '}
                  {report.totals.cycles_cut_short_excluded === 1 ? 'cycle' : 'cycles'} that were
                  cut short {report.totals.cycles_cut_short_excluded === 1 ? 'is' : 'are'} not
                  counted
                </p>
              ) : null}
              <p>As of {formatAsOf(report.as_of)}</p>
            </div>

            <Button variant="secondary" onClick={handleDownloadCsv} className="min-h-[44px] shrink-0">
              <Download className="h-4 w-4" aria-hidden="true" />
              Download CSV
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
