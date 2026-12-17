import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';
import { ResilientImage } from '../components/ResilientImage';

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

const TIME_SLOTS = [
  '09:30 AM IST',
  '10:30 AM IST',
  '11:30 AM IST',
  '02:00 PM IST',
  '03:30 PM IST',
  '04:30 PM IST',
];

const ID_TYPES = ['Aadhaar Card', 'PAN Card', 'Passport', 'Driving Licence', 'Voter ID', 'Company ID Card'];

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

const COUNTRIES = ['India', 'United Arab Emirates', 'Singapore', 'United States', 'United Kingdom', 'Other'];

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const PIN_RE = /^[1-9][0-9]{5}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9][0-9]{9}$/;

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

function normalizeMobile(v: string): string {
  let digits = v.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
}

function transformIdNumber(v: string, idType: string): string {
  if (idType === 'Aadhaar Card') return v.replace(/\D/g, '').slice(0, 12);
  return v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
}

function idNumberError(idType: string, value: string): string | null {
  if (!value) return 'ID number is required.';
  switch (idType) {
    case 'Aadhaar Card':
      return /^[0-9]{12}$/.test(value) ? null : 'Aadhaar number must be 12 digits.';
    case 'PAN Card':
      return PAN_RE.test(value) ? null : 'Invalid PAN format. Example: ABCDE1234F.';
    case 'Passport':
      return /^[A-Z][0-9]{7}$/.test(value) ? null : 'Invalid passport number. Example: Z1234567.';
    case 'Driving Licence':
      return /^[A-Z]{2}[0-9]{11,13}$/.test(value) ? null : 'Invalid driving licence number.';
    case 'Voter ID':
      return /^[A-Z]{3}[0-9]{7}$/.test(value) ? null : 'Invalid voter ID number. Example: ABC1234567.';
    default:
      return value.trim().length >= 6 ? null : 'Enter a valid ID number.';
  }
}

type InterviewForm = {
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  designation: string;
  idType: string;
  idNumber: string;
  vehicleNumber: string;
  departmentToVisit: string;
  preferredDate: string;
  requestedTime: string;
  visitHours: string;
  notes: string;
  visitorAddress: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  photoFileName: string;
  photoMimeType: string;
  photoDataUrl: string;
  photoFileSizeBytes: number;
  idProofFileName: string;
  idProofMimeType: string;
  idProofDataUrl: string;
  idProofFileSizeBytes: number;
  additionalIdFileName: string;
  additionalIdMimeType: string;
  additionalIdDataUrl: string;
  additionalIdFileSizeBytes: number;
};

const INITIAL_FORM: InterviewForm = {
  fullName: '', email: '', phone: '', organization: '', designation: '',
  idType: 'Aadhaar Card', idNumber: '', vehicleNumber: '',
  departmentToVisit: DEPARTMENTS_TO_VISIT[0], preferredDate: '', requestedTime: '10:30 AM IST',
  visitHours: '2 Hours', notes: '',
  visitorAddress: '', city: '', state: '', country: 'India', pincode: '',
  photoFileName: '', photoMimeType: '', photoDataUrl: '', photoFileSizeBytes: 0,
  idProofFileName: '', idProofMimeType: '', idProofDataUrl: '', idProofFileSizeBytes: 0,
  additionalIdFileName: '', additionalIdMimeType: '', additionalIdDataUrl: '', additionalIdFileSizeBytes: 0,
};

const PII_KEYS: (keyof InterviewForm)[] = ['idNumber', 'phone'];

const FIELD_ID = (k: string) => `interview-${k}`;

function validateInterview(f: InterviewForm): Partial<Record<keyof InterviewForm, string>> {
  const e: Partial<Record<keyof InterviewForm, string>> = {};
  if (!f.fullName.trim()) e.fullName = 'Full name is required.';
  else if (f.fullName.trim().length < 3) e.fullName = 'Full name must be at least 3 characters.';

  const idErr = idNumberError(f.idType, f.idNumber.trim());
  if (idErr) e.idNumber = idErr;

  if (!f.preferredDate) e.preferredDate = 'Interview date is required.';
  else {
    const today = new Date().toISOString().slice(0, 10);
    if (f.preferredDate < today) e.preferredDate = 'Interview date cannot be in the past.';
  }
  if (!f.requestedTime) e.requestedTime = 'Interview time is required.';

  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim()) || f.email.length > 254) e.email = 'Enter a valid email address.';

  if (!f.phone) e.phone = 'Mobile number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';

  if (f.vehicleNumber && f.vehicleNumber.trim().length < 6) e.vehicleNumber = 'Enter a valid vehicle number.';
  if (f.pincode && !PIN_RE.test(f.pincode)) e.pincode = 'Invalid PIN code. Enter a 6-digit Indian PIN.';

  if (!f.photoDataUrl) e.photoDataUrl = 'Please upload your photograph to generate the Interview Pass.';
  if (!f.idProofDataUrl) e.idProofDataUrl = 'Please upload your government ID proof for verification.';

  return e;
}

type UploadKind = 'photo' | 'idproof' | 'additional';

export function InterviewPassPage() {
  const { authToken, currentUser } = useSavior();

  const [applications, setApplications] = useState<PortalApplication[]>([]);
  const [schedules, setSchedules] = useState<PortalSchedule[]>([]);
  const [selectedAppId, setSelectedAppId] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);

  const [form, setForm] = useState<InterviewForm>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof InterviewForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof InterviewForm, string>>>({});
  const [fileErrors, setFileErrors] = useState<Record<UploadKind, string>>({ photo: '', idproof: '', additional: '' });
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [savedPassId, setSavedPassId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const seededForRef = useRef<string>('');

  const loadPortal = useCallback(async () => {
    if (!authToken) return;
    setPortalLoading(true);
    try {
      const res = await fetch('/api/v3/recruitment/my-portal', {
        headers: createFapiHeaders(authToken),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { applications?: PortalApplication[]; schedules?: PortalSchedule[] };
      const apps = data.applications ?? [];
      setApplications(apps);
      setSchedules(data.schedules ?? []);
      if (apps.length > 0) {
        const chosen = apps.find((a) => a.id === selectedAppId) || apps[0];
        setSelectedAppId(chosen.id);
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

  const activeApp = applications.find((a) => a.id === selectedAppId) ?? applications[0] ?? null;
  const activeSlot = activeApp
    ? schedules.find((s) => s.applicationId === activeApp.id) ?? null
    : null;

  // Seed the form from the approved application + chosen slot (once per application).
  useEffect(() => {
    if (!activeApp || seededForRef.current === activeApp.id) return;
    seededForRef.current = activeApp.id;
    const slot = schedules.find((s) => s.applicationId === activeApp.id);
    setForm((prev) => ({
      ...prev,
      fullName: activeApp.fullName || prev.fullName,
      email: activeApp.email || prev.email,
      phone: activeApp.phone ? normalizeMobile(activeApp.phone) : prev.phone,
      city: prev.city || activeApp.preferredCity || prev.city,
      preferredDate: slot?.interviewDate || prev.preferredDate,
      requestedTime: slot?.interviewTime || prev.requestedTime,
    }));
  }, [activeApp, schedules]);

  const setField = (key: keyof InterviewForm, raw: string) => {
    let value = raw;
    if (key === 'idNumber') value = transformIdNumber(raw, form.idType);
    else if (key === 'phone') value = normalizeMobile(raw);
    else if (key === 'vehicleNumber') value = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    else if (key === 'pincode') value = raw.replace(/\D/g, '').slice(0, 6);
    setForm((prev) => ({ ...prev, [key]: value }));
    if (touched[key] || errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurField = (key: keyof InterviewForm) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors(validateInterview(form));
  };

  const clearUpload = (kind: UploadKind) => {
    setFileErrors((prev) => ({ ...prev, [kind]: '' }));
    if (kind === 'photo') {
      setForm((prev) => ({ ...prev, photoFileName: '', photoMimeType: '', photoDataUrl: '', photoFileSizeBytes: 0 }));
      setTouched((prev) => ({ ...prev, photoDataUrl: true }));
      setErrors((prev) => ({ ...prev, photoDataUrl: 'Please upload your photograph to generate the Interview Pass.' }));
    } else if (kind === 'idproof') {
      setForm((prev) => ({ ...prev, idProofFileName: '', idProofMimeType: '', idProofDataUrl: '', idProofFileSizeBytes: 0 }));
      setTouched((prev) => ({ ...prev, idProofDataUrl: true }));
      setErrors((prev) => ({ ...prev, idProofDataUrl: 'Please upload your government ID proof for verification.' }));
    } else {
      setForm((prev) => ({ ...prev, additionalIdFileName: '', additionalIdMimeType: '', additionalIdDataUrl: '', additionalIdFileSizeBytes: 0 }));
    }
  };

  const handleUpload = (kind: UploadKind) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileErrors((prev) => ({ ...prev, [kind]: '' }));
    const allowed = kind === 'photo' ? ALLOWED_PHOTO_MIMES : ALLOWED_DOC_MIMES;
    if (!allowed.includes(file.type)) {
      setFileErrors((prev) => ({
        ...prev,
        [kind]: kind === 'photo' ? 'Photograph must be JPG, PNG or WebP.' : 'Only PDF, JPG, PNG or WEBP files are accepted.',
      }));
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setFileErrors((prev) => ({ ...prev, [kind]: 'File is larger than 5 MB. Please upload a smaller file.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      if (kind === 'photo') {
        setForm((prev) => ({ ...prev, photoFileName: file.name, photoMimeType: file.type, photoDataUrl: dataUrl, photoFileSizeBytes: file.size }));
        setTouched((prev) => ({ ...prev, photoDataUrl: true }));
        setErrors((prev) => { const n = { ...prev }; delete n.photoDataUrl; return n; });
      } else if (kind === 'idproof') {
        setForm((prev) => ({ ...prev, idProofFileName: file.name, idProofMimeType: file.type, idProofDataUrl: dataUrl, idProofFileSizeBytes: file.size }));
        setTouched((prev) => ({ ...prev, idProofDataUrl: true }));
        setErrors((prev) => { const n = { ...prev }; delete n.idProofDataUrl; return n; });
      } else {
        setForm((prev) => ({ ...prev, additionalIdFileName: file.name, additionalIdMimeType: file.type, additionalIdDataUrl: dataUrl, additionalIdFileSizeBytes: file.size }));
      }
    };
    reader.onerror = () => setFileErrors((prev) => ({ ...prev, [kind]: 'Could not read the selected file. Please try again.' }));
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    setBanner(null);
    const validation = validateInterview(form);
    setErrors(validation);
    setTouched(
      Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<Record<keyof InterviewForm, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof InterviewForm)[])[0];
    if (firstInvalid) {
      setBanner({ kind: 'err', text: 'Please fix the highlighted fields and resubmit.' });
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v3/recruitment/interview-pass', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          applicationId: activeApp.id,
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone,
          organization: form.organization.trim(),
          designation: form.designation.trim(),
          idType: form.idType,
          idNumber: form.idNumber.trim(),
          vehicleNumber: form.vehicleNumber.trim(),
          departmentToVisit: form.departmentToVisit,
          purposeOfVisit: `Interview for ${activeApp.roleTitle}`,
          preferredDate: form.preferredDate,
          requestedTime: form.requestedTime,
          visitHours: form.visitHours,
          interviewMode: activeSlot?.interviewMode ?? 'In-Person (Okhla HQ)',
          notes: form.notes.trim(),
          visitorAddress: form.visitorAddress.trim(),
          city: form.city.trim(),
          state: form.state,
          country: form.country,
          pincode: form.pincode.trim(),
          photoDataUrl: form.photoDataUrl,
          photoFileName: form.photoFileName,
          photoMimeType: form.photoMimeType,
          photoFileSizeBytes: form.photoFileSizeBytes,
          idProofFileName: form.idProofFileName,
          idProofMimeType: form.idProofMimeType,
          idProofDataUrl: form.idProofDataUrl,
          idProofFileSizeBytes: form.idProofFileSizeBytes,
          additionalIdFileName: form.additionalIdFileName,
          additionalIdMimeType: form.additionalIdMimeType,
          additionalIdDataUrl: form.additionalIdDataUrl,
          additionalIdFileSizeBytes: form.additionalIdFileSizeBytes,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      const saved = data?.interviewPass || data?.passRequest || data?.pass;
      if (!res.ok || !saved) {
        const errTxt =
          typeof data?.error === 'string' ? data.error : data?.error?.error || data?.message || 'Could not save Interview Pass details.';
        setBanner({ kind: 'err', text: errTxt });
        return;
      }
      setSavedPassId(saved.id ?? saved.uuid ?? '');
      setBanner({
        kind: 'ok',
        text: `Interview Pass details saved! Present Pass UUID ${saved.id ?? ''} at Okhla HQ Security Gate with your ID proof.`,
      });
    } catch {
      setBanner({ kind: 'err', text: 'Network error saving Interview Pass details.' });
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = (key: keyof InterviewForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${PII_KEYS.includes(key) ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      touched[key] && errors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const typeFor = (key: string, fallback: string) =>
    PII_KEYS.includes(key as keyof InterviewForm) ? (visible[key] ? 'text' : 'password') : fallback;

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

  const fieldError = (key: keyof InterviewForm) =>
    touched[key] && errors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof InterviewForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': touched[key] && errors[key] ? true : undefined,
    'aria-describedby': touched[key] && errors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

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

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Interview Pass
            </span>
            <Link
              to="/recruitment-portal"
              className="font-label text-label-md text-primary hover:underline"
            >
              Recruitment Portal →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Interview Pass — Candidate Gate Entry
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Your resume has been approved by HR. Review your interview below, complete your details
            with photograph and ID proof, and save — your Interview Pass details are recorded for
            Security Gate verification.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section">
        {portalLoading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">
            Loading your approved interview…
          </p>
        ) : !activeApp ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-2 max-w-2xl mx-auto">
            <span className="font-headline text-title-lg text-on-surface">
              No Approved Interview Yet
            </span>
            <p className="font-body text-body-md text-on-surface-variant">
              No HR-approved application is linked to your account yet. Once HR confirms your
              resume in Employee Zone, your Interview Pass will appear here automatically.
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
            {/* Approved Interview Strip */}
            <div className="bg-inverse-surface text-inverse-on-surface border border-white/10 rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-4 mb-gutter-lg">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-inverse-primary uppercase tabular-nums">
                  {activeApp.status.replace(/_/g, ' ')} · APPLICATION UUID {activeApp.id}
                </span>
                <h2 className="font-headline text-headline-sm text-balance">
                  Interview for {activeApp.roleTitle}
                </h2>
                <p className="font-body text-body-md text-inverse-on-surface/70">
                  Confirmed by: {activeApp.confirmedBy || 'STJ HR Desk'}
                  {activeApp.hrNotes ? ` · ${activeApp.hrNotes}` : ''}
                </p>
              </div>
              <div className="flex flex-col gap-1 font-mono text-mono-sm tabular-nums text-inverse-on-surface/80">
                <span>
                  {activeSlot
                    ? `${activeSlot.interviewDate} · ${activeSlot.interviewTime}`
                    : 'Slot not chosen yet'}
                </span>
                <span>{activeSlot?.interviewMode ?? 'Select your slot on the Recruitment Portal'}</span>
                {activeSlot?.panelNotes && <span>Panel: {activeSlot.panelNotes}</span>}
              </div>
              {applications.length > 1 && (
                <select
                  value={selectedAppId}
                  onChange={(e) => {
                    setSelectedAppId(e.target.value);
                    setSavedPassId(null);
                    setBanner(null);
                  }}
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
              {/* Interview Pass Form */}
              <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
                <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-gutter-md">
                  <div className="flex flex-col">
                    <span className="font-mono text-mono-sm text-primary">CANDIDATE GATE ENTRY</span>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Complete Details &amp; Generate Interview Pass
                    </h3>
                  </div>
                  <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                    badge
                  </span>
                </div>

                {savedPassId ? (
                  <div className="p-gutter-md rounded-lg border border-primary bg-secondary-container text-on-secondary-container flex flex-col gap-2">
                    <span className="font-mono text-mono-sm text-primary uppercase tabular-nums">
                      INTERVIEW PASS SAVED · UUID {savedPassId}
                    </span>
                    <h4 className="font-headline text-title-md">Details Saved to Records</h4>
                    <p className="font-body text-body-md">
                      Present your Pass UUID and ID proof at the Okhla HQ Security Gate on{' '}
                      <strong>{form.preferredDate}</strong> at <strong>{form.requestedTime}</strong>. You can
                      update your details below and save again anytime before your interview.
                    </p>
                  </div>
                ) : null}

                <form onSubmit={handleSave} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <p className="sm:col-span-2 font-body text-body-md text-on-surface-variant">
                    Fields marked <span className="text-error">*</span> are compulsory. Your details and
                    documents are saved against your approved application for HR &amp; Security Gate
                    verification.
                  </p>

                  <SectionTitle n={1} title="Candidate Identity" />

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('fullName')} className={labelCls}>
                      Full Name <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('fullName')}
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      value={form.fullName}
                      onChange={(e) => setField('fullName', e.target.value)}
                      onBlur={() => blurField('fullName')}
                      className={inputCls('fullName')}
                    />
                    {fieldError('fullName')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('organization')} className={labelCls}>
                      College / Organization
                    </label>
                    <input
                      {...ariaFor('organization')}
                      type="text"
                      autoComplete="organization"
                      maxLength={120}
                      value={form.organization}
                      onChange={(e) => setField('organization', e.target.value)}
                      onBlur={() => blurField('organization')}
                      placeholder="Institute / current employer (optional)"
                      className={inputCls('organization')}
                    />
                    {fieldError('organization')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('designation')} className={labelCls}>
                      Current Designation
                    </label>
                    <input
                      {...ariaFor('designation')}
                      type="text"
                      maxLength={80}
                      value={form.designation}
                      onChange={(e) => setField('designation', e.target.value)}
                      onBlur={() => blurField('designation')}
                      placeholder="e.g., Final-year B.Tech / Sr. Engineer"
                      className={inputCls('designation')}
                    />
                    {fieldError('designation')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('idType')} className={labelCls}>
                      ID Proof Type <span className="text-error">*</span>
                    </label>
                    <select
                      {...ariaFor('idType')}
                      value={form.idType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          idType: nextType,
                          idNumber: transformIdNumber(prev.idNumber, nextType),
                        }));
                      }}
                      onBlur={() => blurField('idType')}
                      className={inputCls('idType')}
                    >
                      {ID_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    {fieldError('idType')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('idNumber')} className={labelCls}>
                      {form.idType} Number <span className="text-error">*</span>
                    </label>
                    <div className="relative">
                      <input
                        {...ariaFor('idNumber')}
                        type={typeFor('idNumber', 'text')}
                        maxLength={15}
                        value={form.idNumber}
                        onChange={(e) => setField('idNumber', e.target.value)}
                        onBlur={() => blurField('idNumber')}
                        placeholder={
                          form.idType === 'Aadhaar Card'
                            ? '12-digit Aadhaar number'
                            : form.idType === 'PAN Card'
                              ? 'ABCDE1234F'
                              : 'Enter ID number'
                        }
                        className={`${inputCls('idNumber')} uppercase font-mono`}
                      />
                      {eyeBtn('idNumber')}
                    </div>
                    <p className="font-mono text-mono-xs text-on-surface-variant">Masked for privacy — verified against your uploaded ID proof</p>
                    {fieldError('idNumber')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('vehicleNumber')} className={labelCls}>
                      Vehicle Number <span className="text-on-surface-variant">(Optional)</span>
                    </label>
                    <input
                      {...ariaFor('vehicleNumber')}
                      type="text"
                      maxLength={15}
                      value={form.vehicleNumber}
                      onChange={(e) => setField('vehicleNumber', e.target.value)}
                      onBlur={() => blurField('vehicleNumber')}
                      placeholder="DL8CAF1234"
                      className={`${inputCls('vehicleNumber')} uppercase font-mono`}
                    />
                    {fieldError('vehicleNumber')}
                  </div>

                  <SectionTitle n={2} title="Interview Visit Details" />

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('departmentToVisit')} className={labelCls}>
                      Department to Visit <span className="text-error">*</span>
                    </label>
                    <select
                      {...ariaFor('departmentToVisit')}
                      value={form.departmentToVisit}
                      onChange={(e) => setField('departmentToVisit', e.target.value)}
                      onBlur={() => blurField('departmentToVisit')}
                      className={inputCls('departmentToVisit')}
                    >
                      {DEPARTMENTS_TO_VISIT.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                    {fieldError('departmentToVisit')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className={labelCls}>Purpose of Visit</span>
                    <input
                      readOnly
                      value={`Interview for ${activeApp.roleTitle}`}
                      className={`${inputCls('departmentToVisit')} opacity-70`}
                    />
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Auto-filled from your HR-approved application.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('preferredDate')} className={labelCls}>
                      Interview Date <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('preferredDate')}
                      type="date"
                      value={form.preferredDate}
                      onChange={(e) => setField('preferredDate', e.target.value)}
                      onBlur={() => blurField('preferredDate')}
                      className={inputCls('preferredDate')}
                    />
                    {fieldError('preferredDate')}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('requestedTime')} className={labelCls}>
                        Interview Time <span className="text-error">*</span>
                      </label>
                      <select
                        {...ariaFor('requestedTime')}
                        value={form.requestedTime}
                        onChange={(e) => setField('requestedTime', e.target.value)}
                        onBlur={() => blurField('requestedTime')}
                        className={inputCls('requestedTime')}
                      >
                        {TIME_SLOTS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {fieldError('requestedTime')}
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('visitHours')} className={labelCls}>
                        Expected Duration <span className="text-error">*</span>
                      </label>
                      <select
                        {...ariaFor('visitHours')}
                        value={form.visitHours}
                        onChange={(e) => setField('visitHours', e.target.value)}
                        onBlur={() => blurField('visitHours')}
                        className={inputCls('visitHours')}
                      >
                        {VISIT_HOURS_OPTIONS.map((hr) => (
                          <option key={hr} value={hr}>
                            {hr}
                          </option>
                        ))}
                      </select>
                      {fieldError('visitHours')}
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('notes')} className={labelCls}>
                      Notes / Equipment Carried
                    </label>
                    <textarea
                      {...ariaFor('notes')}
                      rows={3}
                      maxLength={1000}
                      value={form.notes}
                      onChange={(e) => setField('notes', e.target.value)}
                      onBlur={() => blurField('notes')}
                      placeholder="Optional — laptop, documents carried, accessibility needs…"
                      className={`${inputCls('notes')} resize-y`}
                    />
                    {fieldError('notes')}
                  </div>

                  <SectionTitle n={3} title="Contact Details" />

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('email')} className={labelCls}>
                      Email ID <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('email')}
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      maxLength={254}
                      value={form.email}
                      onChange={(e) => setField('email', e.target.value)}
                      onBlur={() => blurField('email')}
                      className={inputCls('email')}
                    />
                    {fieldError('email')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('phone')} className={labelCls}>
                      Mobile Number <span className="text-error">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-mono-sm text-on-surface-variant pointer-events-none">
                        +91
                      </span>
                      <input
                        {...ariaFor('phone')}
                        type={typeFor('phone', 'tel')}
                        inputMode="numeric"
                        autoComplete="tel-national"
                        maxLength={10}
                        value={form.phone}
                        onChange={(e) => setField('phone', e.target.value)}
                        onBlur={() => blurField('phone')}
                        placeholder="98765 43210"
                        className={`${inputCls('phone')} pl-12 pr-11 font-mono`}
                      />
                      {eyeBtn('phone')}
                    </div>
                    <p className="font-mono text-mono-xs text-on-surface-variant">10-digit Indian mobile (starts 6–9) · masked for privacy</p>
                    {fieldError('phone')}
                  </div>

                  <SectionTitle n={4} title="Candidate Address" optional />

                  <div className="sm:col-span-2 flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('visitorAddress')} className={labelCls}>
                      Street Address
                    </label>
                    <input
                      {...ariaFor('visitorAddress')}
                      type="text"
                      autoComplete="street-address"
                      maxLength={300}
                      value={form.visitorAddress}
                      onChange={(e) => setField('visitorAddress', e.target.value)}
                      onBlur={() => blurField('visitorAddress')}
                      placeholder="House / building, street, area, landmark"
                      className={inputCls('visitorAddress')}
                    />
                    {fieldError('visitorAddress')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('city')} className={labelCls}>
                      City
                    </label>
                    <input
                      {...ariaFor('city')}
                      type="text"
                      autoComplete="address-level2"
                      maxLength={60}
                      value={form.city}
                      onChange={(e) => setField('city', e.target.value)}
                      onBlur={() => blurField('city')}
                      placeholder="e.g. New Delhi"
                      className={inputCls('city')}
                    />
                    {fieldError('city')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('state')} className={labelCls}>
                      State
                    </label>
                    <select
                      {...ariaFor('state')}
                      autoComplete="address-level1"
                      value={form.state}
                      onChange={(e) => setField('state', e.target.value)}
                      onBlur={() => blurField('state')}
                      className={inputCls('state')}
                    >
                      <option value="">Select state</option>
                      {INDIAN_STATES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    {fieldError('state')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('country')} className={labelCls}>
                      Country
                    </label>
                    <select
                      {...ariaFor('country')}
                      autoComplete="country-name"
                      value={form.country}
                      onChange={(e) => setField('country', e.target.value)}
                      onBlur={() => blurField('country')}
                      className={inputCls('country')}
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    {fieldError('country')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('pincode')} className={labelCls}>
                      PIN Code
                    </label>
                    <input
                      {...ariaFor('pincode')}
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={6}
                      value={form.pincode}
                      onChange={(e) => setField('pincode', e.target.value)}
                      onBlur={() => blurField('pincode')}
                      placeholder="110020"
                      className={`${inputCls('pincode')} font-mono`}
                    />
                    {fieldError('pincode')}
                  </div>

                  <SectionTitle n={5} title="Photograph & Documents" />

                  <div className="flex flex-col gap-2">
                    <span id="photo-label" className="font-label text-label-md text-on-surface">
                      Candidate Photograph <span className="text-error">*</span>
                    </span>
                    <label
                      htmlFor={FIELD_ID('photoDataUrl')}
                      className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer h-full ${
                        touched.photoDataUrl && errors.photoDataUrl
                          ? 'border-error'
                          : 'border-outline-variant hover:border-primary/50'
                      }`}
                    >
                      <input
                        id={FIELD_ID('photoDataUrl')}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleUpload('photo')}
                        aria-describedby={
                          touched.photoDataUrl && errors.photoDataUrl
                            ? `${FIELD_ID('photoDataUrl')}-error`
                            : undefined
                        }
                        aria-invalid={touched.photoDataUrl && errors.photoDataUrl ? true : undefined}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                        photo_camera
                      </span>
                      <p className="font-body text-body-sm text-on-surface-variant text-center">
                        Clear face photo for your Interview Pass — JPG, PNG or WEBP, max 5 MB
                      </p>
                      {form.photoDataUrl && (
                        <span className="flex items-center gap-3">
                          <img
                            src={form.photoDataUrl}
                            alt="Candidate preview"
                            className="w-14 h-14 rounded-md object-cover border border-outline-variant"
                          />
                          <span className="font-mono text-mono-sm text-primary break-all">
                            {form.photoFileName}
                            <span className="text-on-surface-variant">
                              {' '}({(form.photoFileSizeBytes / 1024).toFixed(1)} KB)
                            </span>
                          </span>
                        </span>
                      )}
                    </label>
                    {form.photoFileName && (
                      <button
                        type="button"
                        onClick={() => clearUpload('photo')}
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        Remove photo
                      </button>
                    )}
                    {fileErrors.photo && (
                      <p role="alert" className="font-body text-body-sm text-error">
                        {fileErrors.photo}
                      </p>
                    )}
                    {fieldError('photoDataUrl')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <span id="id-proof-label" className="font-label text-label-md text-on-surface">
                      Government ID Proof <span className="text-error">*</span>
                    </span>
                    <label
                      htmlFor={FIELD_ID('idProofDataUrl')}
                      className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer h-full ${
                        touched.idProofDataUrl && errors.idProofDataUrl
                          ? 'border-error'
                          : 'border-outline-variant hover:border-primary/50'
                      }`}
                    >
                      <input
                        id={FIELD_ID('idProofDataUrl')}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={handleUpload('idproof')}
                        aria-describedby={
                          touched.idProofDataUrl && errors.idProofDataUrl
                            ? `${FIELD_ID('idProofDataUrl')}-error`
                            : undefined
                        }
                        aria-invalid={touched.idProofDataUrl && errors.idProofDataUrl ? true : undefined}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                        cloud_upload
                      </span>
                      <p className="font-body text-body-sm text-on-surface-variant text-center">
                        {form.idType} copy — PDF, JPG, PNG or WEBP, max 5 MB
                      </p>
                      {form.idProofFileName && (
                        <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                            attach_file
                          </span>
                          {form.idProofFileName}
                          <span className="text-on-surface-variant shrink-0">
                            ({(form.idProofFileSizeBytes / 1024).toFixed(1)} KB)
                          </span>
                        </span>
                      )}
                    </label>
                    {form.idProofFileName && (
                      <button
                        type="button"
                        onClick={() => clearUpload('idproof')}
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        Remove file
                      </button>
                    )}
                    {fileErrors.idproof && (
                      <p role="alert" className="font-body text-body-sm text-error">
                        {fileErrors.idproof}
                      </p>
                    )}
                    {fieldError('idProofDataUrl')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <span id="additional-id-label" className="font-label text-label-md text-on-surface">
                      Additional ID Proof <span className="text-on-surface-variant">(Optional)</span>
                    </span>
                    <label
                      htmlFor={FIELD_ID('additionalIdDataUrl')}
                      className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer h-full"
                    >
                      <input
                        id={FIELD_ID('additionalIdDataUrl')}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={handleUpload('additional')}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                        cloud_upload
                      </span>
                      <p className="font-body text-body-sm text-on-surface-variant text-center">
                        Second document copy, e.g. PAN card / company ID — PDF, JPG, PNG or WEBP, max 5 MB
                      </p>
                      {form.additionalIdFileName && (
                        <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                            attach_file
                          </span>
                          {form.additionalIdFileName}
                          <span className="text-on-surface-variant shrink-0">
                            ({(form.additionalIdFileSizeBytes / 1024).toFixed(1)} KB)
                          </span>
                        </span>
                      )}
                    </label>
                    {form.additionalIdFileName && (
                      <button
                        type="button"
                        onClick={() => clearUpload('additional')}
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        Remove file
                      </button>
                    )}
                    {fileErrors.additional && (
                      <p role="alert" className="font-body text-body-sm text-error">
                        {fileErrors.additional}
                      </p>
                    )}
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
                          Save Interview Pass Details
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                        </span>
                      )}
                    </button>
                    <p className="font-body text-body-sm text-on-surface-variant text-center mt-3">
                      Saved against your HR-approved application — present your Pass UUID and ID proof at the Security Gate.
                    </p>
                  </div>
                </form>
              </div>

              {/* Right: Info Panel */}
              <div className="lg:w-1/3 flex flex-col gap-6">
                <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
                  <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
                  <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                    <li>HR has approved your resume — your interview is linked above.</li>
                    <li>Complete your details with photograph and ID proof, then save.</li>
                    <li>Your details are saved to records against your application.</li>
                    <li>Arrive at Okhla HQ Security Gate with your Pass UUID and ID proof.</li>
                    <li>Security verifies your pass and admits you to the interview.</li>
                  </ol>
                </div>
                <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
                  <h3 className="font-headline text-title-lg text-white mb-4">Required Documents</h3>
                  <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                    <li>Candidate photograph (JPG/PNG/WebP)</li>
                    <li>Government ID proof copy (Aadhaar / PAN / Passport / DL / Company ID card)</li>
                    <li>Additional ID proof (optional)</li>
                    <li>Approved resume already on file with HR</li>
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
