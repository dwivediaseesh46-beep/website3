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

interface InterviewCall {
  id: string;
  applicationId: string;
  candidateName?: string;
  roleTitle?: string;
  round: string;
  interviewDate: string;
  interviewTime: string;
  interviewMode: string;
  venue: string;
  notes: string;
  status: string;
  createdAt?: string;
}

const TIME_SLOTS = [
  '09:30 AM IST',
  '10:30 AM IST',
  '11:30 AM IST',
  '02:00 PM IST',
  '03:30 PM IST',
  '04:30 PM IST',
];

const ROUNDS = ['Written Test', 'Technical Interview', 'HR Interview', 'Final Interview', 'Panel Discussion'];
const MODES = ['In-Person (Okhla HQ)', 'Video Call', 'Regional Hub'];

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';
const FIELD_ID = (k: string) => `call-${k}`;

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

export function InterviewCallingPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [candidates, setCandidates] = useState<HrApplication[]>([]);
  const [calls, setCalls] = useState<InterviewCall[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [viewApp, setViewApp] = useState<HrApplication | null>(null);
  const [scheduleApp, setScheduleApp] = useState<HrApplication | null>(null);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    round: 'Written Test',
    interviewDate: '',
    interviewTime: '10:30 AM IST',
    interviewMode: 'In-Person (Okhla HQ)',
    venue: '',
    notes: '',
  });
  const [scheduleErrors, setScheduleErrors] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const [appsRes, callsRes] = await Promise.all([
        fetch('/api/v3/recruitment/applications', { headers: createFapiHeaders(authToken) }),
        fetch('/api/v3/recruitment/interviews', { headers: createFapiHeaders(authToken) }),
      ]);
      const appsData: any = await appsRes.json().catch(() => ({}));
      if (appsRes.ok && Array.isArray(appsData.applications)) {
        const marked = (appsData.applications as HrApplication[]).filter((a) => {
          const s = (a.status || '').toLowerCase();
          return s === 'marked_for_interview' || s === 'shortlisted' || s === 'confirmed' || s === 'offer_generated';
        });
        setCandidates(marked);
      } else {
        setBanner({ kind: 'err', text: fnError(appsData, 'Failed to load marked candidates.') });
      }
      const callsData: any = await callsRes.json().catch(() => ({}));
      if (callsRes.ok && Array.isArray(callsData.interviews)) {
        setCalls(callsData.interviews as InterviewCall[]);
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading interview calling data.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const callsByApp = useMemo(() => {
    const m = new Map<string, InterviewCall[]>();
    for (const c of calls) {
      const list = m.get(c.applicationId) ?? [];
      list.push(c);
      m.set(c.applicationId, list);
    }
    return m;
  }, [calls]);

  const openSchedule = (app: HrApplication) => {
    setScheduleApp(app);
    setScheduleForm({
      round: 'Written Test',
      interviewDate: '',
      interviewTime: '10:30 AM IST',
      interviewMode: 'In-Person (Okhla HQ)',
      venue: 'Okhla HQ, New Delhi',
      notes: '',
    });
    setScheduleErrors({});
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !scheduleApp) return;
    const errs: Record<string, string> = {};
    if (!scheduleForm.interviewDate) errs.interviewDate = 'Date is required.';
    else {
      const today = new Date().toISOString().slice(0, 10);
      if (scheduleForm.interviewDate < today) errs.interviewDate = 'Date cannot be in the past.';
    }
    if (!scheduleForm.interviewTime) errs.interviewTime = 'Time slot is required.';
    setScheduleErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setScheduleSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/v3/recruitment/interviews/call', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          applicationId: scheduleApp.id,
          round: scheduleForm.round,
          interviewDate: scheduleForm.interviewDate,
          interviewTime: scheduleForm.interviewTime,
          interviewMode: scheduleForm.interviewMode,
          venue: scheduleForm.venue.trim(),
          notes: scheduleForm.notes.trim(),
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to schedule (HTTP ${res.status}).`) });
        return;
      }
      setScheduleApp(null);
      setBanner({
        kind: 'ok',
        text: `${scheduleApp.fullName} called for ${scheduleForm.round} on ${scheduleForm.interviewDate} at ${scheduleForm.interviewTime} (${scheduleForm.interviewMode}).`,
      });
      void loadAll();
    } catch {
      setBanner({ kind: 'err', text: 'Network error scheduling interview call.' });
    } finally {
      setScheduleSaving(false);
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
      { key: 'roleTitle', title: 'Position', accessor: (a) => a.roleTitle },
      { key: 'preferredCity', title: 'City', accessor: (a) => a.preferredCity || '—' },
      {
        key: 'status',
        title: 'Stage',
        accessor: (a) => a.status || 'marked_for_interview',
        render: (a) => (
          <span className="px-2 py-1 rounded-md font-mono text-mono-xs uppercase bg-primary/10 text-primary">
            {(a.status || 'marked_for_interview').replace(/_/g, ' ')}
          </span>
        ),
      },
      {
        key: 'scheduledRounds',
        title: 'Rounds Scheduled',
        accessor: (a) => (callsByApp.get(a.id) ?? []).length,
        align: 'center',
        render: (a) => (
          <span className="inline-flex min-w-8 items-center justify-center px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant font-mono text-mono-sm tabular-nums">
            {(callsByApp.get(a.id) ?? []).length}
          </span>
        ),
      },
    ],
    [callsByApp]
  );

  if (!isOps) {
    return (
      <div className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center max-w-lg mx-auto">
          <h2 className="text-headline-lg text-on-surface">HR Access Only</h2>
          <p className="text-body-lg text-on-surface-variant mt-2">
            Interview Calling requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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
          <span className="font-mono text-mono-sm text-tertiary">RECRUITMENT OPERATIONS · HR</span>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
            Interview Calling
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            All candidates marked for interview in one place — call them for written test and
            interview rounds with date, time slot and mode. Candidates see their slot in their portal.
          </p>
        </div>
        <Link
          to="/recruitment/offer-generation"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors shrink-0"
        >
          <span>Offer Generation</span>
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

      <CentralDataGrid<HrApplication>
        title="Marked for Interview"
        subtitle={`${candidates.length} candidate${candidates.length === 1 ? '' : 's'} ready to call`}
        icon="how_to_reg"
        columns={columns}
        rows={candidates}
        rowKey={(a) => a.id}
        loading={loading}
        onView={(a) => setViewApp(a)}
        onEdit={openSchedule}
        emptyTitle="No candidates marked yet"
        emptyText="Mark candidates for interview from Resume Scrutiny — they will appear here for written test & interview calling."
        searchPlaceholder="Search candidate, email, position, city…"
      />

      {calls.length > 0 && (
        <div className="mt-gutter-xl">
          <h2 className="font-headline text-title-lg text-on-surface mb-gutter-sm">
            Scheduled Rounds ({calls.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {calls.map((c) => (
              <article
                key={c.id}
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-primary uppercase">{c.round}</span>
                  <span className="px-2 py-1 rounded-md font-mono text-mono-xs uppercase bg-primary/10 text-primary">
                    {(c.status || 'scheduled').replace(/_/g, ' ')}
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-on-surface">
                  {c.candidateName || 'Candidate'}
                </h3>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {c.roleTitle ? `${c.roleTitle} · ` : ''}
                  {c.interviewDate} at {c.interviewTime}
                </p>
                <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {c.interviewMode}
                  {c.venue ? ` · ${c.venue}` : ''}
                </p>
                {c.notes && <p className="font-body text-body-sm text-on-surface-variant">{c.notes}</p>}
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Candidate detail modal */}
      {viewApp && (
        <GridModal
          title="Candidate — Interview Calling"
          subtitle={`${viewApp.fullName} · ${viewApp.roleTitle}`}
          icon="how_to_reg"
          onClose={() => setViewApp(null)}
          wide
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
            {[
              ['Full Name', viewApp.fullName],
              ['Email', viewApp.email],
              ['Phone', viewApp.phone || '—'],
              ['Position', viewApp.roleTitle],
              ['Preferred City', viewApp.preferredCity || '—'],
              ['Stage', (viewApp.status || 'marked_for_interview').replace(/_/g, ' ')],
              ['Candidate Username', viewApp.candidateUsername || '—'],
              ['Application UUID', viewApp.id],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {(callsByApp.get(viewApp.id) ?? []).length > 0 && (
            <div className="mb-gutter-lg">
              <h4 className="font-headline text-title-md text-on-surface mb-2">Scheduled Rounds</h4>
              <ul className="flex flex-col gap-2">
                {(callsByApp.get(viewApp.id) ?? []).map((c) => (
                  <li key={c.id} className="rounded-lg border border-outline-variant bg-surface-container-low/60 px-3 py-2 font-body text-body-sm text-on-surface-variant">
                    <span className="text-on-surface font-medium">{c.round}</span> — {c.interviewDate} at{' '}
                    {c.interviewTime} ({c.interviewMode})
                    {c.venue ? ` · ${c.venue}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 justify-end border-t border-outline-variant pt-gutter-md">
            <button
              type="button"
              onClick={() => {
                setViewApp(null);
                openSchedule(viewApp);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                event_available
              </span>
              Schedule Round
            </button>
          </div>
        </GridModal>
      )}

      {/* Schedule modal */}
      {scheduleApp && (
        <GridModal
          title="Call for Written / Interview"
          subtitle={`${scheduleApp.fullName} · ${scheduleApp.roleTitle}`}
          icon="event_available"
          onClose={() => setScheduleApp(null)}
        >
          <form onSubmit={handleSchedule} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="space-y-2">
              <label className={labelCls} htmlFor={FIELD_ID('round')}>Round *</label>
              <select
                id={FIELD_ID('round')}
                value={scheduleForm.round}
                onChange={(e) => setScheduleForm({ ...scheduleForm, round: e.target.value })}
                className={inputCls}
              >
                {ROUNDS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor={FIELD_ID('interviewMode')}>Mode *</label>
              <select
                id={FIELD_ID('interviewMode')}
                value={scheduleForm.interviewMode}
                onChange={(e) => setScheduleForm({ ...scheduleForm, interviewMode: e.target.value })}
                className={inputCls}
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor={FIELD_ID('interviewDate')}>
                Date <span className="text-error">*</span>
              </label>
              <input
                id={FIELD_ID('interviewDate')}
                type="date"
                value={scheduleForm.interviewDate}
                onChange={(e) => setScheduleForm({ ...scheduleForm, interviewDate: e.target.value })}
                aria-invalid={scheduleErrors.interviewDate ? true : undefined}
                className={`${inputCls} ${scheduleErrors.interviewDate ? 'border-error focus:border-error' : ''}`}
              />
              {scheduleErrors.interviewDate && (
                <p role="alert" className="font-body text-body-sm text-error">{scheduleErrors.interviewDate}</p>
              )}
            </div>
            <div className="space-y-2">
              <label className={labelCls} htmlFor={FIELD_ID('interviewTime')}>
                Time Slot <span className="text-error">*</span>
              </label>
              <select
                id={FIELD_ID('interviewTime')}
                value={scheduleForm.interviewTime}
                onChange={(e) => setScheduleForm({ ...scheduleForm, interviewTime: e.target.value })}
                aria-invalid={scheduleErrors.interviewTime ? true : undefined}
                className={`${inputCls} ${scheduleErrors.interviewTime ? 'border-error focus:border-error' : ''}`}
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              {scheduleErrors.interviewTime && (
                <p role="alert" className="font-body text-body-sm text-error">{scheduleErrors.interviewTime}</p>
              )}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls} htmlFor={FIELD_ID('venue')}>Venue / Meeting Link</label>
              <input
                id={FIELD_ID('venue')}
                type="text"
                maxLength={200}
                value={scheduleForm.venue}
                onChange={(e) => setScheduleForm({ ...scheduleForm, venue: e.target.value })}
                placeholder="Okhla HQ, New Delhi / video link"
                className={inputCls}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <label className={labelCls} htmlFor={FIELD_ID('notes')}>Panel Notes (Optional)</label>
              <textarea
                id={FIELD_ID('notes')}
                rows={3}
                maxLength={1000}
                value={scheduleForm.notes}
                onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })}
                placeholder="Instructions for the candidate / panel…"
                className={`${inputCls} resize-y`}
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleApp(null)}
                className="px-4 py-2.5 rounded-md border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={scheduleSaving}
                className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors disabled:opacity-50"
              >
                {scheduleSaving ? 'Calling…' : 'Call Candidate'}
              </button>
            </div>
          </form>
        </GridModal>
      )}
    </div>
  );
}
