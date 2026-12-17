import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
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

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const BANK_ACCT_RE = /^[0-9]{9,18}$/;

type DocSlot = {
  fileName: string;
  mimeType: string;
  dataUrl: string;
  fileSizeBytes: number;
};

const EMPTY_SLOT: DocSlot = { fileName: '', mimeType: '', dataUrl: '', fileSizeBytes: 0 };

type EducationEntry = DocSlot & { id: string; title: string };

type BankForm = {
  accountHolderName: string;
  accountNumber: string;
  confirmAccountNumber: string;
  ifscCode: string;
  bankName: string;
  branch: string;
};

const FIELD_ID = (k: string) => `cand-doc-${k}`;

function validateBank(b: BankForm): Partial<Record<keyof BankForm, string>> {
  const e: Partial<Record<keyof BankForm, string>> = {};
  if (!b.accountHolderName.trim()) e.accountHolderName = 'Account holder name is required.';
  else if (b.accountHolderName.trim().length < 3) e.accountHolderName = 'Account holder name must be at least 3 characters.';
  if (!b.accountNumber) e.accountNumber = 'Bank account number is required.';
  else if (!BANK_ACCT_RE.test(b.accountNumber)) e.accountNumber = 'Account number must be 9–18 digits.';
  if (!b.confirmAccountNumber) e.confirmAccountNumber = 'Please re-enter the account number to confirm.';
  else if (b.confirmAccountNumber !== b.accountNumber) e.confirmAccountNumber = 'Account numbers do not match.';
  if (!b.ifscCode) e.ifscCode = 'IFSC code is required.';
  else if (!IFSC_RE.test(b.ifscCode)) e.ifscCode = 'Invalid IFSC format. Example: SBIN0123456.';
  return e;
}

export function CandidateDocumentsPage() {
  const { authToken, currentUser } = useSavior();

  const [applications, setApplications] = useState<PortalApplication[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);

  const [education, setEducation] = useState<EducationEntry[]>([]);
  const [pan, setPan] = useState<DocSlot>(EMPTY_SLOT);
  const [dl, setDl] = useState<DocSlot>(EMPTY_SLOT);
  const [photo, setPhoto] = useState<DocSlot>(EMPTY_SLOT);
  const [cheque, setCheque] = useState<DocSlot>(EMPTY_SLOT);
  const [bank, setBank] = useState<BankForm>({
    accountHolderName: '', accountNumber: '', confirmAccountNumber: '', ifscCode: '', bankName: '', branch: '',
  });
  const [bankTouched, setBankTouched] = useState<Partial<Record<keyof BankForm, boolean>>>({});
  const [bankErrors, setBankErrors] = useState<Partial<Record<keyof BankForm, string>>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState(false);

  const loadPortal = useCallback(async () => {
    if (!authToken) return;
    setPortalLoading(true);
    try {
      const res = await fetch('/api/v3/recruitment/my-portal', {
        headers: createFapiHeaders(authToken),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { applications?: PortalApplication[] };
      const apps = data.applications ?? [];
      setApplications(apps);
      if (apps.length > 0) {
        setSelectedAppId((prev) => prev || apps[0].id);
      }
    } finally {
      setPortalLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (authToken && currentUser) {
      void loadPortal();
    }
  }, [authToken, currentUser, loadPortal]);

  const activeApp = applications.find((a) => a.id === selectedAppId) ?? applications[0] ?? null;

  const readSlot = (file: File, kind: 'photo' | 'doc', onDone: (slot: DocSlot) => void, onErr: (m: string) => void) => {
    const allowed = kind === 'photo' ? ALLOWED_PHOTO_MIMES : ALLOWED_DOC_MIMES;
    if (!allowed.includes(file.type)) {
      onErr(kind === 'photo' ? 'Photograph must be JPG, PNG or WebP.' : 'Only PDF, JPG, PNG or WEBP files are accepted.');
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      onErr('File is larger than 5 MB. Please upload a smaller file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      onDone({ fileName: file.name, mimeType: file.type, dataUrl: reader.result as string, fileSizeBytes: file.size });
    reader.onerror = () => onErr('Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const handleSlotPick = (slotKey: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileErrors((prev) => ({ ...prev, [slotKey]: '' }));
    const done = (s: DocSlot) => {
      if (slotKey === 'pan') setPan(s);
      else if (slotKey === 'dl') setDl(s);
      else if (slotKey === 'photo') setPhoto(s);
      else if (slotKey === 'cheque') setCheque(s);
    };
    readSlot(file, slotKey === 'photo' ? 'photo' : 'doc', done, (m) =>
      setFileErrors((prev) => ({ ...prev, [slotKey]: m }))
    );
  };

  const clearSlot = (slotKey: string) => {
    setFileErrors((prev) => ({ ...prev, [slotKey]: '' }));
    if (slotKey === 'pan') setPan(EMPTY_SLOT);
    else if (slotKey === 'dl') setDl(EMPTY_SLOT);
    else if (slotKey === 'photo') setPhoto(EMPTY_SLOT);
    else if (slotKey === 'cheque') setCheque(EMPTY_SLOT);
  };

  const addEducationEntry = () => {
    setEducation((prev) => [
      ...prev,
      { id: `${Date.now()}-${prev.length}`, title: '', fileName: '', mimeType: '', dataUrl: '', fileSizeBytes: 0 },
    ]);
  };

  const handleEducationFile = (id: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileErrors((prev) => ({ ...prev, [`edu-${id}`]: '' }));
    readSlot(
      file,
      'doc',
      (s) => setEducation((prev) => prev.map((en) => (en.id === id ? { ...en, ...s, title: en.title || file.name } : en))),
      (m) => setFileErrors((prev) => ({ ...prev, [`edu-${id}`]: m }))
    );
  };

  const setBankField = (key: keyof BankForm, raw: string) => {
    let value = raw;
    if (key === 'accountNumber' || key === 'confirmAccountNumber') value = raw.replace(/\D/g, '').slice(0, 18);
    else if (key === 'ifscCode') value = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11);
    setBank((prev) => ({ ...prev, [key]: value }));
    if (bankTouched[key] || bankErrors[key]) {
      setBankErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurBank = (key: keyof BankForm) => {
    setBankTouched((prev) => ({ ...prev, [key]: true }));
    setBankErrors(validateBank(bank));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    setBanner(null);
    setSaved(false);

    const bankValidation = validateBank(bank);
    setBankErrors(bankValidation);
    setBankTouched({ accountHolderName: true, accountNumber: true, confirmAccountNumber: true, ifscCode: true, bankName: true, branch: true });

    const missingEduTitle = education.find((en) => en.dataUrl && !en.title.trim());
    let errorText = '';
    if (!photo.dataUrl) errorText = 'Please upload your photograph.';
    else if (!cheque.dataUrl) errorText = 'Please upload your cancelled cheque / bank statement.';
    else if (education.length === 0) errorText = 'Please add at least one education document.';
    else if (missingEduTitle) errorText = 'Give every education document a title (e.g. B.Tech Degree).';
    else if (Object.keys(bankValidation).length > 0) errorText = 'Please fix the highlighted bank fields and resubmit.';

    if (errorText) {
      setBanner({ kind: 'err', text: errorText });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/v3/recruitment/candidate-documents', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          applicationId: activeApp.id,
          education: education.map((en) => ({
            title: en.title.trim(),
            fileName: en.fileName,
            mimeType: en.mimeType,
            dataUrl: en.dataUrl,
            fileSizeBytes: en.fileSizeBytes,
          })),
          pan: pan.dataUrl ? pan : null,
          dl: dl.dataUrl ? dl : null,
          photo,
          cancelledCheque: cheque,
          bank: {
            accountHolderName: bank.accountHolderName.trim(),
            accountNumber: bank.accountNumber,
            ifscCode: bank.ifscCode,
            bankName: bank.bankName.trim(),
            branch: bank.branch.trim(),
          },
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        const errTxt =
          typeof data?.error === 'string' ? data.error : data?.error?.error || data?.message || 'Could not save candidate documents.';
        setBanner({ kind: 'err', text: errTxt });
        return;
      }
      setSaved(true);
      setBanner({ kind: 'ok', text: 'Candidate documents saved to your record. HR can now verify your dossier.' });
    } catch {
      setBanner({ kind: 'err', text: 'Network error saving candidate documents.' });
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = (key: keyof BankForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${(key === 'accountNumber' || key === 'confirmAccountNumber') ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      bankTouched[key] && bankErrors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const bankFieldError = (key: keyof BankForm) =>
    bankTouched[key] && bankErrors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {bankErrors[key]}
      </p>
    ) : null;

  const bankAriaFor = (key: keyof BankForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': bankTouched[key] && bankErrors[key] ? true : undefined,
    'aria-describedby': bankTouched[key] && bankErrors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

  const eyeBtn = (key: string) => (
    <button
      type="button"
      onClick={() => setVisible((prev) => ({ ...prev, [key]: !prev[key] }))}
      aria-label={visible[key] ? 'Hide value' : 'Show value'}
      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors"
    >
      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
        {visible[key] ? 'visibility_off' : 'visibility'}
      </span>
    </button>
  );

  const SectionTitle = ({ n, title, optional }: { n: number; title: string; optional?: boolean }) => (
    <div className="sm:col-span-2 flex items-center gap-2 pt-2">
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary font-label text-label-sm shrink-0">
        {n}
      </span>
      <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
      {optional && (
        <span className="font-mono text-mono-xs uppercase text-on-surface-variant">optional — fill if applicable</span>
      )}
      <span className="flex-1 border-t border-outline-variant" aria-hidden="true" />
    </div>
  );

  const labelCls = 'font-label text-label-md text-on-surface';

  const UploadSlot = ({
    slotKey,
    label,
    hint,
    required,
    icon,
    slot,
    preview,
  }: {
    slotKey: string;
    label: string;
    hint: string;
    required?: boolean;
    icon: string;
    slot: DocSlot;
    preview?: boolean;
  }) => (
    <div className="flex flex-col gap-2">
      <span className={labelCls}>
        {label}{' '}
        {required ? <span className="text-error">*</span> : <span className="text-on-surface-variant">(Optional)</span>}
      </span>
      <label
        htmlFor={FIELD_ID(slotKey)}
        className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer h-full"
      >
        <input
          id={FIELD_ID(slotKey)}
          type="file"
          accept={slotKey === 'photo' ? 'image/jpeg,image/png,image/webp' : '.pdf,.jpg,.jpeg,.png,.webp'}
          onChange={handleSlotPick(slotKey)}
          className="sr-only"
        />
        <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
          {icon}
        </span>
        <p className="font-body text-body-sm text-on-surface-variant text-center">{hint}</p>
        {slot.dataUrl && (
          <span className="flex items-center gap-3">
            {preview && (
              <img src={slot.dataUrl} alt={label} className="w-14 h-14 rounded-md object-cover border border-outline-variant" />
            )}
            <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                attach_file
              </span>
              {slot.fileName}
              <span className="text-on-surface-variant shrink-0">({(slot.fileSizeBytes / 1024).toFixed(1)} KB)</span>
            </span>
          </span>
        )}
      </label>
      {slot.fileName && (
        <button
          type="button"
          onClick={() => clearSlot(slotKey)}
          className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            delete
          </span>
          Remove file
        </button>
      )}
      {fileErrors[slotKey] && (
        <p role="alert" className="font-body text-body-sm text-error">
          {fileErrors[slotKey]}
        </p>
      )}
    </div>
  );

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Candidate Document Vault
            </span>
            <Link
              to="/recruitment-portal"
              className="font-label text-label-md text-primary hover:underline"
            >
              Recruitment Portal →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Document Upload — Education, PAN, Photo &amp; Bank
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Upload your complete candidate dossier — education documents, PAN, driving licence,
            photograph, bank details and cancelled cheque — saved against your HR-approved
            application for joining verification.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section">
        {portalLoading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">
            Loading your approved application…
          </p>
        ) : !activeApp ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-2 max-w-2xl mx-auto">
            <span className="font-headline text-title-lg text-on-surface">
              No Approved Application Yet
            </span>
            <p className="font-body text-body-md text-on-surface-variant">
              Document upload unlocks once HR confirms your resume in Employee Zone. Your approved
              application will appear here automatically.
            </p>
            <Link
              to="/recruitment-portal"
              className="mt-2 inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline self-start"
            >
              <span>Go to Recruitment Portal</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        ) : (
          <>
            <div className="bg-inverse-surface text-inverse-on-surface border border-white/10 rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-4 mb-gutter-lg">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-inverse-primary uppercase tabular-nums">
                  {activeApp.status.replace(/_/g, ' ')} · APPLICATION UUID {activeApp.id}
                </span>
                <h2 className="font-headline text-headline-sm text-balance">
                  Documents for {activeApp.roleTitle}
                </h2>
                <p className="font-body text-body-md text-inverse-on-surface/70">
                  Confirmed by: {activeApp.confirmedBy || 'STJ HR Desk'}
                  {activeApp.hrNotes ? ` · ${activeApp.hrNotes}` : ''}
                </p>
              </div>
              {applications.length > 1 && (
                <select
                  value={selectedAppId}
                  onChange={(e) => setSelectedAppId(e.target.value)}
                  aria-label="Select approved application"
                  className="rounded-md border border-white/20 bg-inverse-surface px-3 py-2 font-body text-body-md text-inverse-on-surface"
                >
                  {applications.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.roleTitle} ({app.preferredCity})
                    </option>
                  ))}
                </select>
              )}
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

            <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl">
              <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
                <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-gutter-md">
                  <div className="flex flex-col">
                    <span className="font-mono text-mono-sm text-primary">CANDIDATE DOSSIER</span>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Upload Documents &amp; Bank Details
                    </h3>
                  </div>
                  <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                    folder_open
                  </span>
                </div>

                {saved && (
                  <div className="p-gutter-md rounded-lg border border-primary bg-secondary-container text-on-secondary-container flex flex-col gap-2 mb-gutter-md">
                    <span className="font-mono text-mono-sm text-primary uppercase">DOSSIER SAVED TO RECORDS</span>
                    <p className="font-body text-body-md">
                      Your documents and bank details are saved against application{' '}
                      <strong>{activeApp.id}</strong>. HR will verify them before onboarding — you may
                      re-upload to update any document anytime.
                    </p>
                  </div>
                )}

                <form onSubmit={handleSave} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <p className="sm:col-span-2 font-body text-body-md text-on-surface-variant">
                    Fields marked * are compulsory. Files: PDF, JPG, PNG or WEBP (photo: images only),
                    max 5 MB each.
                  </p>

                  <SectionTitle n={1} title="Education Documents" />

                  <div className="sm:col-span-2 flex flex-col gap-3">
                    {education.length === 0 && (
                      <p className="font-body text-body-sm text-on-surface-variant">
                        No education documents added yet — add your degree, marksheets and certificates below.
                      </p>
                    )}
                    {education.map((en) => (
                      <div key={en.id} className="rounded-lg border border-outline-variant bg-surface-container-low/60 p-3 flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={en.title}
                            onChange={(e) =>
                              setEducation((prev) => prev.map((x) => (x.id === en.id ? { ...x, title: e.target.value } : x)))
                            }
                            placeholder="Document title — e.g. B.Tech Degree Certificate"
                            aria-label="Education document title"
                            className="flex-1 min-w-[200px] rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                          <label
                            htmlFor={FIELD_ID(`edu-${en.id}`)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-primary text-primary font-label text-label-md cursor-pointer hover:bg-primary/10 transition-colors whitespace-nowrap"
                          >
                            <input
                              id={FIELD_ID(`edu-${en.id}`)}
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp"
                              onChange={handleEducationFile(en.id)}
                              className="sr-only"
                            />
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              cloud_upload
                            </span>
                            {en.fileName ? 'Replace' : 'Upload'}
                          </label>
                          <button
                            type="button"
                            onClick={() => setEducation((prev) => prev.filter((x) => x.id !== en.id))}
                            aria-label="Remove education document"
                            className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-outline-variant text-error hover:border-error transition-colors"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </div>
                        {en.fileName ? (
                          <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                              attach_file
                            </span>
                            {en.fileName}
                            <span className="text-on-surface-variant shrink-0">
                              ({(en.fileSizeBytes / 1024).toFixed(1)} KB)
                            </span>
                          </span>
                        ) : (
                          <span className="font-body text-body-sm text-on-surface-variant">No file selected</span>
                        )}
                        {fileErrors[`edu-${en.id}`] && (
                          <p role="alert" className="font-body text-body-sm text-error">
                            {fileErrors[`edu-${en.id}`]}
                          </p>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addEducationEntry}
                      className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-md border border-primary text-primary font-label text-label-md hover:bg-primary/10 transition-colors"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        add
                      </span>
                      Add Education Document
                    </button>
                  </div>

                  <SectionTitle n={2} title="Identity Documents & Photograph" />

                  <UploadSlot
                    slotKey="pan"
                    label="PAN Card Copy"
                    hint="PAN card — PDF, JPG, PNG or WEBP, max 5 MB"
                    icon="badge"
                    slot={pan}
                  />

                  <UploadSlot
                    slotKey="dl"
                    label="Driving Licence (DL) Copy"
                    hint="Driving licence — PDF, JPG, PNG or WEBP, max 5 MB"
                    icon="credit_card"
                    slot={dl}
                  />

                  <UploadSlot
                    slotKey="photo"
                    label="Candidate Photograph"
                    hint="Clear face photo — JPG, PNG or WEBP, max 5 MB"
                    required
                    icon="photo_camera"
                    slot={photo}
                    preview
                  />

                  <UploadSlot
                    slotKey="cheque"
                    label="Cancelled Cheque / Bank Statement"
                    hint="First page showing account number, IFSC & holder name — PDF, JPG, PNG or WEBP, max 5 MB"
                    required
                    icon="account_balance"
                    slot={cheque}
                  />

                  <SectionTitle n={3} title="Bank Details (for Salary)" />

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('accountHolderName')} className={labelCls}>
                      Account Holder Name <span className="text-error">*</span>
                    </label>
                    <input
                      {...bankAriaFor('accountHolderName')}
                      type="text"
                      autoComplete="cc-name"
                      maxLength={80}
                      value={bank.accountHolderName}
                      onChange={(e) => setBankField('accountHolderName', e.target.value)}
                      onBlur={() => blurBank('accountHolderName')}
                      placeholder="As per bank records"
                      className={inputCls('accountHolderName')}
                    />
                    {bankFieldError('accountHolderName')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('ifscCode')} className={labelCls}>
                      IFSC Code <span className="text-error">*</span>
                    </label>
                    <input
                      {...bankAriaFor('ifscCode')}
                      type="text"
                      maxLength={11}
                      value={bank.ifscCode}
                      onChange={(e) => setBankField('ifscCode', e.target.value)}
                      onBlur={() => blurBank('ifscCode')}
                      placeholder="SBIN0123456"
                      className={`${inputCls('ifscCode')} uppercase font-mono`}
                    />
                    <p className="font-mono text-mono-xs text-on-surface-variant">11 characters · 4-letter bank code + 0 + 6-char branch</p>
                    {bankFieldError('ifscCode')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('accountNumber')} className={labelCls}>
                      Account Number <span className="text-error">*</span>
                    </label>
                    <div className="relative">
                      <input
                        {...bankAriaFor('accountNumber')}
                        type={visible.accountNumber ? 'text' : 'password'}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={18}
                        value={bank.accountNumber}
                        onChange={(e) => setBankField('accountNumber', e.target.value)}
                        onBlur={() => blurBank('accountNumber')}
                        placeholder="9–18 digit account number"
                        className={`${inputCls('accountNumber')} font-mono`}
                      />
                      {eyeBtn('accountNumber')}
                    </div>
                    <p className="font-mono text-mono-xs text-on-surface-variant">Masked for privacy — tap eye to view</p>
                    {bankFieldError('accountNumber')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('confirmAccountNumber')} className={labelCls}>
                      Confirm Account Number <span className="text-error">*</span>
                    </label>
                    <div className="relative">
                      <input
                        {...bankAriaFor('confirmAccountNumber')}
                        type={visible.confirmAccountNumber ? 'text' : 'password'}
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={18}
                        value={bank.confirmAccountNumber}
                        onChange={(e) => setBankField('confirmAccountNumber', e.target.value)}
                        onBlur={() => blurBank('confirmAccountNumber')}
                        placeholder="Re-enter account number"
                        className={`${inputCls('confirmAccountNumber')} font-mono`}
                      />
                      {eyeBtn('confirmAccountNumber')}
                    </div>
                    <p className="font-mono text-mono-xs text-on-surface-variant">Re-enter exactly as above to confirm</p>
                    {bankFieldError('confirmAccountNumber')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('bankName')} className={labelCls}>
                      Bank Name
                    </label>
                    <input
                      {...bankAriaFor('bankName')}
                      type="text"
                      maxLength={80}
                      value={bank.bankName}
                      onChange={(e) => setBankField('bankName', e.target.value)}
                      onBlur={() => blurBank('bankName')}
                      placeholder="e.g. State Bank of India"
                      className={inputCls('bankName')}
                    />
                    {bankFieldError('bankName')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('branch')} className={labelCls}>
                      Bank Branch
                    </label>
                    <input
                      {...bankAriaFor('branch')}
                      type="text"
                      maxLength={120}
                      value={bank.branch}
                      onChange={(e) => setBankField('branch', e.target.value)}
                      onBlur={() => blurBank('branch')}
                      placeholder="Branch name / city"
                      className={inputCls('branch')}
                    />
                    {bankFieldError('branch')}
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                    >
                      {submitting ? (
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
                          Saving…
                        </span>
                      ) : (
                        <span>
                          Save Candidate Documents
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                        </span>
                      )}
                    </button>
                    <p className="font-body text-body-sm text-on-surface-variant text-center mt-3">
                      Saved against your HR-approved application — HR verifies before onboarding.
                    </p>
                  </div>
                </form>
              </div>

              {/* Right: Info Panel */}
              <div className="lg:w-1/3 flex flex-col gap-6">
                <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
                  <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
                  <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                    <li>Add every education document with its title and upload the file.</li>
                    <li>Upload your PAN, driving licence and photograph.</li>
                    <li>Enter bank details twice to confirm, and upload the cancelled cheque.</li>
                    <li>Save — your complete dossier is stored against your application.</li>
                    <li>HR verifies everything before your joining formalities.</li>
                  </ol>
                </div>
                <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
                  <h3 className="font-headline text-title-lg text-white mb-4">Required Documents</h3>
                  <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                    <li>Education certificates &amp; marksheets</li>
                    <li>Candidate photograph (JPG/PNG/WebP)</li>
                    <li>Cancelled cheque / bank statement</li>
                    <li>PAN card copy (optional)</li>
                    <li>Driving licence copy (optional)</li>
                  </ul>
                </div>
                <div className="mt-auto">
                  <Link
                    to="/recruitment-portal"
                    className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-lg border border-primary text-primary font-label text-label-md text-center hover:bg-primary/10 transition-colors"
                  >
                    Back to Recruitment Portal
                  </Link>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
