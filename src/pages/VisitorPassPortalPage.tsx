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

const MAX_ID_PROOF_BYTES = 5 * 1024 * 1024;
const ALLOWED_ID_PROOF_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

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

function readPhotoAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read selected photo.'));
    reader.readAsDataURL(file);
  });
}

type RequestForm = {
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  designation: string;
  idType: string;
  idNumber: string;
  vehicleNumber: string;
  departmentToVisit: string;
  purposeOfVisit: string;
  preferredDate: string;
  requestedTime: string;
  visitHours: string;
  hostEmployee: string;
  notes: string;
  idProofFileName: string;
  idProofMimeType: string;
  idProofDataUrl: string;
  idProofFileSizeBytes: number;
  additionalIdFileName: string;
  additionalIdMimeType: string;
  additionalIdDataUrl: string;
  additionalIdFileSizeBytes: number;
  visitorPhotoFileName: string;
  visitorPhotoMimeType: string;
  visitorPhotoDataUrl: string;
  visitorPhotoFileSizeBytes: number;
  visitorAddress: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
};

const INITIAL_REQUEST: RequestForm = {
  fullName: '', email: '', phone: '', organization: '', designation: '',
  idType: 'Aadhaar Card', idNumber: '', vehicleNumber: '',
  departmentToVisit: DEPARTMENTS_TO_VISIT[0], purposeOfVisit: '', preferredDate: '',
  requestedTime: '10:30', visitHours: '2 Hours', hostEmployee: '', notes: '',
  idProofFileName: '', idProofMimeType: '', idProofDataUrl: '', idProofFileSizeBytes: 0,
  additionalIdFileName: '', additionalIdMimeType: '', additionalIdDataUrl: '', additionalIdFileSizeBytes: 0,
  visitorPhotoFileName: '', visitorPhotoMimeType: '', visitorPhotoDataUrl: '', visitorPhotoFileSizeBytes: 0,
  visitorAddress: '', city: '', state: '', country: 'India', pincode: '',
};

const PII_KEYS: (keyof RequestForm | 'loginPassword' | 'confPhone')[] = [
  'idNumber', 'phone',
];

const FIELD_ID = (k: string) => `visitor-${k}`;

function validateRequest(f: RequestForm): Partial<Record<keyof RequestForm, string>> {
  const e: Partial<Record<keyof RequestForm, string>> = {};
  if (!f.fullName.trim()) e.fullName = 'Full name is required.';
  else if (f.fullName.trim().length < 3) e.fullName = 'Full name must be at least 3 characters.';
  if (f.fullName.trim().length > 80) e.fullName = 'Full name must be at most 80 characters.';

  const idErr = idNumberError(f.idType, f.idNumber.trim());
  if (idErr) e.idNumber = idErr;

  if (!f.purposeOfVisit.trim()) e.purposeOfVisit = 'Purpose of visit is required.';
  else if (f.purposeOfVisit.trim().length < 5) e.purposeOfVisit = 'Purpose must be at least 5 characters.';

  if (!f.preferredDate) e.preferredDate = 'Visit date is required.';
  else {
    const today = new Date().toISOString().slice(0, 10);
    if (f.preferredDate < today) e.preferredDate = 'Visit date cannot be in the past.';
  }
  if (!f.requestedTime) e.requestedTime = 'Arrival time is required.';

  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim()) || f.email.length > 254) e.email = 'Enter a valid email address.';

  if (!f.phone) e.phone = 'Mobile number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';

  if (f.vehicleNumber && f.vehicleNumber.trim().length < 6) {
    e.vehicleNumber = 'Enter a valid vehicle number.';
  }

  if (f.pincode && !PIN_RE.test(f.pincode)) e.pincode = 'Invalid PIN code. Enter a 6-digit Indian PIN.';

  if (!f.idProofDataUrl) e.idProofDataUrl = 'Please upload your government ID proof for verification.';

  return e;
}

export function VisitorPassPortalPage() {
  const [searchParams] = useSearchParams();
  const { authToken, currentUser, login, logout } = useSavior();

  const [mode, setMode] = useState<'landing' | 'request' | 'login'>(
    searchParams.get('username') || searchParams.get('passId') ? 'login' : 'landing'
  );

  // Request Visit state (enterprise form)
  const [reqForm, setReqForm] = useState<RequestForm>(INITIAL_REQUEST);
  const [reqTouched, setReqTouched] = useState<Partial<Record<keyof RequestForm, boolean>>>({});
  const [reqErrors, setReqErrors] = useState<Partial<Record<keyof RequestForm, string>>>({});
  const [reqSubmitting, setReqSubmitting] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqCreated, setReqCreated] = useState<VisitorPassItem | null>(null);
  const [idProofError, setIdProofError] = useState('');
  const [additionalIdError, setAdditionalIdError] = useState('');
  const [visitorPhotoError, setVisitorPhotoError] = useState('');

  // Visitor Login state
  const [identifier, setIdentifier] = useState(searchParams.get('username') || '');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginTouched, setLoginTouched] = useState(false);

  // PII visibility toggles (masked by default)
  const [visible, setVisible] = useState<Record<string, boolean>>({});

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
    setConfPhone(normalizeMobile(p.phone));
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

  const setReqField = (key: keyof RequestForm, raw: string) => {
    let value = raw;
    if (key === 'idNumber') value = transformIdNumber(raw, reqForm.idType);
    else if (key === 'phone') value = normalizeMobile(raw);
    else if (key === 'vehicleNumber') value = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    else if (key === 'pincode') value = raw.replace(/\D/g, '').slice(0, 6);
    setReqForm((prev) => ({ ...prev, [key]: value }));
    if (reqTouched[key] || reqErrors[key]) {
      setReqErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurReq = (key: keyof RequestForm) => {
    setReqTouched((prev) => ({ ...prev, [key]: true }));
    setReqErrors(validateRequest(reqForm));
  };

  const clearIdProof = () => {
    setIdProofError('');
    setReqForm((prev) => ({
      ...prev,
      idProofFileName: '', idProofMimeType: '', idProofDataUrl: '', idProofFileSizeBytes: 0,
    }));
    setReqTouched((prev) => ({ ...prev, idProofDataUrl: true }));
    setReqErrors((prev) => ({
      ...prev,
      idProofDataUrl: 'Please upload your government ID proof for verification.',
    }));
  };

  const handleIdProofChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIdProofError('');
    if (!ALLOWED_ID_PROOF_MIMES.includes(file.type)) {
      setIdProofError('Only PDF, JPG, PNG or WEBP files are accepted.');
      return;
    }
    if (file.size > MAX_ID_PROOF_BYTES) {
      setIdProofError('File is larger than 5 MB. Please upload a smaller file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReqForm((prev) => ({
        ...prev,
        idProofFileName: file.name,
        idProofMimeType: file.type,
        idProofDataUrl: reader.result as string,
        idProofFileSizeBytes: file.size,
      }));
      setReqTouched((prev) => ({ ...prev, idProofDataUrl: true }));
      setReqErrors((prev) => {
        const next = { ...prev };
        delete next.idProofDataUrl;
        return next;
      });
    };
    reader.onerror = () => setIdProofError('Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const clearAdditionalId = () => {
    setAdditionalIdError('');
    setReqForm((prev) => ({
      ...prev,
      additionalIdFileName: '', additionalIdMimeType: '', additionalIdDataUrl: '', additionalIdFileSizeBytes: 0,
    }));
  };

  const handleAdditionalIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAdditionalIdError('');
    if (!ALLOWED_ID_PROOF_MIMES.includes(file.type)) {
      setAdditionalIdError('Only PDF, JPG, PNG or WEBP files are accepted.');
      return;
    }
    if (file.size > MAX_ID_PROOF_BYTES) {
      setAdditionalIdError('File is larger than 5 MB. Please upload a smaller file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReqForm((prev) => ({
        ...prev,
        additionalIdFileName: file.name,
        additionalIdMimeType: file.type,
        additionalIdDataUrl: reader.result as string,
        additionalIdFileSizeBytes: file.size,
      }));
    };
    reader.onerror = () => setAdditionalIdError('Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const clearVisitorPhoto = () => {
    setVisitorPhotoError('');
    setReqForm((prev) => ({
      ...prev,
      visitorPhotoFileName: '', visitorPhotoMimeType: '', visitorPhotoDataUrl: '', visitorPhotoFileSizeBytes: 0,
    }));
  };

  const handleVisitorPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVisitorPhotoError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setVisitorPhotoError('Photograph must be JPG, PNG or WebP.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setVisitorPhotoError('Photograph is larger than 5 MB. Please upload a smaller photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReqForm((prev) => ({
        ...prev,
        visitorPhotoFileName: file.name,
        visitorPhotoMimeType: file.type,
        visitorPhotoDataUrl: reader.result as string,
        visitorPhotoFileSizeBytes: file.size,
      }));
    };
    reader.onerror = () => setVisitorPhotoError('Could not read the selected photo. Please try again.');
    reader.readAsDataURL(file);
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    const validation = validateRequest(reqForm);
    setReqErrors(validation);
    setReqTouched(
      Object.fromEntries(Object.keys(reqForm).map((k) => [k, true])) as Partial<Record<keyof RequestForm, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof RequestForm)[])[0];
    if (firstInvalid) {
      setReqError('Please fix the highlighted fields and resubmit.');
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    setReqSubmitting(true);
    try {
      const res = await fetch('/api/v3/visitors/requests', {
        method: 'POST',
        headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          fullName: reqForm.fullName.trim(),
          email: reqForm.email.trim().toLowerCase(),
          phone: reqForm.phone,
          organization: reqForm.organization.trim(),
          designation: reqForm.designation.trim(),
          idType: reqForm.idType,
          idNumber: reqForm.idNumber.trim(),
          vehicleNumber: reqForm.vehicleNumber.trim(),
          purposeOfVisit: reqForm.purposeOfVisit.trim(),
          departmentToVisit: reqForm.departmentToVisit,
          preferredDate: reqForm.preferredDate,
          requestedTime: reqForm.requestedTime,
          visitHours: reqForm.visitHours,
          hostEmployee: reqForm.hostEmployee.trim(),
          notes: reqForm.notes.trim(),
          visitorAddress: reqForm.visitorAddress.trim(),
          city: reqForm.city.trim(),
          state: reqForm.state,
          country: reqForm.country,
          pincode: reqForm.pincode.trim(),
          idProofFileName: reqForm.idProofFileName,
          idProofMimeType: reqForm.idProofMimeType,
          idProofDataUrl: reqForm.idProofDataUrl,
          idProofFileSizeBytes: reqForm.idProofFileSizeBytes,
          additionalIdFileName: reqForm.additionalIdFileName,
          additionalIdMimeType: reqForm.additionalIdMimeType,
          additionalIdDataUrl: reqForm.additionalIdDataUrl,
          additionalIdFileSizeBytes: reqForm.additionalIdFileSizeBytes,
          visitorPhotoFileName: reqForm.visitorPhotoFileName,
          visitorPhotoMimeType: reqForm.visitorPhotoMimeType,
          visitorPhotoDataUrl: reqForm.visitorPhotoDataUrl,
          photoDataUrl: reqForm.visitorPhotoDataUrl,
          visitorPhotoFileSizeBytes: reqForm.visitorPhotoFileSizeBytes,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { passRequest?: VisitorPassItem; error?: any; message?: string };
      if (!res.ok || !data.passRequest) {
        const errTxt =
          typeof data.error === 'string' ? data.error : data.error?.error || data.message || 'Could not submit visitor pass request.';
        setReqError(errTxt);
        return;
      }
      setReqCreated(data.passRequest);
    } catch {
      setReqError('Network error submitting visitor pass request.');
    } finally {
      setReqSubmitting(false);
    }
  };

  const resetRequest = () => {
    setReqForm(INITIAL_REQUEST);
    setReqTouched({});
    setReqErrors({});
    setIdProofError('');
    setAdditionalIdError('');
    setVisitorPhotoError('');
    setReqError(null);
    setReqCreated(null);
    setVisible({});
  };

  const handleVisitorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginTouched(true);
    if (!identifier.trim() || !password) {
      setAuthError('Enter your visitor username/email and password.');
      return;
    }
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
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setConfFeedback({ kind: 'err', text: 'Photograph must be JPG, PNG or WebP.' });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setConfFeedback({ kind: 'err', text: 'Photograph is larger than 5 MB. Please upload a smaller photo.' });
      return;
    }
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
    if (!confName.trim() || !confEmail.trim() || !confPhone || !confPurpose.trim() || !confDate) {
      setConfFeedback({ kind: 'err', text: 'Full name, email, mobile, purpose and visit date are required.' });
      return;
    }
    if (!EMAIL_RE.test(confEmail.trim())) {
      setConfFeedback({ kind: 'err', text: 'Enter a valid email address.' });
      return;
    }
    if (!MOBILE_RE.test(confPhone)) {
      setConfFeedback({ kind: 'err', text: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!confPhotoUrl) {
      setConfFeedback({
        kind: 'err',
        text: 'Please upload your photograph (JPG/PNG/WebP, max 5 MB) to generate the confirmed Visitor Pass.',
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
          email: confEmail.trim().toLowerCase(),
          phone: confPhone,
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

  const inputCls = (key: keyof RequestForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${PII_KEYS.includes(key) ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      reqTouched[key] && reqErrors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const typeFor = (key: string, fallback: string) =>
    PII_KEYS.includes(key as keyof RequestForm) || key === 'loginPassword' || key === 'confPhone'
      ? (visible[key] ? 'text' : 'password')
      : fallback;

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

  const reqFieldError = (key: keyof RequestForm) =>
    reqTouched[key] && reqErrors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {reqErrors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof RequestForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': reqTouched[key] && reqErrors[key] ? true : undefined,
    'aria-describedby': reqTouched[key] && reqErrors[key] ? `${FIELD_ID(key)}-error` : undefined,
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
  const baseFieldCls =
    'w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

  const backToLanding = (
    <button
      type="button"
      onClick={() => setMode('landing')}
      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
    >
      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
        arrow_back
      </span>
      <span>Visitor Pass Portal</span>
    </button>
  );

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Visitor Pass Portal
            </span>
            <Link
              to="/contact-us"
              className="font-label text-label-md text-primary hover:underline"
            >
              Need Help? Contact SAVIOR →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Visitor Pass &amp; Gate Entry
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Request a gate pass to visit any SAVIOR department. HO verifies your ID proof — on
            approval, your username and temporary password are emailed to you so you can upload
            your photograph and confirm your visit.
          </p>
        </div>
      </section>

      {currentUser ? (
        <section className="max-w-5xl mx-auto px-page-margin py-section">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-tertiary">
                  STEP 02 · APPROVED VISITOR CONFIRMATION
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Submit Photo &amp; Confirm Visit Details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                className="px-3 py-1.5 rounded-md border border-outline-variant hover:border-error hover:text-error font-label text-label-sm text-on-surface"
              >
                Sign Out
              </button>
            </div>

            {myPasses.length === 0 ? (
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

                <form onSubmit={handleConfirmSubmission} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Upload Visitor Photograph * (JPG, PNG, WebP — max 5 MB)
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
                    <span className={labelCls}>Full Name *</span>
                    <input
                      type="text"
                      value={confName}
                      onChange={(e) => setConfName(e.target.value)}
                      className={baseFieldCls}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={labelCls}>Email ID *</span>
                    <input
                      type="email"
                      inputMode="email"
                      value={confEmail}
                      onChange={(e) => setConfEmail(e.target.value)}
                      className={baseFieldCls}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={labelCls}>Mobile Number *</span>
                    <span className="relative block">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-mono-sm text-on-surface-variant pointer-events-none">
                        +91
                      </span>
                      <input
                        type={typeFor('confPhone', 'tel')}
                        inputMode="numeric"
                        maxLength={10}
                        value={confPhone}
                        onChange={(e) => setConfPhone(normalizeMobile(e.target.value))}
                        className={`${baseFieldCls} pl-12 pr-11 font-mono`}
                      />
                      {eyeBtn('confPhone')}
                    </span>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={labelCls}>Organization</span>
                    <input
                      type="text"
                      value={confOrg}
                      onChange={(e) => setConfOrg(e.target.value)}
                      className={baseFieldCls}
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={labelCls}>Department to Visit *</span>
                    <select
                      value={confDept}
                      onChange={(e) => setConfDept(e.target.value)}
                      className={baseFieldCls}
                    >
                      {DEPARTMENTS_TO_VISIT.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className={labelCls}>Visit Date *</span>
                    <input
                      type="date"
                      value={confDate}
                      onChange={(e) => setConfDate(e.target.value)}
                      className={baseFieldCls}
                    />
                  </label>

                  <label className="sm:col-span-2 flex flex-col gap-1">
                    <span className={labelCls}>Purpose of Visit *</span>
                    <input
                      type="text"
                      value={confPurpose}
                      onChange={(e) => setConfPurpose(e.target.value)}
                      className={baseFieldCls}
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className={labelCls}>Time of Visit *</span>
                      <input
                        type="time"
                        value={confTime}
                        onChange={(e) => setConfTime(e.target.value)}
                        className="w-full rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className={labelCls}>Visit Hours *</span>
                      <select
                        value={confHours}
                        onChange={(e) => setConfHours(e.target.value)}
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
                    <span className={labelCls}>Notes / Equipment Carried</span>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={confNotes}
                      onChange={(e) => setConfNotes(e.target.value)}
                      className={`${baseFieldCls} resize-y`}
                    />
                  </label>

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
      ) : mode === 'landing' ? (
        <section className="max-w-5xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
          {/* Visitor Pass Request Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  visitor gate pass
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Request Visitor Pass
                </h2>
              </div>
              <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                badge
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Visiting a SAVIOR department? Submit your details and ID proof for HO verification.
              Once approved, your username and temporary password are emailed to you — no
              auto-created account.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  id_card
                </span>
                <span className="font-body text-body-sm text-on-surface">Government ID Proof</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  apartment
                </span>
                <span className="font-body text-body-sm text-on-surface">Host Department</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  calendar_month
                </span>
                <span className="font-body text-body-sm text-on-surface">Visit Date &amp; Time</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  email
                </span>
                <span className="font-body text-body-sm text-on-surface">Valid Email &amp; Mobile</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMode('request')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors shrink-0"
            >
              <span>Start Pass Request</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          {/* Visitor Login Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-tertiary uppercase">
                  approved visitor sign-in
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Visitor Login
                </h2>
              </div>
              <span className="material-symbols-outlined text-tertiary text-headline-sm" aria-hidden="true">
                login
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Already received your approval email? Sign in with your issued Visitor Username (or
              Email ID) and temporary password to upload your photograph and confirm your visit.
            </p>
            <div className="mt-4 p-3 rounded-lg border border-outline-variant bg-surface-container-lowest">
              <p className="font-body text-body-sm text-on-surface-variant">
                Need your credentials? They are sent to your registered email after HO approval.
                Check your inbox (and spam folder) for the approval email from SAVIOR.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg border border-primary text-primary font-label text-label-md whitespace-nowrap hover:bg-primary/10 transition-colors shrink-0"
            >
              <span>Sign In as Visitor</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </section>
      ) : mode === 'login' ? (
        <section className="max-w-xl mx-auto px-page-margin py-section">
          <div className="mb-gutter-md">{backToLanding}</div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-tertiary uppercase">approved visitor sign-in</span>
                <h2 className="font-headline text-title-lg text-on-surface">Visitor Login</h2>
              </div>
              <span className="material-symbols-outlined text-tertiary text-headline-sm" aria-hidden="true">
                login
              </span>
            </div>

            <form onSubmit={handleVisitorLogin} noValidate className="flex flex-col gap-gutter-sm">
              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    error
                  </span>
                  {authError}
                </div>
              )}

              <p className="font-body text-body-md text-on-surface-variant">
                Already received your approval email? Enter your issued Visitor Username (or Email
                ID) and password to upload your photograph and confirm your visit hours.
              </p>

              <label className="flex flex-col gap-2">
                <span className={labelCls}>
                  Visitor Username or Email ID <span className="text-error">*</span>
                </span>
                <input
                  id={FIELD_ID('identifier')}
                  aria-invalid={loginTouched && !identifier.trim() ? true : undefined}
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  onBlur={() => setLoginTouched(true)}
                  placeholder="vis_name_xxxx or visitor@company.in"
                  className={`${baseFieldCls} ${loginTouched && !identifier.trim() ? 'border-error focus:border-error focus:ring-error' : ''}`}
                />
                {loginTouched && !identifier.trim() && (
                  <span role="alert" className="font-body text-body-sm text-error">
                    Visitor username or email is required.
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-2">
                <span className={labelCls}>
                  Password <span className="text-error">*</span>
                </span>
                <span className="relative block">
                  <input
                    id={FIELD_ID('loginPassword')}
                    aria-invalid={loginTouched && !password ? true : undefined}
                    type={typeFor('loginPassword', 'password')}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() => setLoginTouched(true)}
                    placeholder="Enter password from approval email"
                    className={`${baseFieldCls} pr-11 ${loginTouched && !password ? 'border-error focus:border-error focus:ring-error' : ''}`}
                  />
                  {eyeBtn('loginPassword')}
                </span>
                {loginTouched && !password && (
                  <span role="alert" className="font-body text-body-sm text-error">
                    Password is required.
                  </span>
                )}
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
          </div>
        </section>
      ) : (
        <section className="max-w-7xl mx-auto px-page-margin py-section">
          <div className="mb-gutter-md">{backToLanding}</div>
          <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl">
            {/* Request Form */}
            <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md shadow-sm">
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
                      onClick={resetRequest}
                      className="text-primary hover:underline"
                    >
                      New Request
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestSubmit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  {reqError && (
                    <div
                      role="alert"
                      className="sm:col-span-2 p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                        error
                      </span>
                      {reqError}
                    </div>
                  )}

                  <p className="sm:col-span-2 font-body text-body-md text-on-surface-variant">
                    Fields marked <span className="text-error">*</span> are compulsory. Your
                    request is verified by HO/Admin against your ID proof — no account is created
                    automatically.
                  </p>

                  <SectionTitle n={1} title="Visitor Identity" />

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('fullName')} className={labelCls}>
                      Full Name <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('fullName')}
                      type="text"
                      autoComplete="name"
                      maxLength={80}
                      value={reqForm.fullName}
                      onChange={(e) => setReqField('fullName', e.target.value)}
                      onBlur={() => blurReq('fullName')}
                      placeholder="e.g., Rohan Mehta"
                      className={inputCls('fullName')}
                    />
                    {reqFieldError('fullName')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('organization')} className={labelCls}>
                      Organization
                    </label>
                    <input
                      {...ariaFor('organization')}
                      type="text"
                      autoComplete="organization"
                      maxLength={120}
                      value={reqForm.organization}
                      onChange={(e) => setReqField('organization', e.target.value)}
                      onBlur={() => blurReq('organization')}
                      placeholder="Company / vendor name"
                      className={inputCls('organization')}
                    />
                    {reqFieldError('organization')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('designation')} className={labelCls}>
                      Designation
                    </label>
                    <input
                      {...ariaFor('designation')}
                      type="text"
                      maxLength={80}
                      value={reqForm.designation}
                      onChange={(e) => setReqField('designation', e.target.value)}
                      onBlur={() => blurReq('designation')}
                      placeholder="e.g., Purchase Manager"
                      className={inputCls('designation')}
                    />
                    {reqFieldError('designation')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('idType')} className={labelCls}>
                      ID Proof Type <span className="text-error">*</span>
                    </label>
                    <select
                      {...ariaFor('idType')}
                      value={reqForm.idType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setReqForm((prev) => ({
                          ...prev,
                          idType: nextType,
                          idNumber: transformIdNumber(prev.idNumber, nextType),
                        }));
                      }}
                      onBlur={() => blurReq('idType')}
                      className={inputCls('idType')}
                    >
                      {ID_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    {reqFieldError('idType')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('idNumber')} className={labelCls}>
                      {reqForm.idType} Number <span className="text-error">*</span>
                    </label>
                    <div className="relative">
                      <input
                        {...ariaFor('idNumber')}
                        type={typeFor('idNumber', 'text')}
                        maxLength={15}
                        value={reqForm.idNumber}
                        onChange={(e) => setReqField('idNumber', e.target.value)}
                        onBlur={() => blurReq('idNumber')}
                        placeholder={
                          reqForm.idType === 'Aadhaar Card'
                            ? '12-digit Aadhaar number'
                            : reqForm.idType === 'PAN Card'
                              ? 'ABCDE1234F'
                              : 'Enter ID number'
                        }
                        className={`${inputCls('idNumber')} uppercase font-mono`}
                      />
                      {eyeBtn('idNumber')}
                    </div>
                    <p className="font-mono text-mono-xs text-on-surface-variant">
                      Masked for privacy — verified against your uploaded ID proof
                    </p>
                    {reqFieldError('idNumber')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('vehicleNumber')} className={labelCls}>
                      Vehicle Number <span className="text-on-surface-variant">(Optional)</span>
                    </label>
                    <input
                      {...ariaFor('vehicleNumber')}
                      type="text"
                      maxLength={15}
                      value={reqForm.vehicleNumber}
                      onChange={(e) => setReqField('vehicleNumber', e.target.value)}
                      onBlur={() => blurReq('vehicleNumber')}
                      placeholder="DL8CAF1234"
                      className={`${inputCls('vehicleNumber')} uppercase font-mono`}
                    />
                    {reqFieldError('vehicleNumber')}
                  </div>

                  <SectionTitle n={2} title="Visit Details" />

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('departmentToVisit')} className={labelCls}>
                      Department to Visit <span className="text-error">*</span>
                    </label>
                    <select
                      {...ariaFor('departmentToVisit')}
                      value={reqForm.departmentToVisit}
                      onChange={(e) => setReqField('departmentToVisit', e.target.value)}
                      onBlur={() => blurReq('departmentToVisit')}
                      className={inputCls('departmentToVisit')}
                    >
                      {DEPARTMENTS_TO_VISIT.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                    {reqFieldError('departmentToVisit')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('hostEmployee')} className={labelCls}>
                      Host Employee Name
                    </label>
                    <input
                      {...ariaFor('hostEmployee')}
                      type="text"
                      maxLength={80}
                      value={reqForm.hostEmployee}
                      onChange={(e) => setReqField('hostEmployee', e.target.value)}
                      onBlur={() => blurReq('hostEmployee')}
                      placeholder="STJ employee you are meeting (optional)"
                      className={inputCls('hostEmployee')}
                    />
                    {reqFieldError('hostEmployee')}
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('purposeOfVisit')} className={labelCls}>
                      Purpose of Visit <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('purposeOfVisit')}
                      type="text"
                      maxLength={200}
                      value={reqForm.purposeOfVisit}
                      onChange={(e) => setReqField('purposeOfVisit', e.target.value)}
                      onBlur={() => blurReq('purposeOfVisit')}
                      placeholder="e.g., ZTA Hardware Demo, Vendor Audit, Technical Meeting"
                      className={inputCls('purposeOfVisit')}
                    />
                    {reqFieldError('purposeOfVisit')}
                  </div>

                  <div className="flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('preferredDate')} className={labelCls}>
                      Visit Date <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('preferredDate')}
                      type="date"
                      value={reqForm.preferredDate}
                      onChange={(e) => setReqField('preferredDate', e.target.value)}
                      onBlur={() => blurReq('preferredDate')}
                      className={inputCls('preferredDate')}
                    />
                    {reqFieldError('preferredDate')}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('requestedTime')} className={labelCls}>
                        Arrival Time <span className="text-error">*</span>
                      </label>
                      <input
                        {...ariaFor('requestedTime')}
                        type="time"
                        value={reqForm.requestedTime}
                        onChange={(e) => setReqField('requestedTime', e.target.value)}
                        onBlur={() => blurReq('requestedTime')}
                        className={inputCls('requestedTime')}
                      />
                      {reqFieldError('requestedTime')}
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('visitHours')} className={labelCls}>
                        Visit Hours <span className="text-error">*</span>
                      </label>
                      <select
                        {...ariaFor('visitHours')}
                        value={reqForm.visitHours}
                        onChange={(e) => setReqField('visitHours', e.target.value)}
                        onBlur={() => blurReq('visitHours')}
                        className={inputCls('visitHours')}
                      >
                        {VISIT_HOURS_OPTIONS.map((hr) => (
                          <option key={hr} value={hr}>
                            {hr}
                          </option>
                        ))}
                      </select>
                      {reqFieldError('visitHours')}
                    </div>
                  </div>

                  <div className="sm:col-span-2 flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('notes')} className={labelCls}>
                      Additional Notes / Equipment Carried
                    </label>
                    <textarea
                      {...ariaFor('notes')}
                      rows={3}
                      maxLength={1000}
                      value={reqForm.notes}
                      onChange={(e) => setReqField('notes', e.target.value)}
                      onBlur={() => blurReq('notes')}
                      placeholder="Optional — equipment, laptops, samples…"
                      className={`${inputCls('notes')} resize-y`}
                    />
                    {reqFieldError('notes')}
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
                      value={reqForm.email}
                      onChange={(e) => setReqField('email', e.target.value)}
                      onBlur={() => blurReq('email')}
                      placeholder="rohan@enterprise.in"
                      className={inputCls('email')}
                    />
                    <p className="font-body text-body-sm text-on-surface-variant">
                      Username &amp; temporary password will be emailed here after approval.
                    </p>
                    {reqFieldError('email')}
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
                        value={reqForm.phone}
                        onChange={(e) => setReqField('phone', e.target.value)}
                        onBlur={() => blurReq('phone')}
                        placeholder="98110 00000"
                        className={`${inputCls('phone')} pl-12 pr-11 font-mono`}
                      />
                      {eyeBtn('phone')}
                    </div>
                    <p className="font-mono text-mono-xs text-on-surface-variant">10-digit Indian mobile (starts 6–9) · masked for privacy</p>
                    {reqFieldError('phone')}
                  </div>

                  <SectionTitle n={4} title="Visitor Address" optional />

                <div className="sm:col-span-2 flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('visitorAddress')} className={labelCls}>
                    Street Address
                  </label>
                  <input
                    {...ariaFor('visitorAddress')}
                    type="text"
                    autoComplete="street-address"
                    maxLength={300}
                    value={reqForm.visitorAddress}
                    onChange={(e) => setReqField('visitorAddress', e.target.value)}
                    onBlur={() => blurReq('visitorAddress')}
                    placeholder="House / building, street, area, landmark"
                    className={inputCls('visitorAddress')}
                  />
                  {reqFieldError('visitorAddress')}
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
                    value={reqForm.city}
                    onChange={(e) => setReqField('city', e.target.value)}
                    onBlur={() => blurReq('city')}
                    placeholder="e.g. New Delhi"
                    className={inputCls('city')}
                  />
                  {reqFieldError('city')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('state')} className={labelCls}>
                    State
                  </label>
                  <select
                    {...ariaFor('state')}
                    autoComplete="address-level1"
                    value={reqForm.state}
                    onChange={(e) => setReqField('state', e.target.value)}
                    onBlur={() => blurReq('state')}
                    className={inputCls('state')}
                  >
                    <option value="">Select state</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  {reqFieldError('state')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('country')} className={labelCls}>
                    Country
                  </label>
                  <select
                    {...ariaFor('country')}
                    autoComplete="country-name"
                    value={reqForm.country}
                    onChange={(e) => setReqField('country', e.target.value)}
                    onBlur={() => blurReq('country')}
                    className={inputCls('country')}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {reqFieldError('country')}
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
                    value={reqForm.pincode}
                    onChange={(e) => setReqField('pincode', e.target.value)}
                    onBlur={() => blurReq('pincode')}
                    placeholder="110020"
                    className={`${inputCls('pincode')} font-mono`}
                  />
                  {reqFieldError('pincode')}
                </div>

                <SectionTitle n={5} title="Supporting Document" />

                  <div className="flex flex-col gap-2">
                    <span id="id-proof-label" className="font-label text-label-md text-on-surface">
                      Government ID Proof Copy <span className="text-error">*</span>
                    </span>
                    <label
                      htmlFor={FIELD_ID('idProofDataUrl')}
                      className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer ${
                        reqTouched.idProofDataUrl && reqErrors.idProofDataUrl
                          ? 'border-error'
                          : 'border-outline-variant hover:border-primary/50'
                      }`}
                    >
                      <input
                        id={FIELD_ID('idProofDataUrl')}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp"
                        onChange={handleIdProofChange}
                        aria-describedby={
                          reqTouched.idProofDataUrl && reqErrors.idProofDataUrl
                            ? `${FIELD_ID('idProofDataUrl')}-error`
                            : undefined
                        }
                        aria-invalid={reqTouched.idProofDataUrl && reqErrors.idProofDataUrl ? true : undefined}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                        cloud_upload
                      </span>
                      <p className="font-body text-body-sm text-on-surface-variant text-center">
                        {reqForm.idType} copy — PDF, JPG, PNG or WEBP, max 5 MB
                      </p>
                      {reqForm.idProofFileName && (
                        <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                            attach_file
                          </span>
                          {reqForm.idProofFileName}
                          <span className="text-on-surface-variant shrink-0">
                            ({(reqForm.idProofFileSizeBytes / 1024).toFixed(1)} KB)
                          </span>
                        </span>
                      )}
                    </label>
                    {reqForm.idProofFileName && (
                      <button
                        type="button"
                        onClick={clearIdProof}
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        Remove file
                      </button>
                    )}
                    {idProofError && (
                      <p role="alert" className="font-body text-body-sm text-error">
                        {idProofError}
                      </p>
                    )}
                    {reqFieldError('idProofDataUrl')}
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
                        onChange={handleAdditionalIdChange}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                        cloud_upload
                      </span>
                      <p className="font-body text-body-sm text-on-surface-variant text-center">
                        Second document copy, e.g. PAN card / company ID — PDF, JPG, PNG or WEBP, max 5 MB
                      </p>
                      {reqForm.additionalIdFileName && (
                        <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                            attach_file
                          </span>
                          {reqForm.additionalIdFileName}
                          <span className="text-on-surface-variant shrink-0">
                            ({(reqForm.additionalIdFileSizeBytes / 1024).toFixed(1)} KB)
                          </span>
                        </span>
                      )}
                    </label>
                    {reqForm.additionalIdFileName && (
                      <button
                        type="button"
                        onClick={clearAdditionalId}
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        Remove file
                      </button>
                    )}
                    {additionalIdError && (
                      <p role="alert" className="font-body text-body-sm text-error">
                        {additionalIdError}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <span id="visitor-photo-label" className="font-label text-label-md text-on-surface">
                      Visitor Photograph <span className="text-on-surface-variant">(Optional)</span>
                    </span>
                    <label
                      htmlFor={FIELD_ID('visitorPhotoDataUrl')}
                      className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer h-full"
                    >
                      <input
                        id={FIELD_ID('visitorPhotoDataUrl')}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleVisitorPhotoChange}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                        photo_camera
                      </span>
                      <p className="font-body text-body-sm text-on-surface-variant text-center">
                        Clear face photo — JPG, PNG or WEBP, max 5 MB. Can also be uploaded at confirmation after approval.
                      </p>
                      {reqForm.visitorPhotoDataUrl && (
                        <span className="flex items-center gap-3">
                          <img
                            src={reqForm.visitorPhotoDataUrl}
                            alt="Visitor preview"
                            className="w-14 h-14 rounded-md object-cover border border-outline-variant"
                          />
                          <span className="font-mono text-mono-sm text-primary break-all">
                            {reqForm.visitorPhotoFileName}
                            <span className="text-on-surface-variant">
                              {' '}({(reqForm.visitorPhotoFileSizeBytes / 1024).toFixed(1)} KB)
                            </span>
                          </span>
                        </span>
                      )}
                    </label>
                    {reqForm.visitorPhotoFileName && (
                      <button
                        type="button"
                        onClick={clearVisitorPhoto}
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                        Remove photo
                      </button>
                    )}
                    {visitorPhotoError && (
                      <p role="alert" className="font-body text-body-sm text-error">
                        {visitorPhotoError}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={reqSubmitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                    >
                      {reqSubmitting ? (
                        <span className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
                          Submitting…
                        </span>
                      ) : (
                        <span>
                          Submit Visitor Pass Request
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                        </span>
                      )}
                    </button>
                    <p className="font-body text-body-sm text-on-surface-variant text-center mt-3">
                      Once approved, your username &amp; temporary password will be emailed to
                      <strong>{reqForm.email || 'your registered email'}</strong>.
                    </p>
                  </div>
                </form>
              )}
            </div>

            {/* Right: Info Panel */}
            <div className="lg:w-1/3 flex flex-col gap-6">
              <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
                <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
                <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                  <li>Fill in all compulsory fields and upload your ID proof.</li>
                  <li>HO/Admin verifies your request, host department and ID proof.</li>
                  <li>On approval, a username and temporary password are created for you.</li>
                  <li>Credentials are sent to your registered email ID.</li>
                  <li>Sign in, upload your photo, confirm — then present your pass UUID at the gate.</li>
                </ol>
              </div>
              <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
                <h3 className="font-headline text-title-lg text-white mb-4">Required Documents</h3>
                <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                  <li>Government ID proof copy (Aadhaar / PAN / Passport / DL / Company ID card)</li>
                  <li>Host department &amp; purpose of visit</li>
                  <li>Valid email ID and mobile number</li>
                  <li>Visitor photograph — upload now or at confirmation (JPG/PNG/WebP)</li>
                </ul>
              </div>
              <div className="mt-auto">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-lg border border-primary text-primary font-label text-label-md text-center hover:bg-primary/10 transition-colors"
                >
                  Already approved? Visitor Login
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
