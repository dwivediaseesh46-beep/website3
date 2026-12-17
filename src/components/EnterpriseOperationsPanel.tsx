import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AppRole, createFapiHeaders, useSavior, UserProfileType } from '../context/SaviorContext';
import { ResilientImage } from './ResilientImage';

interface CandidateApplication {
  id: string;
  roleTitle: string;
  fullName: string;
  email: string;
  phone: string;
  preferredCity: string;
  summary: string;
  resumeFileName: string;
  resumeDataUrl: string;
  profileType: 'recruitment';
  status: 'pending_hr' | 'interview_confirmed' | 'completed' | 'rejected';
  candidateUsername: string;
  confirmedBy: string;
  hrNotes: string;
  createdAt: string;
  confirmedAt: string | null;
}

interface CandidateDocument {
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

interface InterviewCalendarSlot {
  id: string;
  applicationId: string;
  candidateName: string;
  candidateEmail: string;
  roleTitle: string;
  interviewDate: string;
  interviewTime: string;
  interviewMode: string;
  panelNotes: string;
  status: string;
  documentCount: number;
  updatedAt: string;
}

interface VisitorPassRecord {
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

interface DirectoryUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  department: string;
  role: AppRole;
  profileType: UserProfileType;
  createdAt: string;
}

interface EmailDispatchItem {
  id: string;
  category: 'recruitment_interview' | 'visitor_pass';
  relatedId: string;
  recipientEmail: string;
  recipientName: string;
  usernameIssued: string;
  portalPath: string;
  subject: string;
  bodyPreview: string;
  sentBy: string;
  createdAt: string;
}

interface AdminSubmissionItem {
  referenceId: string;
  type: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

interface IssuedCredentialsNotice {
  category: 'recruitment' | 'visitor';
  recipientName: string;
  email: string;
  username: string;
  temporaryPassword: string;
  portalPath: string;
  subject: string;
}

type OpsTab = 'calendar' | 'hr_shortlist' | 'visit_gate' | 'governance';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function EnterpriseOperationsPanel() {
  const { authToken, currentUser } = useSavior();
  const location = useLocation();

  const isAdmin =
    currentUser?.role === 'tenantadmin' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'approver';
  const isTenantAdmin = currentUser?.role === 'tenantadmin';
  const isStaff = currentUser?.profileType === 'staff' && currentUser?.role !== 'visitor';

  const tabFromHash = useCallback((hash: string): OpsTab | null => {
    if (hash === '#visit-gate') return 'visit_gate';
    if (hash === '#hr-shortlist') return 'hr_shortlist';
    if (hash === '#crm-approvals') return 'governance';
    return null;
  }, []);

  const [activeTab, setActiveTab] = useState<OpsTab>(
    () => tabFromHash(location.hash) ?? 'calendar'
  );

  useEffect(() => {
    const t = tabFromHash(location.hash);
    if (t) setActiveTab(t);
  }, [location.hash, tabFromHash]);
  const [loading, setLoading] = useState(false);

  const [calendarSlots, setCalendarSlots] = useState<InterviewCalendarSlot[]>([]);
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [visitorPasses, setVisitorPasses] = useState<VisitorPassRecord[]>([]);
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [dispatches, setDispatches] = useState<EmailDispatchItem[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmissionItem[]>([]);

  // Candidate document inspection drawer/panel inside Interview Calendar
  const [inspectedAppId, setInspectedAppId] = useState<string | null>(null);
  const [inspectedDocs, setInspectedDocs] = useState<CandidateDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);

  // HR Confirmation / Gate Approval credential dispatch banner
  const [issuedNotice, setIssuedNotice] = useState<IssuedCredentialsNotice | null>(null);
  const [opsFeedback, setOpsFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [hrNotesDraft, setHrNotesDraft] = useState<Record<string, string>>({});

  // TenantAdmin new-user provisioning state
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newDept, setNewDept] = useState('Software & ZTA Engineering');
  const [newRole, setNewRole] = useState<AppRole>('viewer');
  const [newProfile, setNewProfile] = useState<UserProfileType>('staff');
  const [newPassword, setNewPassword] = useState('');

  const loadAll = useCallback(async () => {
    if (!authToken || !isStaff) return;
    setLoading(true);
    try {
      const headers = createFapiHeaders(authToken);
      const requests: Array<Promise<void>> = [
        fetch('/api/v3/recruitment/calendar', { headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { schedules?: InterviewCalendarSlot[] } | null) => {
            if (d?.schedules) setCalendarSlots(d.schedules);
          }),
        fetch('/api/v3/recruitment/applications', { headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { applications?: CandidateApplication[] } | null) => {
            if (d?.applications) setApplications(d.applications);
          }),
        fetch('/api/v3/visitors/requests', { headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((d: { passes?: VisitorPassRecord[] } | null) => {
            if (d?.passes) setVisitorPasses(d.passes);
          }),
      ];

      if (isAdmin) {
        requests.push(
          fetch('/api/v3/users', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { users?: DirectoryUser[] } | null) => {
              if (d?.users) setUsers(d.users);
            }),
          fetch('/api/v3/email-dispatches', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { dispatches?: EmailDispatchItem[] } | null) => {
              if (d?.dispatches) setDispatches(d.dispatches);
            }),
          fetch('/api/v3/submissions', { headers })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { submissions?: AdminSubmissionItem[] } | null) => {
              if (d?.submissions) setSubmissions(d.submissions);
            })
        );
      }

      await Promise.all(requests);
    } finally {
      setLoading(false);
    }
  }, [authToken, isAdmin, isStaff]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const inspectCandidateDocuments = async (appId: string) => {
    if (!authToken) return;
    if (inspectedAppId === appId) {
      setInspectedAppId(null);
      return;
    }
    setInspectedAppId(appId);
    setDocsLoading(true);
    try {
      const res = await fetch(
        `/api/v3/recruitment/documents/by-application/${encodeURIComponent(appId)}`,
        { headers: createFapiHeaders(authToken) }
      );
      if (res.ok) {
        const data = (await res.json()) as { documents?: CandidateDocument[] };
        setInspectedDocs(data.documents ?? []);
      }
    } finally {
      setDocsLoading(false);
    }
  };

  const handleConfirmInterview = async (app: CandidateApplication) => {
    if (!authToken || !isAdmin) return;
    setOpsFeedback(null);
    try {
      const res = await fetch(
        `/api/v3/recruitment/applications/${encodeURIComponent(app.id)}/confirm-interview`,
        {
          method: 'POST',
          headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ hrNotes: hrNotesDraft[app.id] || '' }),
        }
      );
      const data = (await res.json()) as {
        application?: CandidateApplication;
        emailDispatch?: EmailDispatchItem;
        issuedCredentials?: {
          email: string;
          username: string;
          temporaryPassword: string;
          portalPath: string;
        };
        error?: string;
      };
      if (!res.ok || !data.application || !data.issuedCredentials) {
        setOpsFeedback({ kind: 'err', text: data.error || 'Could not confirm candidate.' });
        return;
      }

      setApplications((prev) =>
        prev.map((item) => (item.id === app.id ? data.application! : item))
      );
      if (data.emailDispatch) {
        setDispatches((prev) => [data.emailDispatch!, ...prev]);
      }
      setIssuedNotice({
        category: 'recruitment',
        recipientName: app.fullName,
        email: data.issuedCredentials.email,
        username: data.issuedCredentials.username,
        temporaryPassword: data.issuedCredentials.temporaryPassword,
        portalPath: data.issuedCredentials.portalPath,
        subject: data.emailDispatch?.subject || 'STJ Interview Confirmed',
      });
      setOpsFeedback({
        kind: 'ok',
        text: `Interview confirmed for ${app.fullName}. Candidate credentials generated and dispatched to ${app.email}.`,
      });
      void loadAll();
    } catch {
      setOpsFeedback({ kind: 'err', text: 'Network error confirming interview.' });
    }
  };

  const handleApproveVisitor = async (passItem: VisitorPassRecord) => {
    if (!authToken || !isAdmin) return;
    setOpsFeedback(null);
    try {
      const res = await fetch(
        `/api/v3/visitors/requests/${encodeURIComponent(passItem.id)}/approve`,
        {
          method: 'POST',
          headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        }
      );
      const data = (await res.json()) as {
        passRequest?: VisitorPassRecord;
        emailDispatch?: EmailDispatchItem;
        issuedCredentials?: {
          email: string;
          username: string;
          temporaryPassword: string;
          portalPath: string;
        };
        error?: string;
      };
      if (!res.ok || !data.passRequest || !data.issuedCredentials) {
        setOpsFeedback({ kind: 'err', text: data.error || 'Could not approve visitor pass.' });
        return;
      }

      setVisitorPasses((prev) =>
        prev.map((item) => (item.id === passItem.id ? data.passRequest! : item))
      );
      if (data.emailDispatch) {
        setDispatches((prev) => [data.emailDispatch!, ...prev]);
      }
      setIssuedNotice({
        category: 'visitor',
        recipientName: passItem.fullName,
        email: data.issuedCredentials.email,
        username: data.issuedCredentials.username,
        temporaryPassword: data.issuedCredentials.temporaryPassword,
        portalPath: data.issuedCredentials.portalPath,
        subject: data.emailDispatch?.subject || 'STJ Visitor Pass Approved',
      });
      setOpsFeedback({
        kind: 'ok',
        text: `Visitor Pass approved for ${passItem.fullName}. Visit Zone link, username, and password dispatched to ${passItem.email}.`,
      });
      void loadAll();
    } catch {
      setOpsFeedback({ kind: 'err', text: 'Network error approving visitor pass.' });
    }
  };

  const handleRejectVisitor = async (passId: string) => {
    if (!authToken || !isAdmin) return;
    const res = await fetch(
      `/api/v3/visitors/requests/${encodeURIComponent(passId)}/reject`,
      {
        method: 'POST',
        headers: createFapiHeaders(authToken),
      }
    );
    if (res.ok) {
      const data = (await res.json()) as { passRequest?: VisitorPassRecord };
      if (data.passRequest) {
        setVisitorPasses((prev) =>
          prev.map((item) => (item.id === passId ? data.passRequest! : item))
        );
      }
    }
  };

  const handleUpdateUserRole = async (
    userId: string,
    role: AppRole,
    profileType: UserProfileType
  ) => {
    if (!authToken || !isTenantAdmin) return;
    setOpsFeedback(null);
    const res = await fetch(`/api/v3/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ role, profileType }),
    });
    const data = (await res.json()) as { user?: DirectoryUser; error?: string };
    if (!res.ok || !data.user) {
      setOpsFeedback({ kind: 'err', text: data.error || 'Could not update role.' });
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === userId ? data.user! : u)));
    setOpsFeedback({
      kind: 'ok',
      text: `Updated ${data.user.fullName} to role "${data.user.role}" (${data.user.profileType} profile).`,
    });
  };

  const handleProvisionUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !isTenantAdmin) return;
    setOpsFeedback(null);
    const res = await fetch('/api/v3/settings/users', {
      method: 'POST',
      headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        fullName: newFullName.trim(),
        email: newEmail.trim(),
        department: newDept,
        role: newRole,
        profileType: newProfile,
        password: newPassword,
      }),
    });
    const data = (await res.json()) as { user?: DirectoryUser; error?: string };
    if (!res.ok || !data.user) {
      setOpsFeedback({ kind: 'err', text: data.error || 'Could not provision user.' });
      return;
    }
    setUsers((prev) => [data.user!, ...prev]);
    setNewFullName('');
    setNewEmail('');
    setNewPassword('');
    setOpsFeedback({
      kind: 'ok',
      text: `Provisioned ${data.user.fullName} with role "${data.user.role}" and profile "${data.user.profileType}".`,
    });
  };

  if (!currentUser || !isStaff) {
    return null;
  }

  return (
    <div
      id="ops-panel"
      className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-lg"
    >
      {/* Header + Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-outline-variant pb-gutter-md">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-mono-sm text-primary uppercase">
            FINANCE-GRADE API 3.0 · INTERVIEW CALENDAR, HR SHORTLISTING &amp; VISIT ZONE CONTROL
          </span>
          <h3 className="font-headline text-title-lg text-on-surface">
            Enterprise HR, Calendar &amp; Security Gate Desk
          </h3>
        </div>

        <div
          role="tablist"
          aria-label="Enterprise Operations Tabs"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'calendar'}
            onClick={() => setActiveTab('calendar')}
            className={`px-3 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
              activeTab === 'calendar'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Interview Calendar ({calendarSlots.length})
          </button>

          {isAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hr_shortlist'}
              onClick={() => setActiveTab('hr_shortlist')}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
                activeTab === 'hr_shortlist'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              HR Candidate Shortlist ({applications.length})
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'visit_gate'}
            onClick={() => setActiveTab('visit_gate')}
            className={`px-3 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
              activeTab === 'visit_gate'
                ? 'bg-primary text-on-primary shadow-sm'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Visit Zone Gate ({visitorPasses.length})
          </button>

          {isAdmin && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'governance'}
              onClick={() => setActiveTab('governance')}
              className={`px-3 py-1.5 rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
                activeTab === 'governance'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              4-Role Directory &amp; Ledger
            </button>
          )}
        </div>
      </div>

      {opsFeedback && (
        <div
          role="status"
          className={`p-3 rounded-md border font-body text-body-md ${
            opsFeedback.kind === 'ok'
              ? 'bg-secondary-container text-on-secondary-container border-primary'
              : 'bg-error-container text-on-error-container border-error'
          }`}
        >
          {opsFeedback.text}
        </div>
      )}

      {/* Issued Credentials Email Preview Card (Displayed immediately after HR confirms or Admin approves) */}
      {issuedNotice && (
        <div className="p-gutter-lg rounded-xl border border-primary bg-secondary-container/50 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-mono-sm text-primary uppercase">
              EMAIL DISPATCHED TO {issuedNotice.email}
            </span>
            <button
              type="button"
              onClick={() => setIssuedNotice(null)}
              className="font-label text-label-sm text-on-surface-variant hover:text-on-surface"
            >
              Dismiss
            </button>
          </div>
          <h4 className="font-headline text-title-md text-on-surface">{issuedNotice.subject}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-surface-container-lowest border border-outline-variant font-mono text-mono-sm tabular-nums">
            <div>
              <span className="text-on-surface-variant block">LOGIN USERNAME</span>
              <span className="text-on-surface font-medium">{issuedNotice.username}</span>
            </div>
            <div>
              <span className="text-on-surface-variant block">ISSUED PASSWORD</span>
              <span className="text-primary font-medium">{issuedNotice.temporaryPassword}</span>
            </div>
            <div>
              <span className="text-on-surface-variant block">PORTAL LINK</span>
              <Link to={issuedNotice.portalPath} className="text-primary hover:underline break-all">
                {issuedNotice.portalPath}
              </Link>
            </div>
          </div>
        </div>
      )}

      {loading && (
        <p className="font-mono text-mono-sm text-on-surface-variant">
          Syncing SQLite recruitment, calendar, and visit zone records...
        </p>
      )}

      {/* TAB 1: Employee Side Interview Calendar & Candidate Educational Documents */}
      {activeTab === 'calendar' && (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-body text-body-md text-on-surface-variant">
              Interview calendar slots scheduled by shortlisted Recruitment candidates appear here
              automatically for STJ employees and HR reviewers. Inspect pre-interview educational
              certificates before each candidate arrives.
            </p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="font-label text-label-sm text-primary hover:underline shrink-0"
            >
              Refresh Calendar
            </button>
          </div>

          {calendarSlots.length === 0 ? (
            <div className="p-gutter-lg rounded-lg border border-outline-variant bg-surface-container-low text-on-surface-variant font-body text-body-md">
              No interview calendar dates booked yet. Once HR confirms a candidate&apos;s resume and
              the candidate sets their interview slot in the Recruitment Portal, it displays here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
              {calendarSlots.map((slot) => (
                <article
                  key={slot.id}
                  className="h-full rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md flex flex-col justify-between gap-3"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
                      <span className="text-primary">
                        {slot.interviewDate} · {slot.interviewTime}
                      </span>
                      <span className="text-tertiary uppercase">{slot.status}</span>
                    </div>
                    <h4 className="font-headline text-title-md text-on-surface">
                      {slot.candidateName}
                    </h4>
                    <span className="font-mono text-mono-sm text-on-surface-variant">
                      PROFILE: RECRUITMENT · {slot.roleTitle}
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      Mode: {slot.interviewMode} · {slot.candidateEmail}
                    </span>
                    {slot.panelNotes && (
                      <p className="font-body text-body-md text-on-surface-variant">
                        Note: {slot.panelNotes}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                      {slot.documentCount} Pre-Interview Docs
                    </span>
                    <button
                      type="button"
                      onClick={() => void inspectCandidateDocuments(slot.applicationId)}
                      className="font-label text-label-sm text-primary hover:underline whitespace-nowrap"
                    >
                      {inspectedAppId === slot.applicationId
                        ? 'Hide Documents'
                        : 'Inspect Documents →'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Pre-Interview Candidate Documents Viewer */}
          {inspectedAppId && (
            <div className="rounded-xl border border-primary bg-surface-container-low p-gutter-lg flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-outline-variant pb-2">
                <span className="font-headline text-title-md text-on-surface">
                  Candidate Pre-Interview Educational &amp; Verification Documents
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedAppId(null)}
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  Close
                </button>
              </div>
              {docsLoading ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  Loading uploaded candidate documents...
                </p>
              ) : inspectedDocs.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  Candidate has not uploaded educational documents yet for this application.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {inspectedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-lg border border-outline-variant bg-surface-container-lowest flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex flex-col gap-0.5">
                        <span className="font-mono text-mono-sm text-primary uppercase">
                          {doc.docCategory.replace(/_/g, ' ')}
                        </span>
                        <span className="font-label text-label-md text-on-surface truncate">
                          {doc.title}
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
                          {doc.fileName} · {formatBytes(doc.fileSizeBytes)}
                        </span>
                      </div>
                      {doc.fileDataUrl && (
                        <a
                          href={doc.fileDataUrl}
                          download={doc.fileName}
                          className="px-3 py-1.5 rounded bg-secondary-container text-on-secondary-container font-label text-label-sm hover:bg-primary hover:text-on-primary transition-colors shrink-0"
                        >
                          Download
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: HR Candidate Shortlist & Interview Confirmation (Admin / TenantAdmin) */}
      {activeTab === 'hr_shortlist' && isAdmin && (
        <div className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-on-surface-variant">
            Review resumes submitted on the Careers page (tagged with a{' '}
            <strong>Recruitment</strong> profile). Confirming a candidate for interview generates
            their JWT login username and password and dispatches the Candidate Portal link to their
            registered email ID.
          </p>

          {applications.length === 0 ? (
            <div className="p-gutter-lg rounded-lg border border-outline-variant bg-surface-container-low text-on-surface-variant font-body text-body-md">
              No candidate applications submitted yet. Submissions from the Careers page will appear
              here.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {applications.map((app) => (
                <article
                  key={app.id}
                  className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm tabular-nums">
                        <span
                          className={
                            app.status === 'interview_confirmed' ? 'text-primary' : 'text-tertiary'
                          }
                        >
                          {app.status.replace(/_/g, ' ').toUpperCase()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-on-surface-variant">PROFILE: RECRUITMENT</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-on-surface-variant">UUID {app.id}</span>
                      </div>
                      <h4 className="font-headline text-title-md text-on-surface">
                        {app.fullName} — {app.roleTitle}
                      </h4>
                      <span className="font-body text-body-md text-on-surface-variant">
                        {app.email} · {app.phone} · {app.preferredCity}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {app.resumeDataUrl && (
                        <a
                          href={app.resumeDataUrl}
                          download={app.resumeFileName || 'resume.pdf'}
                          className="px-3 py-1.5 rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-sm text-primary hover:border-primary"
                        >
                          Download Resume
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => void inspectCandidateDocuments(app.id)}
                        className="px-3 py-1.5 rounded-md border border-outline-variant bg-surface-container-lowest font-label text-label-sm text-on-surface hover:border-primary"
                      >
                        Docs
                      </button>
                    </div>
                  </div>

                  <p className="font-body text-body-md text-on-surface-variant">{app.summary}</p>

                  <div className="pt-2 border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <input
                      type="text"
                      value={hrNotesDraft[app.id] ?? app.hrNotes ?? ''}
                      onChange={(e) =>
                        setHrNotesDraft((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      placeholder="Optional HR panel note / interview instructions..."
                      className="flex-1 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 font-body text-body-md text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() => void handleConfirmInterview(app)}
                      className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap shrink-0"
                    >
                      {app.status === 'interview_confirmed'
                        ? 'Re-Issue Candidate Login'
                        : 'Confirm Interview & Send Login'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Visit Zone Gate Control (Approve Visitor Requests -> Send Email Link & Credentials) */}
      {activeTab === 'visit_gate' && (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-body text-body-md text-on-surface-variant">
              Visitors register in the Visit Zone. When Admin approves a visit request, a Visitor
              login (username, password, and Visit Zone confirmation link) is sent so the visitor
              can upload their photo and confirm visit hours.
            </p>
            <Link
              to="/visitor-pass"
              className="font-label text-label-sm text-primary hover:underline shrink-0"
            >
              Open Public Visit Zone →
            </Link>
          </div>

          {visitorPasses.length === 0 ? (
            <div className="p-gutter-lg rounded-lg border border-outline-variant bg-surface-container-low text-on-surface-variant font-body text-body-md">
              No Visit Zone pass requests logged yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
              {visitorPasses.map((pass) => (
                <article
                  key={pass.id}
                  className="h-full rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    {pass.photoDataUrl ? (
                      <ResilientImage
                        src={pass.photoDataUrl}
                        alt={pass.fullName}
                        fallbackTitle={pass.fullName}
                        className="w-16 h-16 rounded-md object-cover border border-outline-variant shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-md bg-surface-container border border-outline-variant flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">
                          person
                        </span>
                      </div>
                    )}
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span
                        className={`font-mono text-mono-sm uppercase ${
                          pass.status === 'confirmed'
                            ? 'text-primary'
                            : pass.status === 'rejected'
                              ? 'text-error'
                              : 'text-tertiary'
                        }`}
                      >
                        {pass.status.replace(/_/g, ' ')}
                      </span>
                      <h4 className="font-headline text-title-md text-on-surface truncate">
                        {pass.fullName}
                      </h4>
                      <span className="font-body text-body-md text-on-surface-variant truncate">
                        {pass.email} · {pass.phone}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        UUID {pass.id}
                      </span>
                    </div>
                  </div>

                  <div className="text-body-md font-body text-on-surface-variant flex flex-col gap-1">
                    <span>
                      <strong>Department:</strong> {pass.departmentToVisit}
                    </span>
                    <span>
                      <strong>Purpose of Visit:</strong> {pass.purposeOfVisit}
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">
                      Visit: {pass.preferredDate} · {pass.requestedTime} · {pass.visitHours}
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums">
                      Requested: {new Date(pass.requestedAt).toLocaleString()}
                    </span>
                  </div>

                  {isAdmin && (
                    <div className="pt-2 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        {pass.visitorUsername ? `User: ${pass.visitorUsername}` : 'Awaiting approval'}
                      </span>
                      <div className="flex items-center gap-2">
                        {pass.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => void handleApproveVisitor(pass)}
                            className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container transition-colors"
                          >
                            {pass.status === 'pending_approval'
                              ? 'Approve & Send Login'
                              : 'Re-Send Login'}
                          </button>
                        )}
                        {pass.status === 'pending_approval' && (
                          <button
                            type="button"
                            onClick={() => void handleRejectVisitor(pass.id)}
                            className="px-3 py-1.5 rounded-md border border-error text-error font-label text-label-sm hover:bg-error-container"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: 4-Role Governance (tenantadmin, admin, viewer, visitor) + Email & Submission Ledgers */}
      {activeTab === 'governance' && isAdmin && (
        <div className="flex flex-col gap-gutter-xl">
          {/* Provision New Account (TenantAdmin Only) */}
          {isTenantAdmin && (
            <form
              onSubmit={handleProvisionUser}
              className="p-gutter-md rounded-xl border border-outline-variant bg-surface-container-low grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                <span className="font-headline text-title-md text-on-surface">
                  TenantAdmin Account Provisioning (4 RBAC Roles + Profile)
                </span>
                <span className="font-mono text-mono-sm text-primary">
                  TENANTADMIN · ADMIN · APPROVER · CUSTOMER · VENDOR · VIEWER · VISITOR
                </span>
              </div>

              <input
                required
                type="text"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Full Name *"
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
              <input
                required
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email ID *"
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Password (min 8 chars) *"
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
              <input
                type="text"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                placeholder="Department"
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as AppRole)}
                className="rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
              >
                <option value="tenantadmin">Role: tenantadmin</option>
                <option value="admin">Role: admin</option>
                <option value="approver">Role: approver</option>
                <option value="customer">Role: customer</option>
                <option value="vendor">Role: vendor</option>
                <option value="viewer">Role: viewer</option>
                <option value="visitor">Role: visitor</option>
              </select>
              <div className="flex gap-2">
                <select
                  value={newProfile}
                  onChange={(e) => setNewProfile(e.target.value as UserProfileType)}
                  className="flex-1 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface"
                >
                  <option value="staff">Profile: staff</option>
                  <option value="recruitment">Profile: recruitment</option>
                  <option value="visitor">Profile: visitor</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-primary text-on-primary font-label text-label-md hover:bg-primary-container whitespace-nowrap"
                >
                  Add User
                </button>
              </div>
            </form>
          )}

          {/* User Directory Table */}
          <div className="overflow-x-auto">
            <h4 className="font-headline text-title-md text-on-surface pb-2">
              Users, Roles &amp; Profiles ({users.length})
            </h4>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant font-mono text-mono-sm text-on-surface-variant">
                  <th className="py-2 pr-4">User / Username</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Profile</th>
                  <th className="py-2">UUID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-md">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4">
                      <span className="font-medium text-on-surface block">{u.fullName}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        {u.username}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-on-surface-variant">{u.email}</td>
                    <td className="py-2.5 pr-4">
                      {isTenantAdmin ? (
                        <select
                          aria-label={`Role for ${u.fullName}`}
                          value={u.role}
                          onChange={(e) =>
                            void handleUpdateUserRole(u.id, e.target.value as AppRole, u.profileType)
                          }
                          className="rounded border border-outline-variant bg-surface-container-low px-2 py-1 font-mono text-mono-sm text-on-surface"
                        >
                          <option value="tenantadmin">tenantadmin</option>
                          <option value="admin">admin</option>
                          <option value="approver">approver</option>
                          <option value="customer">customer</option>
                          <option value="vendor">vendor</option>
                          <option value="viewer">viewer</option>
                          <option value="visitor">visitor</option>
                        </select>
                      ) : (
                        <span className="font-mono text-mono-sm uppercase text-primary">
                          {u.role}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      {isTenantAdmin ? (
                        <select
                          aria-label={`Profile for ${u.fullName}`}
                          value={u.profileType}
                          onChange={(e) =>
                            void handleUpdateUserRole(
                              u.id,
                              u.role,
                              e.target.value as UserProfileType
                            )
                          }
                          className="rounded border border-outline-variant bg-surface-container-low px-2 py-1 font-mono text-mono-sm text-on-surface"
                        >
                          <option value="staff">staff</option>
                          <option value="recruitment">recruitment</option>
                          <option value="visitor">visitor</option>
                        </select>
                      ) : (
                        <span className="font-mono text-mono-sm uppercase text-on-surface">
                          {u.profileType}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                      {u.id}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Dispatched Email Audit Table */}
          <div className="overflow-x-auto">
            <h4 className="font-headline text-title-md text-on-surface pb-2">
              Dispatched Candidate &amp; Visitor Credential Emails ({dispatches.length})
            </h4>
            {dispatches.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                No credential emails dispatched yet.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant font-mono text-mono-sm text-on-surface-variant">
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Recipient</th>
                    <th className="py-2 pr-4">Username Issued</th>
                    <th className="py-2 pr-4">Portal Link</th>
                    <th className="py-2">Dispatched</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {dispatches.slice(0, 20).map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 pr-4 font-mono text-mono-sm uppercase text-primary">
                        {d.category.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2 pr-4">
                        {d.recipientName} ({d.recipientEmail})
                      </td>
                      <td className="py-2 pr-4 font-mono text-mono-sm text-on-surface">
                        {d.usernameIssued}
                      </td>
                      <td className="py-2 pr-4 font-mono text-mono-sm">
                        <Link to={d.portalPath} className="text-primary hover:underline">
                          Open Link
                        </Link>
                      </td>
                      <td className="py-2 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {new Date(d.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Enterprise Submissions UUID Ledger */}
          <div className="overflow-x-auto">
            <h4 className="font-headline text-title-md text-on-surface pb-2">
              SQLite Enterprise Submissions Ledger ({submissions.length})
            </h4>
            {submissions.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">
                No CRM, AMC, Recruitment, or Visitor records persisted yet.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant font-mono text-mono-sm text-on-surface-variant">
                    <th className="py-2 pr-4">Reference UUID</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Contact</th>
                    <th className="py-2">Submitted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant font-body text-body-md">
                  {submissions.slice(0, 20).map((sub) => {
                    const contact =
                      (typeof sub.payload.name === 'string' && sub.payload.name) ||
                      (typeof sub.payload.fullName === 'string' && sub.payload.fullName) ||
                      (typeof sub.payload.email === 'string' && sub.payload.email) ||
                      'Enterprise Lead';
                    return (
                      <tr key={sub.referenceId}>
                        <td className="py-2 pr-4 font-mono text-mono-sm text-primary tabular-nums">
                          {sub.referenceId}
                        </td>
                        <td className="py-2 pr-4 font-mono text-mono-sm uppercase text-on-surface">
                          {sub.type.replace(/_/g, ' ')}
                        </td>
                        <td className="py-2 pr-4 text-on-surface">{contact}</td>
                        <td className="py-2 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                          {new Date(sub.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
