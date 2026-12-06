import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Table as TableIcon } from 'lucide-react';
import { Button, Card, Badge } from '@/components/ui/Primitives';
import { downloadFile } from '@/lib/utils';

export interface RouteRadarDimension {
  dimension: string;
  primaryRoute: number;
  alternativeRoute: number;
}

const DEFAULT_RADAR_DATA: RouteRadarDimension[] = [
  { dimension: 'Documented lighting', primaryRoute: 88, alternativeRoute: 52 },
  { dimension: 'Step-free access', primaryRoute: 84, alternativeRoute: 58 },
  { dimension: 'Transit connectivity', primaryRoute: 94, alternativeRoute: 48 },
  { dimension: 'Help-point coverage', primaryRoute: 90, alternativeRoute: 44 },
  { dimension: 'Data freshness', primaryRoute: 86, alternativeRoute: 64 },
];

export function RouteComparisonRadar({
  data = DEFAULT_RADAR_DATA,
  primaryLabel = 'FC Road -> Deccan Spine',
  secondaryLabel = 'Law College Interior Link',
}: {
  data?: RouteRadarDimension[];
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const [showPrimary, setShowPrimary] = useState(true);
  const [showAlt, setShowAlt] = useState(true);
  const [dimensionFilter, setDimensionFilter] = useState<'all' | 'infrastructure' | 'support'>('all');
  const [tableView, setTableView] = useState(false);

  const filtered = useMemo(() => {
    if (dimensionFilter === 'infrastructure') {
      return data.filter((d) =>
        ['Documented lighting', 'Step-free access', 'Data freshness'].includes(d.dimension)
      );
    }
    if (dimensionFilter === 'support') {
      return data.filter((d) =>
        ['Transit connectivity', 'Help-point coverage', 'Data freshness'].includes(d.dimension)
      );
    }
    return data;
  }, [data, dimensionFilter]);

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-bold">Route Condition Radar</h3>
            <Badge tone="lavender">Advisory telemetry</Badge>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Compares documented lighting, accessibility, transit connectivity, help-point coverage &amp; freshness. Never a guaranteed safety probability.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant={dimensionFilter === 'all' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setDimensionFilter('all')}
          >
            All 5 axes
          </Button>
          <Button
            variant={dimensionFilter === 'infrastructure' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setDimensionFilter('infrastructure')}
          >
            Lighting &amp; Access
          </Button>
          <Button
            variant={dimensionFilter === 'support' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setDimensionFilter('support')}
          >
            Transit &amp; Help
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={tableView}
            onClick={() => setTableView((v) => !v)}
          >
            <TableIcon className="h-3.5 w-3.5" />
            <span>{tableView ? 'Chart' : 'Table'}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              downloadFile(
                'nirbhaya-route-radar.csv',
                [
                  ['Dimension', primaryLabel, secondaryLabel].join(','),
                  ...filtered.map((r) => `"${r.dimension}",${r.primaryRoute},${r.alternativeRoute}`),
                ].join('\n'),
                'text/csv'
              )
            }
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </Button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowPrimary((v) => !v)}
          className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
            showPrimary
              ? 'border-[#F655B5] bg-[#F655B5]/15 text-[#B41E78] dark:text-[#FF8FD2]'
              : 'border-[var(--border)] text-[var(--text-muted)] opacity-60'
          }`}
        >
          ● {primaryLabel}
        </button>
        <button
          type="button"
          onClick={() => setShowAlt((v) => !v)}
          className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer ${
            showAlt
              ? 'border-[#6A2CF5] bg-[#6A2CF5]/15 text-[#521ED1] dark:text-[#CDB9FC]'
              : 'border-[var(--border)] text-[var(--text-muted)] opacity-60'
          }`}
        >
          ● {secondaryLabel}
        </button>
      </div>

      {tableView ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                <th className="py-2 pr-4">Dimension</th>
                <th className="py-2 pr-4">{primaryLabel}</th>
                <th className="py-2">{secondaryLabel}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.dimension} className="border-b border-[var(--border)]">
                  <td className="py-2 pr-4 font-medium">{row.dimension}</td>
                  <td className="py-2 pr-4">{row.primaryRoute}/100</td>
                  <td className="py-2">{row.alternativeRoute}/100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={filtered} outerRadius="72%">
              <PolarGrid stroke="rgba(117, 101, 129, 0.25)" />
              <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
              <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
              {showPrimary && (
                <Radar
                  name={primaryLabel}
                  dataKey="primaryRoute"
                  stroke="#E6399B"
                  fill="#F655B5"
                  fillOpacity={0.28}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              )}
              {showAlt && (
                <Radar
                  name={secondaryLabel}
                  dataKey="alternativeRoute"
                  stroke="#6A2CF5"
                  fill="#6A2CF5"
                  fillOpacity={0.22}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              )}
              <Tooltip
                contentStyle={{
                  borderRadius: '16px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                }}
              />
              <Legend />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

const TELEMETRY_SERIES = [
  { date: 'Nov 18', reports: 4, verified: 3, resolved: 2, checkins: 18 },
  { date: 'Nov 20', reports: 7, verified: 6, resolved: 4, checkins: 24 },
  { date: 'Nov 22', reports: 5, verified: 5, resolved: 4, checkins: 31 },
  { date: 'Nov 24', reports: 9, verified: 8, resolved: 6, checkins: 29 },
  { date: 'Nov 26', reports: 6, verified: 6, resolved: 5, checkins: 35 },
  { date: 'Nov 28', reports: 11, verified: 9, resolved: 7, checkins: 42 },
  { date: 'Nov 30', reports: 8, verified: 8, resolved: 7, checkins: 46 },
  { date: 'Dec 01', reports: 12, verified: 10, resolved: 8, checkins: 51 },
];

export function CivicActivityAreaChart() {
  const [range, setRange] = useState<'all' | 'recent'>('all');
  const [showTable, setShowTable] = useState(false);
  const rows = range === 'recent' ? TELEMETRY_SERIES.slice(-4) : TELEMETRY_SERIES;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-bold">Community Check-Ins &amp; Civic Resolution</h3>
            <Badge tone="sage">Synthetic pilot series</Badge>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Interactive area &amp; brush telemetry showing verified reports, resolutions, and commuter check-ins.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button variant={range === 'all' ? 'primary' : 'outline'} size="sm" onClick={() => setRange('all')}>
            14 days
          </Button>
          <Button variant={range === 'recent' ? 'primary' : 'outline'} size="sm" onClick={() => setRange('recent')}>
            Last 7d
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowTable((v) => !v)}>
            <TableIcon className="h-3.5 w-3.5" />
            <span>{showTable ? 'Chart' : 'Table'}</span>
          </Button>
        </div>
      </div>

      {showTable ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                <th className="py-2">Date</th>
                <th className="py-2">Reports</th>
                <th className="py-2">Verified</th>
                <th className="py-2">Resolved</th>
                <th className="py-2">Check-ins</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.date} className="border-b border-[var(--border)]">
                  <td className="py-2">{r.date}</td>
                  <td className="py-2">{r.reports}</td>
                  <td className="py-2">{r.verified}</td>
                  <td className="py-2">{r.resolved}</td>
                  <td className="py-2">{r.checkins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4 h-72 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(117,101,129,0.2)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '16px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--surface)',
                  color: 'var(--text)',
                }}
              />
              <Legend />
              <Area type="monotone" dataKey="checkins" name="Timed Check-ins" stroke="#E6399B" fill="#F655B5" fillOpacity={0.32} isAnimationActive={false} />
              <Area type="monotone" dataKey="verified" name="Verified Observations" stroke="#2F7D65" fill="#57B697" fillOpacity={0.26} isAnimationActive={false} />
              <Area type="monotone" dataKey="resolved" name="Closed Cases" stroke="#6A2CF5" fill="#CDB9FC" fillOpacity={0.42} isAnimationActive={false} />
              <Brush dataKey="date" height={20} stroke="#6A2CF5" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

export function WardStackedBarChart({
  data,
}: {
  data?: Array<{ ward: string; lighting: number; footpath: number; transit: number }>;
}) {
  const rows = data ?? [
    { ward: 'Shivajinagar', lighting: 6, footpath: 4, transit: 4 },
    { ward: 'Kothrud', lighting: 4, footpath: 3, transit: 2 },
    { ward: 'Hinjawadi', lighting: 5, footpath: 2, transit: 4 },
    { ward: 'Hadapsar', lighting: 3, footpath: 3, transit: 2 },
    { ward: 'Viman Nagar', lighting: 4, footpath: 1, transit: 1 },
  ];
  return (
    <Card>
      <h3 className="font-display text-lg font-bold">Ward Issue Distribution (Stacked)</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Aggregated ward breakdown across Pune corridors.</p>
      <div className="mt-4 h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(117,101,129,0.2)" />
            <XAxis dataKey="ward" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="lighting" stackId="a" name="Streetlighting" fill="#E6399B" radius={[0, 0, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="footpath" stackId="a" name="Footpath / Access" fill="#2F7D65" isAnimationActive={false} />
            <Bar dataKey="transit" stackId="a" name="Transit / Underpass" fill="#6A2CF5" radius={[8, 8, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function StatusDonutChart({
  byStatus,
}: {
  byStatus?: Record<string, number>;
}) {
  const chartData = useMemo(() => {
    const src = byStatus ?? { submitted: 8, acknowledged: 12, in_progress: 9, resolved: 19 };
    return [
      { name: 'Submitted', value: src.submitted ?? 0, color: '#CDB9FC' },
      { name: 'Acknowledged', value: src.acknowledged ?? 0, color: '#6A2CF5' },
      { name: 'In Progress', value: src.in_progress ?? 0, color: '#F655B5' },
      { name: 'Resolved', value: src.resolved ?? 0, color: '#2F7D65' },
    ].filter((d) => d.value > 0);
  }, [byStatus]);

  return (
    <Card>
      <h3 className="font-display text-lg font-bold">Resolution Status Breakdown</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Independent civic lifecycle proportions.</p>
      <div className="mt-4 h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={52}
              outerRadius={86}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function CaseLifecycleFunnel({
  total = 48,
  reviewed = 41,
  confirmed = 35,
  assigned = 31,
  resolved = 28,
}: {
  total?: number;
  reviewed?: number;
  confirmed?: number;
  assigned?: number;
  resolved?: number;
}) {
  const stages = [
    { stage: '1. Submitted', count: total, color: '#CDB9FC' },
    { stage: '2. Moderator Reviewed', count: reviewed, color: '#9F7BFF' },
    { stage: '3. Community Confirmed', count: confirmed, color: '#F655B5' },
    { stage: '4. Ward Assigned', count: assigned, color: '#6A2CF5' },
    { stage: '5. Independently Closed', count: resolved, color: '#2F7D65' },
  ];
  return (
    <Card>
      <h3 className="font-display text-lg font-bold">Case Lifecycle Funnel</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">From resident submission to independent ward closure.</p>
      <div className="mt-4 space-y-2.5">
        {stages.map((s) => {
          const pct = total > 0 ? Math.round((s.count / total) * 100) : 0;
          return (
            <div key={s.stage}>
              <div className="flex justify-between text-xs font-semibold">
                <span>{s.stage}</span>
                <span>
                  {s.count} ({pct}%)
                </span>
              </div>
              <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: s.color }} />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function ContributionHeatmap() {
  const [selectedDay, setSelectedDay] = useState<{ day: string; count: number; detail: string } | null>(null);
  const cells = useMemo(() => {
    const details = [
      'Verified streetlight repair on FC Road',
      'Completed evening metro check-in',
      'Confirmed ramp accessibility at Shivajinagar',
      'Vouched for commute pod peer',
      'Posted community transit timing update',
    ];
    return Array.from({ length: 28 }, (_, idx) => {
      const count = [0, 1, 2, 0, 3, 2, 1, 4, 2, 0, 1, 3, 2, 1, 0, 2, 4, 3, 1, 2, 0, 3, 2, 1, 4, 2, 3, 2][idx];
      return {
        day: `Day ${idx + 1}`,
        count,
        detail: count === 0 ? 'No activity recorded' : details[idx % details.length],
      };
    });
  }, []);

  const colorFor = (count: number) => {
    if (count === 0) return 'bg-[var(--surface-elevated)]';
    if (count === 1) return 'bg-[#CDB9FC]';
    if (count === 2) return 'bg-[#F655B5]/70';
    if (count === 3) return 'bg-[#6A2CF5]';
    return 'bg-[#2F7D65]';
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold">Contribution Heatmap (28 Days)</h3>
          <p className="text-xs text-[var(--text-muted)]">Click any cell to inspect civic verifications, vouches &amp; check-ins.</p>
        </div>
        <Badge tone="magenta">Karma builder</Badge>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-2" role="grid" aria-label="28-day contribution heatmap">
        {cells.map((cell) => (
          <button
            key={cell.day}
            type="button"
            title={`${cell.day}: ${cell.count} contribution(s)`}
            onClick={() => setSelectedDay(cell)}
            className={`h-8 rounded-lg border border-[var(--border)] transition hover:scale-105 cursor-pointer ${colorFor(
              cell.count
            )}`}
            aria-label={`${cell.day}: ${cell.count} contributions`}
          />
        ))}
      </div>
      {selectedDay && (
        <p className="mt-3 rounded-xl bg-[var(--surface-elevated)] px-3 py-2 text-xs text-[var(--text-secondary)]">
          <strong>{selectedDay.day}</strong> · {selectedDay.count} contributions — {selectedDay.detail}
        </p>
      )}
    </Card>
  );
}

export function JourneyTimelineLineChart() {
  const points = [
    { minute: '0m', battery: 78, accuracy: 92 },
    { minute: '5m', battery: 76, accuracy: 90 },
    { minute: '10m', battery: 74, accuracy: 88 },
    { minute: '15m', battery: 72, accuracy: 95 },
    { minute: '20m', battery: 71, accuracy: 93 },
  ];
  return (
    <Card>
      <h3 className="font-display text-lg font-bold">Journey Continuity &amp; Signal Trend</h3>
      <p className="mt-1 text-xs text-[var(--text-muted)]">Battery level (%) &amp; GPS confidence index across recent heartbeats.</p>
      <div className="mt-4 h-56 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(117,101,129,0.2)" />
            <XAxis dataKey="minute" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="battery" name="Battery %" stroke="#B94E77" strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
            <Line type="monotone" dataKey="accuracy" name="Signal Confidence" stroke="#528573" strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function NearbyEvidenceRadar({ data, loading, unavailable }: {
  data: Array<{ label: string; count: number }>;
  loading: boolean;
  unavailable: boolean;
}) {
  const hasEvidence = data.some(({ count }) => count > 0);

  return (
    <Card className="min-w-0">
      <h3 className="text-lg font-semibold">Route Condition Radar</h3>
      <p className="mt-1 text-sm text-[var(--text-muted)]">Counts of available map evidence within 5 km. Zero records indicate limited coverage. These counts do not predict safety.</p>
      {loading && <p role="status" className="mt-3 text-sm">Loading nearby observations…</p>}
      {unavailable && <p role="status" className="mt-3 text-sm">Nearby evidence is unavailable.</p>}
      {!loading && !unavailable && !hasEvidence && <p role="status" className="mt-3 text-sm">No mapped conditions available here.</p>}
      {hasEvidence && (
        <>
          <div aria-hidden="true" className="mt-3 h-64 min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={data} outerRadius="64%">
                <PolarGrid stroke="var(--border-strong)" />
                <PolarAngleAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
                <PolarRadiusAxis allowDecimals={false} domain={[0, 'auto']} tick={{ fill: 'var(--text-muted)' }} />
                <Radar dataKey="count" stroke="#6A2CF5" fill="#9f7bff" fillOpacity={0.45} isAnimationActive={false} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {data.map(({ label, count }) => (
              <div key={label} className="flex justify-between gap-1.5 rounded-lg bg-[var(--surface-soft)] p-2">
                <dt>{label}</dt><dd className="font-semibold">{count}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Card>
  );
}

export function EvaluationEvidenceCharts({
  features,
  evaluation,
}: {
  features: Array<Record<string, unknown>>;
  evaluation?: Record<string, unknown>;
}) {
  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of features) {
      const key = String(item.status ?? 'unknown');
      counts[key] = (counts[key] ?? 0) + 1;
    }
    const palette: Record<string, string> = {
      verified: '#2F7D65',
      implemented: '#6A2CF5',
      sandbox: '#F655B5',
      partial: '#9F7BFF',
      blocked_configuration: '#D97706',
      approval_required: '#8B5CF6',
      planned: '#64748B',
    };
    return Object.entries(counts).map(([status, count]) => ({
      name: status.replaceAll('_', ' '),
      count,
      fill: palette[status] ?? '#6A2CF5',
    }));
  }, [features]);

  const moduleData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of features) {
      const key = String(item.module ?? 'Other');
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return Object.entries(counts).map(([module, count]) => ({
      module,
      count,
    }));
  }, [features]);

  const suiteData = useMemo(() => {
    const results = (evaluation?.results ?? {}) as Record<string, Record<string, unknown> | undefined>;
    return [
      { suite: 'Jest API/Unit', passed: Number(results.jest?.passed ?? 0), failed: Number(results.jest?.failed ?? 0) },
      { suite: 'Playwright E2E', passed: Number(results.browser?.passed ?? 0), failed: Number(results.browser?.failed ?? 0) },
      { suite: 'Firebase Rules', passed: Number(results.firebasePolicies?.passed ?? 0), failed: Number(results.firebasePolicies?.failed ?? 0) },
    ];
  }, [evaluation]);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="min-w-0">
        <h3 className="font-display text-base font-bold">Capabilities by Status</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">Derived live from FEATURES.json ({features.length} entries).</p>
        <div className="mt-3 h-56 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusData} layout="vertical" margin={{ left: 16, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
              <Tooltip />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="min-w-0">
        <h3 className="font-display text-base font-bold">Capabilities by Module</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">Distribution across Civic, AI, Journey, Privacy &amp; Ops.</p>
        <div className="mt-3 h-56 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={moduleData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="module" tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <Tooltip />
              <Bar dataKey="count" fill="#6A2CF5" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="min-w-0">
        <h3 className="font-display text-base font-bold">Recorded Automated Checks</h3>
        <p className="mt-1 text-xs text-[var(--text-muted)]">Source counts loaded from EVALUATION.json (Gemini live run separated).</p>
        <div className="mt-3 h-56 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={suiteData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="suite" tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="passed" name="Passed" fill="#2F7D65" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="failed" name="Failed" fill="#C62846" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
