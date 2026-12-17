import { useState, useEffect, useCallback } from 'react';
import { useSavior } from '../context/SaviorContext';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal } from '../components/CentralDataGrid';

const API_BASE = '/api/v3';

function fapiHeaders(token: string | null, extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    'x-fapi-interaction-id':
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}`,
    ...extra,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

interface FapiEnvelope<T = any> {
  ok: boolean;
  data: T | null;
  error: { status: number; code: string; error: string } | null;
  meta: { apiVersion: string; interactionId: string; service: string; timestamp: string };
}

async function apiFetch<T>(path: string, token: string | null, opts: RequestInit = {}): Promise<{
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: fapiHeaders(token, opts.headers as Record<string, string>),
  });
  let envelope: FapiEnvelope<T> = {
    ok: res.ok,
    data: null,
    error: null,
    meta: { apiVersion: '', interactionId: '', service: '', timestamp: '' },
  };
  try {
    envelope = (await res.json()) as FapiEnvelope<T>;
  } catch {}
  return {
    ok: envelope.ok,
    status: res.status,
    data: envelope.data,
    error: envelope.error ? envelope.error.error : null,
  };
}

interface KpiMetric {
  id: string;
  code: string;
  name: string;
  description: string;
  formula: string;
  targetType: string;
  unit: string;
  isActive: boolean;
  tenantId: string;
  createdId: string;
  updatedId: string;
  createdDate: string;
  updatedDate: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

interface KpiTarget {
  id: string;
  metricId: string;
  period: string;
  targetValue: number;
  actualValue: number;
  tenantId: string;
  createdId: string;
  createdDate: string;
}

interface KpiResult {
  id: string;
  metricId: string;
  period: string;
  achievedValue: number;
  targetValue: number;
  achievementPercent: number;
  status: string;
  tenantId: string;
  createdId: string;
  createdDate: string;
}

const KPI_STATUSES = [
  { value: 'on_track', label: 'On Track', color: 'text-success' },
  { value: 'at_risk', label: 'At Risk', color: 'text-warning' },
  { value: 'off_track', label: 'Off Track', color: 'text-error' },
  { value: 'achieved', label: 'Achieved', color: 'text-primary' },
  { value: 'not_started', label: 'Not Started', color: 'text-on-surface-variant' },
];

export function KpiPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [metrics, setMetrics] = useState<KpiMetric[]>([]);
  const [targets, setTargets] = useState<KpiTarget[]>([]);
  const [results, setResults] = useState<KpiResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'metrics' | 'targets' | 'results'>('metrics');
  const [selectedMetric, setSelectedMetric] = useState<KpiMetric | null>(null);
  const [targetMetric, setTargetMetric] = useState<KpiMetric | null>(null);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [addMetricOpen, setAddMetricOpen] = useState(false);
  const [addMetricSaving, setAddMetricSaving] = useState(false);
  const [metricDraft, setMetricDraft] = useState({
    code: '', name: '', description: '', formula: '', targetType: '', unit: '', isActive: true
  });

  const loadMetrics = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const { ok, data, error } = await apiFetch<{ metrics: KpiMetric[]; count: number }>(
        '/kpi/metrics?includeInactive=false', authToken
      );
      if (ok && data?.metrics) {
        setMetrics(data.metrics);
      } else {
        setBanner({ kind: 'err', text: error || 'Failed to load KPI metrics.' });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading KPI metrics.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  const loadTargets = useCallback(async (metricIdOverride?: string) => {
    const id = metricIdOverride ?? targetMetric?.id ?? selectedMetric?.id;
    if (!authToken || !id) return;
    try {
      const { ok, data, error } = await apiFetch<{ targets: KpiTarget[]; count: number }>(
        `/kpi/targets?metricId=${encodeURIComponent(id)}`, authToken
      );
      if (ok && data?.targets) {
        setTargets(data.targets);
      } else {
        setBanner({ kind: 'err', text: error || 'Failed to load KPI targets.' });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading KPI targets.' });
    }
  }, [authToken, targetMetric, selectedMetric]);

  const loadResults = useCallback(async () => {
    if (!authToken) return;
    try {
      const { ok, data, error } = await apiFetch<{ results: KpiResult[]; count: number }>(
        '/kpi/results', authToken
      );
      if (ok && data?.results) {
        setResults(data.results);
      } else {
        setBanner({ kind: 'err', text: error || 'Failed to load KPI results.' });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading KPI results.' });
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) {
      void loadMetrics();
      void loadResults();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const handleCreateMetric = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setAddMetricSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`${API_BASE}/kpi/metrics`, {
        method: 'POST',
        headers: fapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: metricDraft.code.trim().toLowerCase(),
          name: metricDraft.name.trim(),
          description: metricDraft.description.trim(),
          formula: metricDraft.formula.trim(),
          targetType: metricDraft.targetType.trim(),
          unit: metricDraft.unit.trim(),
          isActive: metricDraft.isActive
        })
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setAddMetricOpen(false);
        setBanner({ kind: 'ok', text: 'KPI metric created successfully.' });
        void loadMetrics();
      } else {
        setBanner({ kind: 'err', text: data?.error?.error || `Failed to create metric (HTTP ${res.status}).` });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error creating metric.' });
    } finally {
      setAddMetricSaving(false);
    }
  };

  const handleDeleteMetric = async (id: string) => {
    if (!authToken) return;
    if (!window.confirm('Are you sure you want to delete this KPI metric?')) return;
    try {
      const res = await fetch(`${API_BASE}/kpi/metrics/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: fapiHeaders(authToken)
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setBanner({ kind: 'ok', text: 'KPI metric deleted successfully.' });
        void loadMetrics();
      } else {
        setBanner({ kind: 'err', text: data?.error?.error || `Failed to delete metric (HTTP ${res.status}).` });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error deleting metric.' });
    }
  };

  const activeMetricsCount = metrics.filter((m) => m.isActive).length;
  const onTrackOrAchievedCount = results.filter(
    (r) => r.status === 'achieved' || r.status === 'on_track'
  ).length;
  const avgAchievement =
    results.length > 0
      ? Math.round(
          results.reduce((sum, r) => sum + Number(r.achievementPercent || 0), 0) / results.length
        )
      : null;

  const statusColor = (status: string) => {
    const found = KPI_STATUSES.find((s) => s.value === status);
    return found ? found.color : 'text-on-surface-variant';
  };

  const statusBarColor = (status: string) => {
    if (status === 'achieved') return 'bg-primary';
    if (status === 'on_track') return 'bg-success';
    if (status === 'at_risk') return 'bg-warning';
    if (status === 'off_track') return 'bg-error';
    return 'bg-outline';
  };

  const statusLabel = (status: string) => {
    const found = KPI_STATUSES.find((s) => s.value === status);
    return found ? found.label : status;
  };

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">HR Access Only</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            KPI Management requires TenantAdmin, Admin or Approver privileges.
          </p>
          <button
            onClick={() => void logout()}
            className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-tertiary">HRMS · KPI MANAGEMENT</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Key Performance Indicators
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Define KPI metrics, set targets by period, and record achievement results.
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-md whitespace-nowrap hover:border-primary hover:text-primary transition-colors"
        >
          <span>Back to Admin Home</span>
        </Link>
      </div>

      {banner && (
        <div
          role="status"
          className={`p-3 rounded-md border font-body text-body-md mb-gutter-md flex items-center gap-2 ${
            banner.kind === 'ok'
              ? 'bg-secondary-container text-on-secondary-container border-primary'
              : 'bg-error-container text-on-error-container border-error'
          }`}
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            {banner.kind === 'ok' ? 'check_circle' : 'error'}
          </span>
          {banner.text}
        </div>
      )}

      {/* Executive KPI Overview Strip (Data-Driven from Live Metrics & Results) */}
      <div className="mb-gutter-lg border border-outline-variant rounded-xl bg-surface-container-lowest overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant">
          <div className="p-gutter-lg flex flex-col gap-1">
            <span className="font-mono text-mono-xs text-on-surface-variant uppercase">
              Active KPIs
            </span>
            <span className="font-headline text-headline-md text-primary tabular-nums">
              {activeMetricsCount} / {metrics.length}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Configured organizational metrics
            </span>
          </div>
          <div className="p-gutter-lg flex flex-col gap-1">
            <span className="font-mono text-mono-xs text-on-surface-variant uppercase">
              Evaluated Periods
            </span>
            <span className="font-headline text-headline-md text-on-surface tabular-nums">
              {results.length}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Recorded KPI result entries
            </span>
          </div>
          <div className="p-gutter-lg flex flex-col gap-1">
            <span className="font-mono text-mono-xs text-on-surface-variant uppercase">
              Mean Achievement
            </span>
            <span className="font-headline text-headline-md text-primary tabular-nums">
              {avgAchievement !== null ? `${avgAchievement}%` : '—'}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              {avgAchievement !== null ? 'Across all logged evaluations' : 'Awaiting logged results'}
            </span>
          </div>
          <div className="p-gutter-lg flex flex-col gap-1">
            <span className="font-mono text-mono-xs text-on-surface-variant uppercase">
              On Track &amp; Achieved
            </span>
            <span className="font-headline text-headline-md text-success tabular-nums">
              {onTrackOrAchievedCount}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">
              Meeting or exceeding period target
            </span>
          </div>
        </div>

        {results.length > 0 && (
          <div className="border-t border-outline-variant bg-surface-container-low px-gutter-lg py-gutter-md flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-on-surface">
                Attainment Distribution ({results.length} Results)
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-mono-xs text-on-surface-variant tabular-nums">
                {KPI_STATUSES.filter((s) => results.some((r) => r.status === s.value)).map((s) => {
                  const count = results.filter((r) => r.status === s.value).length;
                  return (
                    <span key={s.value} className={s.color}>
                      {s.label}: {count}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full overflow-hidden bg-surface-container-highest flex">
              {KPI_STATUSES.map((s) => {
                const count = results.filter((r) => r.status === s.value).length;
                if (count === 0) return null;
                const widthPct = (count / results.length) * 100;
                return (
                  <div
                    key={s.value}
                    style={{ width: `${widthPct}%` }}
                    className={`${statusBarColor(s.value)} h-full transition-all`}
                    title={`${s.label}: ${count}`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 mb-gutter-lg border-b border-outline-variant">
        {[
          { key: 'metrics' as const, label: 'Metrics' },
          { key: 'targets' as const, label: 'Targets' },
          { key: 'results' as const, label: 'Results' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 rounded-lg font-label text-label-md transition-colors border-b-2 ${
              activeTab === tab.key
                ? 'border-primary text-primary bg-primary/10'
                : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Metrics Tab */}
      {activeTab === 'metrics' && (
        <>
          <CentralDataGrid<KpiMetric>
            title="KPI Metrics"
            subtitle={`${metrics.length} metric${metrics.length === 1 ? '' : 's'} defined`}
            icon="track_changes"
            columns={[
              {
                key: 'code',
                title: 'Code',
                accessor: (m) => m.code,
                render: (m) => (
                  <span className="font-mono text-mono-sm text-on-surface-variant">{m.code}</span>
                ),
              },
              {
                key: 'name',
                title: 'Name',
                accessor: (m) => m.name,
              },
              {
                key: 'unit',
                title: 'Unit',
                accessor: (m) => m.unit || '—',
                align: 'center',
              },
              {
                key: 'isActive',
                title: 'Active',
                accessor: (m) => m.isActive ? 'yes' : 'no',
                align: 'center',
                render: (m) => (
                  <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${m.isActive ? 'bg-success/10 text-success' : 'bg-surface-container-high text-on-surface-variant'}`}>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {m.isActive ? 'check' : 'remove'}
                    </span>
                  </span>
                ),
              },
            ]}
            rows={metrics}
            rowKey={(m) => m.id}
            loading={loading}
            onAdd={() => {
              setMetricDraft({ code: '', name: '', description: '', formula: '', targetType: '', unit: '', isActive: true });
              setAddMetricOpen(true);
            }}
            addLabel="Add Metric"
            onEdit={(m) => setSelectedMetric(m)}
            onDelete={(m) => handleDeleteMetric(m.id)}
            emptyTitle="No KPI metrics defined"
            emptyText="Add your first KPI metric to begin tracking performance."
            searchPlaceholder="Search code, name, unit…"
          />

          {selectedMetric && (
            <GridModal
              title="KPI Metric Details"
              subtitle={`${selectedMetric.code} · ${selectedMetric.name}`}
              icon="track_changes"
              onClose={() => setSelectedMetric(null)}
              wide
            >
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
                {[['Code', selectedMetric.code], ['Name', selectedMetric.name], ['Unit', selectedMetric.unit || '—'],
                  ['Target Type', selectedMetric.targetType || '—'], ['Formula', selectedMetric.formula || '—'],
                  ['Active', selectedMetric.isActive ? 'Yes' : 'No']].map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                    <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                    <dd className="text-on-surface break-all">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex justify-end pt-gutter-md">
                <button
                  type="button"
                  onClick={() => {
                    const chosen = selectedMetric;
                    setSelectedMetric(null);
                    setTargetMetric(chosen);
                    setActiveTab('targets');
                    void loadTargets(chosen.id);
                  }}
                  className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                >
                  Manage Targets
                </button>
              </div>
            </GridModal>
          )}

          {addMetricOpen && (
            <GridModal
              title="Add KPI Metric"
              icon="add"
              onClose={() => setAddMetricOpen(false)}
              wide
            >
              <form onSubmit={handleCreateMetric} noValidate>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Code <span className="text-error">*</span></label>
                    <input
                      type="text"
                      maxLength={60}
                      value={metricDraft.code}
                      onChange={(e) => setMetricDraft({ ...metricDraft, code: e.target.value })}
                      placeholder="e.g., employee_attendance"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface font-mono focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Name <span className="text-error">*</span></label>
                    <input
                      type="text"
                      maxLength={100}
                      value={metricDraft.name}
                      onChange={(e) => setMetricDraft({ ...metricDraft, name: e.target.value })}
                      placeholder="e.g., Employee Attendance Rate"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="block font-label text-label-sm text-on-surface">Description</label>
                    <input
                      type="text"
                      maxLength={500}
                      value={metricDraft.description}
                      onChange={(e) => setMetricDraft({ ...metricDraft, description: e.target.value })}
                      placeholder="Optional description of what this KPI measures"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="block font-label text-label-sm text-on-surface">Formula</label>
                    <input
                      type="text"
                      maxLength={200}
                      value={metricDraft.formula}
                      onChange={(e) => setMetricDraft({ ...metricDraft, formula: e.target.value })}
                      placeholder="e.g., (present_days / total_days) * 100"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface font-mono focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Target Type</label>
                    <input
                      type="text"
                      maxLength={50}
                      value={metricDraft.targetType}
                      onChange={(e) => setMetricDraft({ ...metricDraft, targetType: e.target.value })}
                      placeholder="e.g., percentage, count, ratio"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="block font-label text-label-sm text-on-surface">Unit</label>
                    <input
                      type="text"
                      maxLength={20}
                      value={metricDraft.unit}
                      onChange={(e) => setMetricDraft({ ...metricDraft, unit: e.target.value })}
                      placeholder="e.g., %, days, ratio"
                      className="w-full rounded-lg border border-outline-variant bg-surface px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={metricDraft.isActive}
                        onChange={(e) => setMetricDraft({ ...metricDraft, isActive: e.target.checked })}
                        className="rounded border-outline-variant text-primary focus:ring-primary"
                      />
                      <span className="font-label text-label-md text-on-surface">Active metric</span>
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-gutter-md">
                  <button
                    type="button"
                    onClick={() => setAddMetricOpen(false)}
                    className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addMetricSaving}
                    className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-50"
                  >
                    {addMetricSaving ? 'Creating…' : 'Create Metric'}
                  </button>
                </div>
              </form>
            </GridModal>
          )}
        </>
      )}

      {/* Targets Tab */}
      {activeTab === 'targets' && (targetMetric || selectedMetric) && (
        <div className="space-y-gutter-lg">
          <div className="flex items-center justify-between mb-gutter-lg">
            <h2 className="font-headline text-title-lg text-on-surface">
              Targets for {(targetMetric ?? selectedMetric)!.name}
            </h2>
            <span className="font-mono text-mono-sm text-primary">
              {(targetMetric ?? selectedMetric)!.unit || ''}
            </span>
          </div>

          <CentralDataGrid<KpiTarget>
            title={`Targets · ${(targetMetric ?? selectedMetric)!.code}`}
            subtitle={`${targets.length} target${targets.length === 1 ? '' : 's'} for period`}
            icon="flag"
            columns={[
              {
                key: 'period',
                title: 'Period',
                accessor: (t) => t.period,
              },
              {
                key: 'targetValue',
                title: 'Target Value',
                accessor: (t) => t.targetValue,
                align: 'right',
                render: (t) => <span className="font-mono tabular-nums text-on-surface">{t.targetValue}</span>,
              },
              {
                key: 'actualValue',
                title: 'Actual Value',
                accessor: (t) => t.actualValue,
                align: 'right',
                render: (t) => <span className="font-mono tabular-nums text-on-surface">{t.actualValue}</span>,
              },
            ]}
            rows={targets}
            rowKey={(t) => t.id}
            loading={loading}
            emptyTitle="No targets defined"
            emptyText="Add targets for each period to track progress against this metric."
            searchPlaceholder="Search period…"
          />
        </div>
      )}

      {activeTab === 'targets' && !targetMetric && !selectedMetric && (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
          <span className="material-symbols-outlined text-on-surface-variant text-headline-md" aria-hidden="true">
            flag
          </span>
          <h2 className="font-headline text-title-md text-on-surface mt-gutter-md">Select a metric</h2>
          <p className="font-body text-body-md text-on-surface-variant mt-2">
            Choose a KPI metric from the Metrics tab to view and manage its targets.
          </p>
        </div>
      )}

      {/* Results Tab */}
      {activeTab === 'results' && (
        <>
          <CentralDataGrid<KpiResult>
            title="KPI Results"
            subtitle={`${results.length} result${results.length === 1 ? '' : 's'} recorded`}
            icon="assessment"
            columns={[
              {
                key: 'period',
                title: 'Period',
                accessor: (r) => r.period,
              },
              {
                key: 'achievedValue',
                title: 'Achieved',
                accessor: (r) => r.achievedValue,
                align: 'right',
                render: (r) => <span className="font-mono tabular-nums text-on-surface">{r.achievedValue}</span>,
              },
              {
                key: 'targetValue',
                title: 'Target',
                accessor: (r) => r.targetValue,
                align: 'right',
                render: (r) => <span className="font-mono tabular-nums text-on-surface-variant">{r.targetValue}</span>,
              },
              {
                key: 'achievementPercent',
                title: 'Achievement %',
                accessor: (r) => r.achievementPercent,
                align: 'right',
                render: (r) => (
                  <div className="inline-flex items-center gap-2.5 justify-end min-w-28">
                    <div className="w-16 h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        style={{ width: `${Math.min(100, Math.max(0, Number(r.achievementPercent || 0)))}%` }}
                        className={`h-full rounded-full ${statusBarColor(r.status)}`}
                      />
                    </div>
                    <span className={`font-mono tabular-nums ${statusColor(r.status)}`}>
                      {r.achievementPercent}%
                    </span>
                  </div>
                ),
              },
              {
                key: 'status',
                title: 'Status',
                accessor: (r) => statusLabel(r.status),
                align: 'center',
                render: (r) => (
                  <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary ${statusColor(r.status)}`}>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {r.status === 'achieved' ? 'check_circle' : r.status === 'on_track' ? 'trending_up' : r.status === 'at_risk' ? 'warning' : 'error'}
                    </span>
                  </span>
                ),
              },
            ]}
            rows={results}
            rowKey={(r) => r.id}
            loading={loading}
            emptyTitle="No KPI results recorded"
            emptyText="Record achievement results to track performance over time."
            searchPlaceholder="Search period, status…"
          />
        </>
      )}
    </div>
  );
}
