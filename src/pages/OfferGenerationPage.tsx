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

interface GeneratedOffer {
  id: string;
  candidateName?: string;
  applicationId?: string;
  roleTitle?: string;
  positionTitle?: string;
  department: string;
  location: string;
  joiningDate: string;
  offerValidUntil: string;
  ctcAnnual?: string;
  monthlyCtc?: string;
  status: string;
  terms: string[];
  issuedAt: string | null;
}

const DEPARTMENTS = [
  'Embedded R&D (Okhla HQ)',
  'Software & ZTA Engineering',
  'Manufacturing & QA Plant',
  'HR & Talent Acquisition',
  'Sales & Enterprise Accounts',
  'Field AMC & Support Hub',
  'Executive Management & Boardroom',
];

const inputCls =
  'w-full rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none';
const labelCls = 'block font-label text-label-sm text-on-surface';
const FIELD_ID = (k: string) => `offer-gen-${k}`;

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

function fmtDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

type OfferForm = {
  applicationId: string;
  positionTitle: string;
  department: string;
  location: string;
  joiningDate: string;
  offerValidUntil: string;
  ctcAnnual: string;
  monthlyCtc: string;
  termsText: string;
};

const INITIAL_FORM: OfferForm = {
  applicationId: '', positionTitle: '', department: DEPARTMENTS[0], location: 'Okhla HQ, New Delhi',
  joiningDate: '', offerValidUntil: '', ctcAnnual: '', monthlyCtc: '', termsText: '',
};

export function OfferGenerationPage() {
  const { authToken, currentUser, logout } = useSavior();
  const isOps =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';

  const [candidates, setCandidates] = useState<HrApplication[]>([]);
  const [offers, setOffers] = useState<GeneratedOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState<OfferForm>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof OfferForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof OfferForm, string>>>({});
  const [generating, setGenerating] = useState(false);
  const [generatedId, setGeneratedId] = useState<string | null>(null);
  const [viewOffer, setViewOffer] = useState<GeneratedOffer | null>(null);

  const loadAll = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const [appsRes, offersRes] = await Promise.all([
        fetch('/api/v3/recruitment/applications', { headers: createFapiHeaders(authToken) }),
        fetch('/api/v3/recruitment/offers', { headers: createFapiHeaders(authToken) }),
      ]);
      const appsData: any = await appsRes.json().catch(() => ({}));
      if (appsRes.ok && Array.isArray(appsData.applications)) {
        const eligible = (appsData.applications as HrApplication[]).filter((a) => {
          const s = (a.status || '').toLowerCase();
          return s === 'marked_for_interview' || s === 'shortlisted' || s === 'confirmed' || s === 'offer_generated';
        });
        setCandidates(eligible);
      }
      const offersData: any = await offersRes.json().catch(() => ({}));
      if (offersRes.ok && Array.isArray(offersData.offers)) {
        setOffers(offersData.offers as GeneratedOffer[]);
      }
      if (!appsRes.ok && !offersRes.ok) {
        setBanner({ kind: 'err', text: fnError(appsData, 'Failed to load candidates and offers.') });
      }
    } catch {
      setBanner({ kind: 'err', text: 'Network error loading offer generation data.' });
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (isOps) void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOps]);

  const selectedCandidate = candidates.find((c) => c.id === form.applicationId) ?? null;

  const validate = (f: OfferForm): Partial<Record<keyof OfferForm, string>> => {
    const e: Partial<Record<keyof OfferForm, string>> = {};
    if (!f.applicationId) e.applicationId = 'Select a cleared candidate.';
    if (!f.positionTitle.trim()) e.positionTitle = 'Position title is required.';
    if (!f.department) e.department = 'Department is required.';
    if (!f.location.trim()) e.location = 'Work location is required.';
    if (!f.joiningDate) e.joiningDate = 'Joining date is required.';
    if (!f.offerValidUntil) e.offerValidUntil = 'Offer validity date is required.';
    if (f.joiningDate && f.offerValidUntil && f.offerValidUntil < f.joiningDate) {
      e.offerValidUntil = 'Validity must be on or before the joining date.';
    }
    return e;
  };

  const setField = (key: keyof OfferForm, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'applicationId') {
        const cand = candidates.find((c) => c.id === value);
        if (cand) next.positionTitle = cand.roleTitle;
      }
      return next;
    });
    if (touched[key] || errors[key]) {
      setErrors((prev) => {
        const n = { ...prev };
        delete n[key];
        return n;
      });
    }
  };

  const blurField = (key: keyof OfferForm) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors(validate(form));
  };

  const handleGenerate = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBanner(null);
    setGeneratedId(null);
    const validation = validate(form);
    setErrors(validation);
    setTouched(
      Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<Record<keyof OfferForm, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof OfferForm)[])[0];
    if (firstInvalid) {
      setBanner({ kind: 'err', text: 'Please fix the highlighted fields and resubmit.' });
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    if (!selectedCandidate) return;
    const terms = form.termsText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean);
    setGenerating(true);
    try {
      const res = await fetch('/api/v3/recruitment/offers', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          applicationId: form.applicationId,
          candidateName: selectedCandidate.fullName,
          candidateEmail: selectedCandidate.email,
          positionTitle: form.positionTitle.trim(),
          department: form.department,
          location: form.location.trim(),
          joiningDate: form.joiningDate,
          offerValidUntil: form.offerValidUntil,
          ctcAnnual: form.ctcAnnual.trim(),
          monthlyCtc: form.monthlyCtc.trim(),
          terms,
          hrName: currentUser?.fullName ?? '',
          hrEmail: currentUser?.email ?? '',
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false || !data?.offer) {
        setBanner({ kind: 'err', text: fnError(data, `Failed to generate offer (HTTP ${res.status}).`) });
        return;
      }
      setGeneratedId(data.offer.id);
      setBanner({
        kind: 'ok',
        text: `Offer generated for ${selectedCandidate.fullName} (Ref ${data.offer.id}). Candidate can now review and confirm it.`,
      });
      setForm(INITIAL_FORM);
      setTouched({});
      setErrors({});
      void loadAll();
    } catch {
      setBanner({ kind: 'err', text: 'Network error generating offer letter.' });
    } finally {
      setGenerating(false);
    }
  };

  const fieldError = (key: keyof OfferForm) =>
    touched[key] && errors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof OfferForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': touched[key] && errors[key] ? true : undefined,
    'aria-describedby': touched[key] && errors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

  const SectionTitle = ({ n, title }: { n: number; title: string }) => (
    <div className="sm:col-span-2 flex items-center gap-2 pt-2">
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary font-label text-label-sm shrink-0">
        {n}
      </span>
      <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
      <span className="flex-1 border-t border-outline-variant" aria-hidden="true" />
    </div>
  );

  const offerColumns: GridColumn<GeneratedOffer>[] = useMemo(
    () => [
      {
        key: 'candidateName',
        title: 'Candidate',
        accessor: (o) => o.candidateName || '—',
        render: (o) => <span className="font-body text-body-md text-on-surface">{o.candidateName || '—'}</span>,
      },
      {
        key: 'roleTitle',
        title: 'Position',
        accessor: (o) => o.positionTitle || o.roleTitle || '—',
      },
      { key: 'department', title: 'Department', accessor: (o) => o.department || '—' },
      {
        key: 'joiningDate',
        title: 'Joining',
        accessor: (o) => o.joiningDate || '',
        render: (o) => (
          <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">{fmtDate(o.joiningDate)}</span>
        ),
      },
      {
        key: 'status',
        title: 'Status',
        accessor: (o) => o.status || 'issued',
        render: (o) => (
          <span
            className={`px-2 py-1 rounded-md font-mono text-mono-xs uppercase ${
              (o.status || '').toLowerCase() === 'accepted'
                ? 'bg-success/10 text-success'
                : 'bg-warning/10 text-warning'
            }`}
          >
            {(o.status || 'issued').replace(/_/g, ' ')}
          </span>
        ),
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
            Offer Letter Generation requires TenantAdmin, Admin or Approver privileges after Employee Zone login.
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
            Offer Letter Generation
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Generate the offer letter for a cleared candidate — it appears instantly in their
            Review Offer Letter and they confirm digitally.
          </p>
        </div>
        <Link
          to="/recruitment/interview-calling"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md border border-primary text-primary font-label text-label-md whitespace-nowrap hover:bg-primary/10 transition-colors shrink-0"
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

      <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl mb-gutter-xl">
        <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
          <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-gutter-md">
            <div className="flex flex-col">
              <span className="font-mono text-mono-sm text-primary">OFFER GENERATION</span>
              <h3 className="font-headline text-title-lg text-on-surface">Generate Offer Letter</h3>
            </div>
            <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
              description
            </span>
          </div>

          {generatedId && (
            <div className="p-gutter-md rounded-lg border border-primary bg-secondary-container text-on-secondary-container flex flex-col gap-2 mb-gutter-md">
              <span className="font-mono text-mono-sm text-primary uppercase tabular-nums">
                OFFER GENERATED · REF {generatedId}
              </span>
              <p className="font-body text-body-md">
                The candidate can now review it under <strong>Review Offer Letter</strong> and confirm
                acceptance. Track its status in the generated offers below.
              </p>
            </div>
          )}

          <form onSubmit={handleGenerate} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <p className="sm:col-span-2 font-body text-body-md text-on-surface-variant">
              Fields marked <span className="text-error">*</span> are compulsory. Only shortlisted /
              interview-marked candidates appear in the selector.
            </p>

            <SectionTitle n={1} title="Candidate & Position" />

            <div className="sm:col-span-2 flex flex-col gap-2">
              <label htmlFor={FIELD_ID('applicationId')} className={labelCls}>
                Cleared Candidate <span className="text-error">*</span>
              </label>
              <select
                {...ariaFor('applicationId')}
                value={form.applicationId}
                onChange={(e) => setField('applicationId', e.target.value)}
                onBlur={() => blurField('applicationId')}
                disabled={loading}
                className={inputCls}
              >
                <option value="">{loading ? 'Loading candidates…' : 'Select candidate'}</option>
                {candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} — {c.roleTitle} ({c.preferredCity || '—'}) · {(c.status || '').replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
              {candidates.length === 0 && !loading && (
                <p className="font-body text-body-sm text-on-surface-variant">
                  No cleared candidates yet — mark candidates in Interview Calling first.
                </p>
              )}
              {fieldError('applicationId')}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('positionTitle')} className={labelCls}>
                Position Title <span className="text-error">*</span>
              </label>
              <input
                {...ariaFor('positionTitle')}
                type="text"
                maxLength={120}
                value={form.positionTitle}
                onChange={(e) => setField('positionTitle', e.target.value)}
                onBlur={() => blurField('positionTitle')}
                placeholder="e.g., Senior Embedded Engineer"
                className={inputCls}
              />
              {fieldError('positionTitle')}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('department')} className={labelCls}>
                Department <span className="text-error">*</span>
              </label>
              <select
                {...ariaFor('department')}
                value={form.department}
                onChange={(e) => setField('department', e.target.value)}
                onBlur={() => blurField('department')}
                className={inputCls}
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {fieldError('department')}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('location')} className={labelCls}>
                Work Location <span className="text-error">*</span>
              </label>
              <input
                {...ariaFor('location')}
                type="text"
                maxLength={120}
                value={form.location}
                onChange={(e) => setField('location', e.target.value)}
                onBlur={() => blurField('location')}
                placeholder="Okhla HQ, New Delhi"
                className={inputCls}
              />
              {fieldError('location')}
            </div>

            <SectionTitle n={2} title="Dates & Compensation" />

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('joiningDate')} className={labelCls}>
                Joining Date <span className="text-error">*</span>
              </label>
              <input
                {...ariaFor('joiningDate')}
                type="date"
                value={form.joiningDate}
                onChange={(e) => setField('joiningDate', e.target.value)}
                onBlur={() => blurField('joiningDate')}
                className={inputCls}
              />
              {fieldError('joiningDate')}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('offerValidUntil')} className={labelCls}>
                Offer Valid Until <span className="text-error">*</span>
              </label>
              <input
                {...ariaFor('offerValidUntil')}
                type="date"
                value={form.offerValidUntil}
                onChange={(e) => setField('offerValidUntil', e.target.value)}
                onBlur={() => blurField('offerValidUntil')}
                className={inputCls}
              />
              {fieldError('offerValidUntil')}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('ctcAnnual')} className={labelCls}>
                Annual CTC
              </label>
              <input
                {...ariaFor('ctcAnnual')}
                type="text"
                maxLength={60}
                value={form.ctcAnnual}
                onChange={(e) => setField('ctcAnnual', e.target.value)}
                onBlur={() => blurField('ctcAnnual')}
                placeholder="e.g. ₹12,00,000 per annum"
                className={inputCls}
              />
              {fieldError('ctcAnnual')}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={FIELD_ID('monthlyCtc')} className={labelCls}>
                Monthly CTC / Stipend
              </label>
              <input
                {...ariaFor('monthlyCtc')}
                type="text"
                maxLength={60}
                value={form.monthlyCtc}
                onChange={(e) => setField('monthlyCtc', e.target.value)}
                onBlur={() => blurField('monthlyCtc')}
                placeholder="e.g. ₹1,00,000 per month"
                className={inputCls}
              />
              {fieldError('monthlyCtc')}
            </div>

            <div className="sm:col-span-2 flex flex-col gap-2">
              <label htmlFor={FIELD_ID('termsText')} className={labelCls}>
                Terms &amp; Conditions (one per line)
              </label>
              <textarea
                {...ariaFor('termsText')}
                rows={5}
                maxLength={4000}
                value={form.termsText}
                onChange={(e) => setField('termsText', e.target.value)}
                onBlur={() => blurField('termsText')}
                placeholder={'Probation period of 6 months.\nNotice period as per appointment letter.\nDocuments verification at joining…'}
                className={`${inputCls} resize-y`}
              />
              <p className="font-body text-body-sm text-on-surface-variant">
                Each line becomes a numbered term in the candidate&apos;s offer letter. Leave blank for
                standard terms.
              </p>
              {fieldError('termsText')}
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={generating || loading}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
              >
                {generating ? (
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
                    Generating…
                  </span>
                ) : (
                  <span>
                    Generate Offer Letter
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                  </span>
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:w-1/3 flex flex-col gap-6">
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
            <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
            <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
              <li>Mark cleared candidates for interview in Resume Scrutiny.</li>
              <li>Schedule written &amp; interview rounds in Interview Calling.</li>
              <li>Generate the offer here — it appears instantly to the candidate.</li>
              <li>Candidate reviews and digitally confirms acceptance.</li>
              <li>On confirmation, run joining formalities via Document Upload.</li>
            </ol>
          </div>
          <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
            <h3 className="font-headline text-title-lg text-white mb-4">Generation Checklist</h3>
            <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
              <li>Candidate cleared all interview rounds</li>
              <li>Joining date agreed with the candidate</li>
              <li>CTC breakup approved by management</li>
              <li>Offer validity set (acceptance window)</li>
            </ul>
          </div>
        </div>
      </div>

      <CentralDataGrid<GeneratedOffer>
        title="Generated Offers"
        subtitle={`${offers.length} offer${offers.length === 1 ? '' : 's'} issued`}
        icon="description"
        columns={offerColumns}
        rows={offers}
        rowKey={(o) => o.id}
        loading={loading}
        onView={(o) => setViewOffer(o)}
        emptyTitle="No offers generated yet"
        emptyText="Generated offers appear here with live acceptance status."
        searchPlaceholder="Search candidate, position, department…"
      />

      {viewOffer && (
        <GridModal
          title="Generated Offer — Summary"
          subtitle={`${viewOffer.candidateName || 'Candidate'} · Ref ${viewOffer.id}`}
          icon="description"
          onClose={() => setViewOffer(null)}
          wide
        >
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-3 font-body text-body-md mb-gutter-lg">
            {[
              ['Candidate', viewOffer.candidateName || '—'],
              ['Position', viewOffer.positionTitle || viewOffer.roleTitle || '—'],
              ['Department', viewOffer.department || '—'],
              ['Location', viewOffer.location || '—'],
              ['Joining Date', fmtDate(viewOffer.joiningDate)],
              ['Valid Until', fmtDate(viewOffer.offerValidUntil)],
              ...(viewOffer.ctcAnnual ? [['Annual CTC', viewOffer.ctcAnnual] as const] : []),
              ...(viewOffer.monthlyCtc ? [['Monthly CTC', viewOffer.monthlyCtc] as const] : []),
              ['Status', (viewOffer.status || 'issued').replace(/_/g, ' ')],
              ['Issued', viewOffer.issuedAt ? fmtDate(viewOffer.issuedAt) : '—'],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-outline-variant/50 pb-2">
                <dt className="font-label text-label-sm text-on-surface-variant uppercase tracking-wide">{k}</dt>
                <dd className="text-on-surface break-all">{v}</dd>
              </div>
            ))}
          </dl>
          {viewOffer.terms && viewOffer.terms.length > 0 && (
            <>
              <h4 className="font-headline text-title-md text-on-surface mb-2">Terms</h4>
              <ol className="font-body text-body-md text-on-surface-variant space-y-1.5 list-decimal list-inside mb-gutter-lg">
                {viewOffer.terms.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ol>
            </>
          )}
          <div className="flex justify-end border-t border-outline-variant pt-gutter-md">
            <button
              type="button"
              onClick={() => setViewOffer(null)}
              className="px-4 py-2.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
            >
              Close
            </button>
          </div>
        </GridModal>
      )}
    </div>
  );
}
