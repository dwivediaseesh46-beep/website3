import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CentralDataGrid, GridModal, type GridColumn } from '../components/CentralDataGrid';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface HrApplication {
  id: string;
  roleTitle: string;
  fullName: string;
  email: string;
  phone: string;
  preferredCity: string;
  status: string;
  candidateUsername: string;
  confirmedBy: string;
  hrNotes: string;
  createdAt: string;
  confirmedAt: string | null;
}

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Submitted' },
  { id: 'shortlisted', label: 'Shortlisted' },
  { id: 'marked_for_interview', label: 'Marked for Interview' },
  { id: 'offer_generated', label: 'Offer Generated' },
  { id: 'confirmed', label: 'Credentials Issued' },
  { id: 'rejected', label: 'Rejected' },
] as const;

function statusBadge(status: string): { label: string; cls: string } {
  const s = (status || 'pending').toLowerCase();
  const label = s.replace(/_/g, ' ');
  if (s === 'rejected') return { label, cls: 'bg-error/10 text-error' };
  if (s === 'confirmed' || s === 'offer_generated') return { label, cls: 'bg-success/10 text-success' };
  if (s === 'marked_for_interview') return { label, cls: 'bg-primary/10 text-primary' };
  if (s === 'shortlisted') return { label, cls: 'bg-info/10 text-info' };
  return { label, cls: 'bg-warning/10 text-warning' };
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().replace('T', ' ').replace(/\..*$/, '')} UTC`;
}

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

export function ResumeScrutinyPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [applications, setApplications] = useState<HrApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [viewApp, setViewApp] = useState<HrApplication | null>(null);
  const [acting, setActing] = useState(false);

  const loadApplications = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/v3/recruitment/applications', {
        headers: createFapiHeaders(authToken),
      });
      const data: any = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.applications)) {
        setApplications(data.applications as HrApplication[]);
      } else {
        setBanner({ kind: 'err', text: fnError(data, 'Failed to load applications.') });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading applications.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadApplications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const filtered = useMemo(
    () =>
      statusFilter === 'all'
        ? applications
        : applications.filter((a) => (a.status || 'pending').toLowerCase() === statusFilter),
    [applications, statusFilter]
  );

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of applications) {
      const s = (a.status || 'pending').toLowerCase();
      m.set(s, (m.get(s) ?? 0) + 1);
    }
    return m;
  }, [applications]);

  const setStatus = async (app: HrApplication, status: string) => {
    if (!authToken) return;
    setActing(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/v3/recruitment/applications/${encodeURIComponent(app.id)}`, {
        method: 'PATCH',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to update status (HTTP ${res.status}).`) });
        return;
      }
      setBanner({
        kind: 'ok',
        text: `${app.fullName} marked as ${status.replace(/_/g, ' ')}.`,
      });
      setViewApp(null);
      void loadApplications();
    } catch {
      setBanner({ kind: 'err', text: 'Network error updating application status.' });
    } finally {
      setActing(false);
    }
  };

  const columns: GridColumn<HrApplication>[] = useMemo(
    () => [
      {
        key: 'fullName',
        title: 'Candidate',
        accessor: (a) => a.fullName,
        render: (a) => (
          <span className="flex flex-col">
            <span className="font-body text-body-md text-on-surface">{a.fullName}</span>
            <span className="font-mono text-mono-xs text-on-surface-variant">{a.email}</span>
          </span>
        ),
      },
      { key: 'roleTitle', title: 'Position Applied', accessor: (a) => a.roleTitle },
      { key: 'preferredCity', title: 'City', accessor: (a) => a.preferredCity || '—' },
      {
        key: 'createdAt',
        title: 'Applied (UTC)',
        accessor: (a) => a.createdAt,
        render: (a) => (
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums whitespace-nowrap">
            {fmtDate(a.createdAt)}
          </span>
        ),
      },
      {
        key: 'status',
        title: 'Status',
        accessor: (a) => a.status || 'pending',
        render: (a) => {
          const b = statusBadge(a.status);
          return (
            <span className={`px-2 py-1 rounded-md font-mono text-mono-xs uppercase ${b.cls}`}>{b.label}</span>
          );
        },
      },
    ],
    []
  );

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">HR Access Only</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            Resume Scrutiny requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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

  const actionBtn =
    'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md font-label text-label-md transition-colors disabled:opacity-50 whitespace-nowrap';

  return (
    <div className="max-w-7xl mx-auto px-page-margin py-section">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-gutter-lg">
        <div>
          <span className="font-mono text-mono-sm text-tertiary">RECRUITMENT OPERATIONS · HR</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Resume Scrutiny
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Review every submitted resume, shortlist promising candidates, mark them for interview,
            or reject with one click — every action is audit-logged.
          </p>
        </div>
        <Link
          to="/recruitment/interview-calling"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors shrink-0"
        >
          <span>Interview Calling</span>
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_forward
          </span>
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

      <div className="flex flex-wrap items-center gap-2 mb-gutter-md" role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.id;
          const count = f.id === 'all' ? applications.length : (counts.get(f.id) ?? 0);
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              aria-pressed={active}
              className={`px-4 py-2 rounded-lg font-label text-label-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant'
              }`}
            >
              {f.label}
              <span className="font-mono text-mono-sm tabular-nums opacity-80"> ({count})</span>
            </button>
          );
        })}
      </div>

      <CentralDataGrid<HrApplication>
        title="Candidate Applications"
        subtitle={`${filtered.length} of ${applications.length} application${applications.length === 1 ? '' : 's'}`}
        icon="fact_check"
        columns={columns}
        rows={filtered}
        rowKey={(a) => a.id}
        loading={loading}
        onView={(a) => setViewApp(a)}
        emptyTitle="No applications in this stage"
        emptyText="Candidates appear here after applying on the Careers page. Try a different status filter."
        searchPlaceholder="Search candidate, email, position, city…"
      />

      {viewApp && (
        <GridModal
          title="Resume Scrutiny"
          subtitle={`${viewApp.fullName} · ${viewApp.roleTitle}`}
          icon="fact_check"
          onClose={() => setViewApp(null)}
          wide
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
            {[
              ['Full Name', viewApp.fullName],
              ['Email', viewApp.email],
              ['Phone', viewApp.phone || '—'],
              ['Position Applied', viewApp.roleTitle],
              ['Preferred City', viewApp.preferredCity || '—'],
              ['Status', statusBadge(viewApp.status).label],
              ['Candidate Username', viewApp.candidateUsername || '—'],
              ['Applied (UTC)', fmtDate(viewApp.createdAt)],
              ['Confirmed By', viewApp.confirmedBy || '—'],
              ['Credentials Confirmed', viewApp.confirmedAt ? fmtDate(viewApp.confirmedAt) : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {viewApp.hrNotes && (
            <p className="font-body text-body-sm text-on-surface-variant mb-gutter-lg">
              HR notes: {viewApp.hrNotes}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 justify-end border-t border-outline-variant pt-gutter-md">
            <button
              type="button"
              disabled={acting || (viewApp.status || '').toLowerCase() === 'shortlisted'}
              onClick={() => void setStatus(viewApp, 'shortlisted')}
              className={`${actionBtn} border border-info text-info hover:bg-info/10`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">star</span>
              Shortlist
            </button>
            <button
              type="button"
              disabled={acting || (viewApp.status || '').toLowerCase() === 'marked_for_interview'}
              onClick={() => void setStatus(viewApp, 'marked_for_interview')}
              className={`${actionBtn} bg-primary text-on-primary hover:bg-primary-container`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                how_to_reg
              </span>
              Mark for Interview
            </button>
            <button
              type="button"
              disabled={acting || (viewApp.status || '').toLowerCase() === 'rejected'}
              onClick={() => void setStatus(viewApp, 'rejected')}
              className={`${actionBtn} border border-error text-error hover:bg-error/10`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">block</span>
              Reject
            </button>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant mt-3">
            Marked candidates appear in Interview Calling for written test &amp; interview scheduling.
          </p>
        </GridModal>
      )}
    </div>
  );
}
