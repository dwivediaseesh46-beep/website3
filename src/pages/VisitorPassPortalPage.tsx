import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';
import { ResilientImage } from '../components/ResilientImage';

interface VisitorPassItem {
  id: string;
  visitorUsername: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  purposeOfVisit: string;
  departmentToVisit: string;
  preferredDate: string;
  requestedTime: string;
  visitHours: string;
  photoDataUrl: string;
  notes: string;
  status: 'pending_approval' | 'approved_awaiting_submission' | 'confirmed' | 'rejected';
  approvedBy: string;
  requestedAt: string;
  approvedAt: string | null;
  confirmedAt: string | null;
}

const DEPARTMENTS_TO_VISIT = [
  'Embedded R&D (Okhla HQ)',
  'Software & ZTA Engineering',
  'Manufacturing & QA Plant',
  'HR & Talent Acquisition',
  'Sales & Enterprise Accounts',
  'Field AMC & Support Hub',
  'Executive Management & Boardroom',
];

const VISIT_HOURS_OPTIONS = [
  '1 Hour',
  '2 Hours',
  '3 Hours',
  '4 Hours',
  '6 Hours',
  'Full Day (8 Hours)',
];

function readPhotoAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read selected photo.'));
    reader.readAsDataURL(file);
  });
}

export function VisitorPassPortalPage() {
  const [searchParams] = useSearchParams();
  const { authToken, currentUser, login, logout } = useSavior();

  // Request Visit state
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqOrg, setReqOrg] = useState('');
  const [reqPurpose, setReqPurpose] = useState('');
  const [reqDept, setReqDept] = useState(DEPARTMENTS_TO_VISIT[0]);
  const [reqDate, setReqDate] = useState('');
  const [reqTime, setReqTime] = useState('10:30');
  const [reqHours, setReqHours] = useState('2 Hours');
  const [reqNotes, setReqNotes] = useState('');
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqCreated, setReqCreated] = useState<VisitorPassItem | null>(null);

  // Visitor Login state
  const [identifier, setIdentifier] = useState(searchParams.get('username') || '');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Visitor Confirmation Form state
  const [myPasses, setMyPasses] = useState<VisitorPassItem[]>([]);
  const [selectedPassId, setSelectedPassId] = useState(searchParams.get('passId') || '');
  const [confName, setConfName] = useState('');
  const [confEmail, setConfEmail] = useState('');
  const [confPhone, setConfPhone] = useState('');
  const [confOrg, setConfOrg] = useState('');
  const [confPurpose, setConfPurpose] = useState('');
  const [confDept, setConfDept] = useState(DEPARTMENTS_TO_VISIT[0]);
  const [confDate, setConfDate] = useState('');
  const [confTime, setConfTime] = useState('10:30');
  const [confHours, setConfHours] = useState('2 Hours');
  const [confNotes, setConfNotes] = useState('');
  const [confPhotoUrl, setConfPhotoUrl] = useState('');
  const [confSubmitting, setConfSubmitting] = useState(false);
  const [confFeedback, setConfFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const hydratePassFields = useCallback((p: VisitorPassItem) => {
    setSelectedPassId(p.id);
    setConfName(p.fullName);
    setConfEmail(p.email);
    setConfPhone(p.phone);
    setConfOrg(p.organization);
    setConfPurpose(p.purposeOfVisit);
    setConfDept(p.departmentToVisit);
    setConfDate(p.preferredDate);
    setConfTime(p.requestedTime || '10:30');
    setConfHours(p.visitHours || '2 Hours');
    setConfNotes(p.notes || '');
    setConfPhotoUrl(p.photoDataUrl || '');
  }, []);

  const loadMyPasses = useCallback(async () => {
    if (!authToken) return;
    const res = await fetch('/api/v3/visitors/my-pass', {
      headers: createFapiHeaders(authToken),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { passes?: VisitorPassItem[] };
    const list = data.passes ?? [];
    setMyPasses(list);
    if (list.length > 0) {
      const target = list.find((p) => p.id === selectedPassId) || list[0];
      hydratePassFields(target);
    }
  }, [authToken, hydratePassFields, selectedPassId]);

  useEffect(() => {
    if (authToken && currentUser) {
      void loadMyPasses();
    }
  }, [authToken, currentUser, loadMyPasses]);

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqSubmitting(true);
    setReqError(null);
    try {
      const res = await fetch('/api/v3/visitors/requests', {
        method: 'POST',
        headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          fullName: reqName.trim(),
          email: reqEmail.trim(),
          phone: reqPhone.trim(),
          organization: reqOrg.trim(),
          purposeOfVisit: reqPurpose.trim(),
          departmentToVisit: reqDept,
          preferredDate: reqDate,
          requestedTime: reqTime,
          visitHours: reqHours,
          notes: reqNotes.trim(),
        }),
      });
      const data = (await res.json()) as { passRequest?: VisitorPassItem; error?: string };
      if (!res.ok || !data.passRequest) {
        setReqError(data.error || 'Could not submit visitor pass request.');
        return;
      }
      setReqCreated(data.passRequest);
    } catch {
      setReqError('Network error submitting visitor pass request.');
    } finally {
      setReqSubmitting(false);
    }
  };

  const handleVisitorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    const res = await login(identifier, password);
    setAuthLoading(false);
    if (!res.ok) {
      setAuthError(res.error || 'Invalid visitor username/email or password.');
      return;
    }
    setPassword('');
  };

  const handlePhotoPick = async (file: File | null) => {
    if (!file) return;
    try {
      const dataUrl = await readPhotoAsDataUrl(file);
      setConfPhotoUrl(dataUrl);
      setConfFeedback(null);
    } catch {
      setConfFeedback({ kind: 'err', text: 'Unable to read selected visitor photograph.' });
    }
  };

  const handleConfirmSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !selectedPassId) return;
    if (!confPhotoUrl) {
      setConfFeedback({
        kind: 'err',
        text: 'Please upload your photograph (JPG/PNG/WebP) to generate the confirmed Visitor Pass.',
      });
      return;
    }
    setConfSubmitting(true);
    setConfFeedback(null);
    try {
      const res = await fetch(`/api/v3/visitors/passes/${encodeURIComponent(selectedPassId)}/confirm`, {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          fullName: confName.trim(),
          email: confEmail.trim(),
          phone: confPhone.trim(),
          organization: confOrg.trim(),
          purposeOfVisit: confPurpose.trim(),
          departmentToVisit: confDept,
          preferredDate: confDate,
          requestedTime: confTime,
          visitHours: confHours,
          photoDataUrl: confPhotoUrl,
          notes: confNotes.trim(),
        }),
      });
      const data = (await res.json()) as { visitorPass?: VisitorPassItem; error?: string };
      if (!res.ok || !data.visitorPass) {
        setConfFeedback({ kind: 'err', text: data.error || 'Unable to confirm visitor pass.' });
        return;
      }
      setMyPasses((prev) =>
        prev.map((p) => (p.id === data.visitorPass!.id ? data.visitorPass! : p))
      );
      hydratePassFields(data.visitorPass);
      setConfFeedback({
        kind: 'ok',
        text: `Visitor Pass confirmed! Present Pass UUID ${data.visitorPass.id} at Okhla HQ Security Gate.`,
      });
    } catch {
      setConfFeedback({ kind: 'err', text: 'Network error confirming visitor pass.' });
    } finally {
      setConfSubmitting(false);
    }
  };

  const activePass = myPasses.find((p) => p.id === selectedPassId) ?? myPasses[0] ?? null;

  return (
    <>
      <section className="bg-inverse-surface text-inverse-on-surface border-b border-white/10 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-mono-sm text-inverse-primary">
              STJ ELECTRONICS · VISITOR GATE PASS PORTAL · ROLE: VISITOR
            </span>
            <Link
              to="/employee-zone"
              className="font-label text-label-md text-inverse-primary hover:underline whitespace-nowrap"
            >
              Employee &amp; Admin Gate Desk →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-balance max-w-4xl">
            Visitor Pass Request &amp; Security Gate Confirmation
          </h1>
          <p className="font-body text-body-lg text-inverse-on-surface/75 max-w-prose text-pretty">
            Request a pass to visit any STJ Electronics department. Once approved by Admin, sign in
            with your emailed link, username, and password to upload your photograph and confirm
            your visit hours.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Left Column: Visitor Pass Request Form */}
        <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
            <div className="flex flex-col">
              <span className="font-mono text-mono-sm text-primary">STEP 01 · VISITOR REQUEST</span>
              <h2 className="font-headline text-title-lg text-on-surface">
                Request Entry &amp; Department Visit Pass
              </h2>
            </div>
            <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
              badge
            </span>
          </div>

          {reqCreated ? (
            <div className="p-gutter-md rounded-lg border border-primary bg-secondary-container text-on-secondary-container flex flex-col gap-3">
              <span className="font-mono text-mono-sm text-primary uppercase tabular-nums">
                PENDING ADMIN APPROVAL · UUID {reqCreated.id}
              </span>
              <h3 className="font-headline text-title-md">Visit Pass Request Logged</h3>
              <p className="font-body text-body-md">
                Requested by <strong>{reqCreated.fullName}</strong> for{' '}
                <strong>{reqCreated.departmentToVisit}</strong> ({reqCreated.purposeOfVisit}) on{' '}
                <strong>{reqCreated.preferredDate}</strong> at{' '}
                <strong>{reqCreated.requestedTime}</strong> ({reqCreated.visitHours}).
              </p>
              <p className="font-body text-body-md">
                Once Admin approves your request in Employee Zone, an approval link with your
                username and temporary password will be issued for{' '}
                <strong>{reqCreated.email}</strong>.
              </p>
              <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
                <span>Requested: {new Date(reqCreated.requestedAt).toLocaleString()}</span>
                <button
                  type="button"
                  onClick={() => setReqCreated(null)}
                  className="text-primary hover:underline"
                >
                  New Request
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRequestSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              {reqError && (
                <div
                  role="alert"
                  className="sm:col-span-2 p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md"
                >
                  {reqError}
                </div>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Full Name *</span>
                <input
                  required
                  type="text"
                  value={reqName}
                  onChange={(e) => setReqName(e.target.value)}
                  placeholder="e.g., Rohan Mehta"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Email ID *</span>
                <input
                  required
                  type="email"
                  value={reqEmail}
                  onChange={(e) => setReqEmail(e.target.value)}
                  placeholder="rohan@enterprise.in"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Contact Number *</span>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  value={reqPhone}
                  onChange={(e) => setReqPhone(e.target.value)}
                  placeholder="+91 98110 00000"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Organization</span>
                <input
                  type="text"
                  value={reqOrg}
                  onChange={(e) => setReqOrg(e.target.value)}
                  placeholder="Company / Vendor Name"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">
                  Department to Visit *
                </span>
                <select
                  value={reqDept}
                  onChange={(e) => setReqDept(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  {DEPARTMENTS_TO_VISIT.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">
                  Purpose of Visit *
                </span>
                <input
                  required
                  type="text"
                  value={reqPurpose}
                  onChange={(e) => setReqPurpose(e.target.value)}
                  placeholder="e.g., ZTA Hardware Demo, Vendor Audit, or Technical Meeting"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Visit Date *</span>
                <input
                  required
                  type="date"
                  value={reqDate}
                  onChange={(e) => setReqDate(e.target.value)}
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Arrival Time *</span>
                  <input
                    required
                    type="time"
                    value={reqTime}
                    onChange={(e) => setReqTime(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Visit Hours *</span>
                  <select
                    value={reqHours}
                    onChange={(e) => setReqHours(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    {VISIT_HOURS_OPTIONS.map((hr) => (
                      <option key={hr} value={hr}>
                        {hr}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">
                  Host Contact / Additional Notes
                </span>
                <input
                  type="text"
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Optional host employee name or equipment carried..."
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <div className="sm:col-span-2 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={reqSubmitting}
                  className="w-full sm:w-auto px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                >
                  {reqSubmitting ? 'Submitting Request...' : 'Submit Visitor Pass Request'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Column: Approved Visitor Sign-In & Photo + Details Confirmation */}
        <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
            <div className="flex flex-col">
              <span className="font-mono text-mono-sm text-tertiary">
                STEP 02 · APPROVED VISITOR CONFIRMATION
              </span>
              <h2 className="font-headline text-title-lg text-on-surface">
                {!currentUser
                  ? 'Sign In With Approved Visitor Link'
                  : 'Submit Photo & Confirm Visit Details'}
              </h2>
            </div>
            {currentUser && (
              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-1.5 rounded-md border border-outline-variant hover:border-error hover:text-error font-label text-label-sm text-on-surface"
              >
                Sign Out
              </button>
            )}
          </div>

          {!currentUser ? (
            <form onSubmit={handleVisitorLogin} className="flex flex-col gap-gutter-sm">
              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md"
                >
                  {authError}
                </div>
              )}

              <p className="font-body text-body-md text-on-surface-variant">
                Already received your approval email? Enter your issued Visitor Username (or Email
                ID) and password to upload your photograph and confirm your visit hours.
              </p>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">
                  Visitor Username or Email ID *
                </span>
                <input
                  required
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="vis_name_xxxx or visitor@company.in"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Password *</span>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password from approval email"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <button
                type="submit"
                disabled={authLoading}
                className="mt-1 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  verified_user
                </span>
                <span>{authLoading ? 'Verifying...' : 'Sign In as Visitor'}</span>
              </button>
            </form>
          ) : myPasses.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              Signed in as {currentUser.fullName} ({currentUser.role}). No approved visitor passes
              are linked to this account yet.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {myPasses.length > 1 && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface">Select Pass Record</span>
                  <select
                    value={selectedPassId}
                    onChange={(e) => {
                      const found = myPasses.find((p) => p.id === e.target.value);
                      if (found) hydratePassFields(found);
                    }}
                    className="rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  >
                    {myPasses.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} · {p.departmentToVisit} ({p.preferredDate})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {activePass && (
                <div className="p-3 rounded-lg border border-outline-variant bg-surface-container-low flex flex-col gap-1 font-mono text-mono-sm tabular-nums">
                  <span className="text-primary uppercase">
                    STATUS: {activePass.status.replace(/_/g, ' ')} · PASS UUID {activePass.id}
                  </span>
                  <span className="text-on-surface-variant">
                    Request Made: {new Date(activePass.requestedAt).toLocaleString()}
                    {activePass.approvedAt
                      ? ` · Approved: ${new Date(activePass.approvedAt).toLocaleString()}`
                      : ''}
                  </span>
                </div>
              )}

              {confFeedback && (
                <div
                  role="status"
                  className={`p-3 rounded-md border font-body text-body-md ${
                    confFeedback.kind === 'ok'
                      ? 'bg-secondary-container text-on-secondary-container border-primary'
                      : 'bg-error-container text-on-error-container border-error'
                  }`}
                >
                  {confFeedback.text}
                </div>
              )}

              {/* Confirmed Digital Gate Pass Badge */}
              {activePass?.status === 'confirmed' && activePass.photoDataUrl && (
                <div className="p-gutter-md rounded-xl border border-primary bg-secondary-container/40 flex flex-col sm:flex-row items-center gap-gutter-md">
                  <ResilientImage
                    src={activePass.photoDataUrl}
                    alt={activePass.fullName}
                    fallbackTitle={activePass.fullName}
                    className="w-24 h-24 rounded-lg object-cover border border-outline-variant shrink-0"
                  />
                  <div className="min-w-0 flex flex-col gap-1">
                    <span className="font-mono text-mono-sm text-primary uppercase">
                      CONFIRMED VISITOR GATE PASS
                    </span>
                    <span className="font-headline text-title-lg text-on-surface">
                      {activePass.fullName}
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {activePass.departmentToVisit} · {activePass.purposeOfVisit}
                    </span>
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {activePass.preferredDate} · {activePass.requestedTime} · Duration:{' '}
                      {activePass.visitHours}
                    </span>
                  </div>
                </div>
              )}

              <form onSubmit={handleConfirmSubmission} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Upload Visitor Photograph * (JPG, PNG, WebP)
                  </span>
                  <div className="flex flex-wrap items-center gap-4">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handlePhotoPick(e.target.files?.[0] ?? null)}
                      className="flex-1 rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface file:mr-3 file:rounded file:border-0 file:bg-secondary-container file:px-3 file:py-1 file:font-label file:text-label-sm file:text-on-secondary-container"
                    />
                    {confPhotoUrl && (
                      <img
                        src={confPhotoUrl}
                        alt="Visitor preview"
                        className="w-14 h-14 rounded-md object-cover border border-outline-variant"
                      />
                    )}
                  </div>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Full Name *</span>
                  <input
                    required
                    type="text"
                    value={confName}
                    onChange={(e) => setConfName(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Email ID *</span>
                  <input
                    required
                    type="email"
                    value={confEmail}
                    onChange={(e) => setConfEmail(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Contact Number *</span>
                  <input
                    required
                    type="tel"
                    value={confPhone}
                    onChange={(e) => setConfPhone(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">
                    Department to Visit *
                  </span>
                  <select
                    value={confDept}
                    onChange={(e) => setConfDept(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  >
                    {DEPARTMENTS_TO_VISIT.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="sm:col-span-2 flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">
                    Purpose of Visit *
                  </span>
                  <input
                    required
                    type="text"
                    value={confPurpose}
                    onChange={(e) => setConfPurpose(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Visit Date *</span>
                  <input
                    required
                    type="date"
                    value={confDate}
                    onChange={(e) => setConfDate(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">Time of Visit *</span>
                    <input
                      required
                      type="time"
                      value={confTime}
                      onChange={(e) => setConfTime(e.target.value)}
                      className="w-full rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-2 font-body text-body-md text-on-surface"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-on-surface">Visit Hours *</span>
                    <select
                      value={confHours}
                      onChange={(e) => setConfHours(e.target.value)}
                      className="w-full rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-2 font-body text-body-md text-on-surface"
                    >
                      {VISIT_HOURS_OPTIONS.map((hr) => (
                        <option key={hr} value={hr}>
                          {hr}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={confSubmitting}
                    className="w-full px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    {confSubmitting
                      ? 'Confirming Gate Pass...'
                      : activePass?.status === 'confirmed'
                        ? 'Update Confirmed Visitor Pass'
                        : 'Confirm & Generate Visitor Pass'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
