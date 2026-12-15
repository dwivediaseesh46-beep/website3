import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

interface PortalApplication {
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

interface PortalDocument {
  id: string;
  applicationId: string;
  docCategory: string;
  title: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  fileDataUrl: string;
  notes: string;
  uploadedAt: string;
}

interface PortalSchedule {
  id: string;
  applicationId: string;
  interviewDate: string;
  interviewTime: string;
  interviewMode: 'In-Person (Okhla HQ)' | 'Video Call' | 'Regional Hub';
  panelNotes: string;
  status: string;
  updatedAt: string;
}

const DOC_CATEGORY_LABELS: Record<string, string> = {
  education_certificate: 'Degree / Education Certificate',
  marksheet: 'Academic Marksheet (10th / 12th / Sem)',
  resume_cv: 'Updated Resume / CV',
  id_proof: 'Government Photo ID Proof',
  experience_letter: 'Experience / Relieving Letter',
  other: 'Supporting Document',
};

const TIME_SLOTS = [
  '09:30 AM IST',
  '10:30 AM IST',
  '11:30 AM IST',
  '02:00 PM IST',
  '03:30 PM IST',
  '04:30 PM IST',
];

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read selected document.'));
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function RecruitmentPortalPage() {
  const [searchParams] = useSearchParams();
  const { authToken, currentUser, login, logout } = useSavior();

  const [identifier, setIdentifier] = useState(searchParams.get('username') || '');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [applications, setApplications] = useState<PortalApplication[]>([]);
  const [documents, setDocuments] = useState<PortalDocument[]>([]);
  const [schedules, setSchedules] = useState<PortalSchedule[]>([]);
  const [selectedAppId, setSelectedAppId] = useState(searchParams.get('applicationId') || '');
  const [portalLoading, setPortalLoading] = useState(false);

  // Document upload form
  const [docCategory, setDocCategory] = useState('education_certificate');
  const [docTitle, setDocTitle] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docSubmitting, setDocSubmitting] = useState(false);
  const [docFeedback, setDocFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  // Interview calendar form
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewTime, setInterviewTime] = useState(TIME_SLOTS[1]);
  const [interviewMode, setInterviewMode] = useState<
    'In-Person (Okhla HQ)' | 'Video Call' | 'Regional Hub'
  >('In-Person (Okhla HQ)');
  const [panelNotes, setPanelNotes] = useState('');
  const [calSubmitting, setCalSubmitting] = useState(false);
  const [calFeedback, setCalFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadPortal = useCallback(async () => {
    if (!authToken) return;
    setPortalLoading(true);
    try {
      const res = await fetch('/api/v3/recruitment/my-portal', {
        headers: createFapiHeaders(authToken),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        applications?: PortalApplication[];
        documents?: PortalDocument[];
        schedules?: PortalSchedule[];
      };
      const apps = data.applications ?? [];
      setApplications(apps);
      setDocuments(data.documents ?? []);
      setSchedules(data.schedules ?? []);
      if (apps.length > 0) {
        const chosen = apps.find((a) => a.id === selectedAppId) || apps[0];
        setSelectedAppId(chosen.id);
        const existingSlot = (data.schedules ?? []).find((s) => s.applicationId === chosen.id);
        if (existingSlot) {
          setInterviewDate(existingSlot.interviewDate);
          setInterviewTime(existingSlot.interviewTime);
          setInterviewMode(existingSlot.interviewMode);
          setPanelNotes(existingSlot.panelNotes);
        }
      }
    } finally {
      setPortalLoading(false);
    }
  }, [authToken, selectedAppId]);

  useEffect(() => {
    if (authToken && currentUser) {
      void loadPortal();
    }
  }, [authToken, currentUser, loadPortal]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    const res = await login(identifier, password);
    setAuthLoading(false);
    if (!res.ok) {
      setAuthError(res.error || 'Invalid candidate username/email or password.');
      return;
    }
    setPassword('');
  };

  const handleDocumentUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !selectedAppId || !docFile) {
      setDocFeedback({
        kind: 'err',
        text: 'Please choose an application and select an educational certificate or document file.',
      });
      return;
    }
    setDocSubmitting(true);
    setDocFeedback(null);
    try {
      const fileDataUrl = await readFileAsDataUrl(docFile);
      const res = await fetch('/api/v3/recruitment/documents', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          applicationId: selectedAppId,
          docCategory,
          title: docTitle.trim() || docFile.name,
          fileName: docFile.name,
          mimeType: docFile.type || 'application/pdf',
          fileSizeBytes: docFile.size,
          fileDataUrl,
          notes: docNotes.trim(),
        }),
      });
      const data = (await res.json()) as { document?: PortalDocument; error?: string };
      if (!res.ok || !data.document) {
        setDocFeedback({ kind: 'err', text: data.error || 'Document upload failed.' });
        return;
      }
      setDocuments((prev) => [data.document!, ...prev]);
      setDocTitle('');
      setDocNotes('');
      setDocFile(null);
      if (docInputRef.current) docInputRef.current.value = '';
      setDocFeedback({
        kind: 'ok',
        text: `Uploaded "${data.document.title}" cleanly. HR & interviewing STJ engineers can inspect it prior to your interview.`,
      });
    } catch {
      setDocFeedback({ kind: 'err', text: 'Failed to read or upload selected document.' });
    } finally {
      setDocSubmitting(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    if (!authToken) return;
    const res = await fetch(`/api/v3/recruitment/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: createFapiHeaders(authToken),
    });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    }
  };

  const handleCalendarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !selectedAppId || !interviewDate) {
      setCalFeedback({
        kind: 'err',
        text: 'Please choose your confirmed application and preferred interview date.',
      });
      return;
    }
    setCalSubmitting(true);
    setCalFeedback(null);
    try {
      const res = await fetch('/api/v3/recruitment/calendar', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          applicationId: selectedAppId,
          interviewDate,
          interviewTime,
          interviewMode,
          panelNotes: panelNotes.trim(),
        }),
      });
      const data = (await res.json()) as { schedule?: PortalSchedule; error?: string };
      if (!res.ok || !data.schedule) {
        setCalFeedback({ kind: 'err', text: data.error || 'Could not schedule interview slot.' });
        return;
      }
      setSchedules((prev) => {
        const rest = prev.filter((s) => s.applicationId !== data.schedule!.applicationId);
        return [data.schedule!, ...rest];
      });
      setCalFeedback({
        kind: 'ok',
        text: `Interview calendar slot confirmed for ${data.schedule.interviewDate} at ${data.schedule.interviewTime} (${data.schedule.interviewMode}). Synced directly to the STJ Employee Interview Calendar.`,
      });
    } catch {
      setCalFeedback({ kind: 'err', text: 'Network error updating interview calendar.' });
    } finally {
      setCalSubmitting(false);
    }
  };

  const activeApp = applications.find((a) => a.id === selectedAppId) ?? applications[0] ?? null;
  const activeDocs = activeApp
    ? documents.filter((d) => d.applicationId === activeApp.id)
    : documents;
  const activeSlot = activeApp
    ? schedules.find((s) => s.applicationId === activeApp.id) ?? null
    : null;

  return (
    <>
      <section className="bg-inverse-surface text-inverse-on-surface border-b border-white/10 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-mono-sm text-inverse-primary">
              STJ ELECTRONICS · RECRUITMENT CANDIDATE PORTAL · JWT AUTH
            </span>
            <Link
              to="/careers"
              className="font-label text-label-md text-inverse-primary hover:underline whitespace-nowrap"
            >
              ← Back to Careers &amp; Open Roles
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-balance max-w-4xl">
            Candidate Pre-Interview Document Upload &amp; Interview Calendar
          </h1>
          <p className="font-body text-body-lg text-inverse-on-surface/75 max-w-prose text-pretty">
            Sign in using the username/email ID and temporary password sent by STJ HR after your
            interview confirmation. Upload all educational documents and book your interview slot so
            STJ teams can review before you arrive.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section">
        {!currentUser ? (
          <div className="max-w-lg mx-auto bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-primary">
                  PROFILE: RECRUITMENT · FAPI 3.0 JWT LOGIN
                </span>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Candidate Portal Sign In
                </h2>
              </div>
              <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                badge
              </span>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleLogin} className="flex flex-col gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">
                  Candidate Username or Email ID *
                </span>
                <input
                  required
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="cand_name_xxxx or your@email.com"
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
                  placeholder="Enter HR-issued password"
                  className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <button
                type="submit"
                disabled={authLoading}
                className="mt-2 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  login
                </span>
                <span>{authLoading ? 'Signing In...' : 'Sign In to Recruitment Portal'}</span>
              </button>
            </form>

            <p className="font-body text-body-md text-on-surface-variant border-t border-outline-variant pt-gutter-sm">
              Haven&apos;t applied yet? Submit your resume on the{' '}
              <Link to="/careers" className="text-primary hover:underline">
                Careers page
              </Link>
              . Credentials are dispatched once HR confirms your resume for interview.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-xl">
            {/* Signed-in Candidate Profile Bar */}
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-primary tabular-nums">
                  <span>ROLE: {currentUser.role.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>PROFILE: {currentUser.profileType.toUpperCase()}</span>
                  <span aria-hidden="true">·</span>
                  <span>USER: {currentUser.username}</span>
                </div>
                <h2 className="font-headline text-title-lg text-on-surface">
                  {currentUser.fullName} ({currentUser.email})
                </h2>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  Account UUID: {currentUser.id}
                </span>
              </div>
              <div className="flex items-center gap-3">
                {currentUser.profileType === 'staff' && (
                  <Link
                    to="/employee-zone"
                    className="px-4 py-2 rounded-md border border-primary text-primary font-label text-label-md hover:bg-secondary-container transition-colors whitespace-nowrap"
                  >
                    Employee Zone →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="px-4 py-2 rounded-md border border-outline-variant hover:border-error hover:text-error font-label text-label-md text-on-surface transition-colors whitespace-nowrap"
                >
                  Sign Out
                </button>
              </div>
            </div>

            {portalLoading ? (
              <div className="p-gutter-xl border border-outline-variant rounded-xl bg-surface-container-lowest text-center font-body text-body-md text-on-surface-variant">
                Loading your confirmed interview dossier...
              </div>
            ) : applications.length === 0 ? (
              <div className="p-gutter-xl border border-outline-variant rounded-xl bg-surface-container-lowest flex flex-col gap-2">
                <span className="font-headline text-title-lg text-on-surface">
                  No Confirmed Recruitment Application Linked Yet
                </span>
                <p className="font-body text-body-md text-on-surface-variant">
                  Submit a candidate application on the Careers page and have HR confirm it in
                  Employee Zone to unlock document upload and interview calendar scheduling.
                </p>
              </div>
            ) : (
              <>
                {/* Application Summary Strip */}
                {activeApp && (
                  <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-mono-sm text-primary uppercase tabular-nums">
                        {activeApp.status.replace(/_/g, ' ')} · APPLICATION UUID {activeApp.id}
                      </span>
                      <h3 className="font-headline text-headline-sm text-on-surface">
                        {activeApp.roleTitle}
                      </h3>
                      <p className="font-body text-body-md text-on-surface-variant">
                        Confirmed by: {activeApp.confirmedBy || 'STJ HR Desk'} ·{' '}
                        {activeApp.hrNotes}
                      </p>
                    </div>
                    {applications.length > 1 && (
                      <select
                        value={selectedAppId}
                        onChange={(e) => setSelectedAppId(e.target.value)}
                        className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                      >
                        {applications.map((app) => (
                          <option key={app.id} value={app.id}>
                            {app.roleTitle} ({app.preferredCity})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Two-Column Workbench: 1. Upload Educational Docs, 2. Interview Calendar */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
                  {/* Left: Pre-Interview Educational & Identity Documents */}
                  <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-mono text-mono-sm text-primary">
                          PRE-INTERVIEW DOSSIER
                        </span>
                        <h3 className="font-headline text-title-lg text-on-surface">
                          Upload Education &amp; Required Documents
                        </h3>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {activeDocs.length} UPLOADED
                      </span>
                    </div>

                    {docFeedback && (
                      <div
                        role="status"
                        className={`p-3 rounded-md border font-body text-body-md ${
                          docFeedback.kind === 'ok'
                            ? 'bg-secondary-container text-on-secondary-container border-primary'
                            : 'bg-error-container text-on-error-container border-error'
                        }`}
                      >
                        {docFeedback.text}
                      </div>
                    )}

                    <form onSubmit={handleDocumentUpload} className="flex flex-col gap-gutter-sm">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Document Category *
                        </span>
                        <select
                          value={docCategory}
                          onChange={(e) => setDocCategory(e.target.value)}
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        >
                          {Object.entries(DOC_CATEGORY_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Document Title *
                        </span>
                        <input
                          required
                          type="text"
                          value={docTitle}
                          onChange={(e) => setDocTitle(e.target.value)}
                          placeholder="e.g., B.Tech ECE Degree Certificate & Final Marksheet"
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Select Document File (PDF, JPG, PNG, DOC, DOCX) *
                        </span>
                        <input
                          ref={docInputRef}
                          required
                          type="file"
                          accept=".pdf,.doc,.docx,.txt,image/*"
                          onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface file:mr-3 file:rounded file:border-0 file:bg-secondary-container file:px-3 file:py-1 file:font-label file:text-label-sm file:text-on-secondary-container"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Verification Notes (Optional)
                        </span>
                        <input
                          type="text"
                          value={docNotes}
                          onChange={(e) => setDocNotes(e.target.value)}
                          placeholder="University name, graduation year, or roll number..."
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={docSubmitting}
                        className="mt-1 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          upload_file
                        </span>
                        <span>
                          {docSubmitting ? 'Uploading Document...' : 'Upload Document Before Interview'}
                        </span>
                      </button>
                    </form>

                    {/* Uploaded Documents List */}
                    <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-2">
                      <span className="font-label text-label-md text-on-surface">
                        Uploaded Candidate Documents
                      </span>
                      {activeDocs.length === 0 ? (
                        <p className="font-body text-body-md text-on-surface-variant">
                          No documents uploaded yet. Upload your degree certificates, marksheets,
                          and ID proof before your interview date.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {activeDocs.map((doc) => (
                            <div
                              key={doc.id}
                              className="p-3 rounded-lg border border-outline-variant bg-surface-container-low flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0 flex flex-col gap-0.5">
                                <span className="font-mono text-mono-sm text-primary">
                                  {DOC_CATEGORY_LABELS[doc.docCategory] || doc.docCategory}
                                </span>
                                <span className="font-label text-label-md text-on-surface truncate">
                                  {doc.title}
                                </span>
                                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
                                  {doc.fileName} · {formatBytes(doc.fileSizeBytes)}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                {doc.fileDataUrl && (
                                  <a
                                    href={doc.fileDataUrl}
                                    download={doc.fileName}
                                    className="font-label text-label-sm text-primary hover:underline"
                                  >
                                    Download
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteDocument(doc.id)}
                                  className="font-label text-label-sm text-error hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Interview Calendar Booking -> Displayed on Employee Side */}
                  <div className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-mono text-mono-sm text-tertiary">
                          SYNCED TO EMPLOYEE SIDE CALENDAR
                        </span>
                        <h3 className="font-headline text-title-lg text-on-surface">
                          Schedule Your Interview Calendar
                        </h3>
                      </div>
                      <span className="material-symbols-outlined text-tertiary text-headline-sm" aria-hidden="true">
                        calendar_month
                      </span>
                    </div>

                    {activeSlot && (
                      <div className="p-gutter-md rounded-lg border border-primary bg-secondary-container/60 flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-primary tabular-nums">
                          CONFIRMED INTERVIEW SLOT · UUID {activeSlot.id}
                        </span>
                        <span className="font-headline text-title-md text-on-surface tabular-nums">
                          {activeSlot.interviewDate} · {activeSlot.interviewTime}
                        </span>
                        <span className="font-body text-body-md text-on-surface-variant">
                          Mode: {activeSlot.interviewMode}
                          {activeSlot.panelNotes ? ` · Notes: ${activeSlot.panelNotes}` : ''}
                        </span>
                      </div>
                    )}

                    {calFeedback && (
                      <div
                        role="status"
                        className={`p-3 rounded-md border font-body text-body-md ${
                          calFeedback.kind === 'ok'
                            ? 'bg-secondary-container text-on-secondary-container border-primary'
                            : 'bg-error-container text-on-error-container border-error'
                        }`}
                      >
                        {calFeedback.text}
                      </div>
                    )}

                    <form onSubmit={handleCalendarSubmit} className="flex flex-col gap-gutter-sm">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-on-surface">
                            Interview Date *
                          </span>
                          <input
                            required
                            type="date"
                            value={interviewDate}
                            onChange={(e) => setInterviewDate(e.target.value)}
                            className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                          />
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="font-label text-label-md text-on-surface">
                            Time Slot *
                          </span>
                          <select
                            value={interviewTime}
                            onChange={(e) => setInterviewTime(e.target.value)}
                            className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                          >
                            {TIME_SLOTS.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Interview Mode
                        </span>
                        <select
                          value={interviewMode}
                          onChange={(e) =>
                            setInterviewMode(
                              e.target.value as
                                | 'In-Person (Okhla HQ)'
                                | 'Video Call'
                                | 'Regional Hub'
                            )
                          }
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        >
                          <option value="In-Person (Okhla HQ)">In-Person (Okhla HQ)</option>
                          <option value="Video Call">Video Call</option>
                          <option value="Regional Hub">Regional Hub</option>
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-md text-on-surface">
                          Notes for STJ Interview Panel
                        </span>
                        <textarea
                          rows={3}
                          value={panelNotes}
                          onChange={(e) => setPanelNotes(e.target.value)}
                          placeholder="Mention arrival notes, notice period, or portfolio links..."
                          className="w-full rounded-md border border-outline-variant bg-surface-container-low px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={calSubmitting}
                        className="mt-1 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          event_available
                        </span>
                        <span>
                          {calSubmitting
                            ? 'Saving to Employee Calendar...'
                            : activeSlot
                              ? 'Update Interview Calendar Slot'
                              : 'Confirm Interview Calendar Slot'}
                        </span>
                      </button>
                    </form>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}
