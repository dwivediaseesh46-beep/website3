import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

type AddressOption = { id: string; label: string; addressLine: string; city: string; state: string; country: string; pincode: string };
type ServiceOption = { id: string; label: string; code: string; description: string };

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi (NCT)', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

const CONSTITUTIONS = [
  'Sole Proprietorship',
  'Partnership Firm',
  'Limited Liability Partnership (LLP)',
  'Private Limited Company',
  'Public Limited Company',
  'One Person Company (OPC)',
  'Trust / Society / NGO',
  'Other',
];

const COUNTRIES = ['India', 'United Arab Emirates', 'Singapore', 'United States', 'United Kingdom', 'Other'];

const SERVICE_OTHER = '__other__';
const MAX_BILL_BYTES = 5 * 1024 * 1024;
const ALLOWED_BILL_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const CIN_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const UDYAM_RE = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;
const PIN_RE = /^[1-9][0-9]{5}$/;
const MOBILE_RE = /^[6-9][0-9]{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BANK_ACCT_RE = /^[0-9]{9,18}$/;

function normalizeMobile(v: string): string {
  let digits = v.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
}

const TRANSFORMS: Record<string, (v: string) => string> = {
  panNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
  confirmPanNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
  tanNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10),
  gstNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15),
  confirmGstNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15),
  cinNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 21),
  msmeNumber: (v) => v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 19),
  ifscCode: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11),
  pincode: (v) => v.replace(/\D/g, '').slice(0, 6),
  phone: normalizeMobile,
  bankAccountNumber: (v) => v.replace(/\D/g, '').slice(0, 18),
  confirmBankAccountNumber: (v) => v.replace(/\D/g, '').slice(0, 18),
};

// Sensitive identifiers masked by default; eye toggle reveals the exact value.
const PII_KEYS: (keyof FormState)[] = [
  'panNumber', 'confirmPanNumber',
  'gstNumber', 'confirmGstNumber',
  'tanNumber', 'cinNumber',
  'bankAccountNumber', 'confirmBankAccountNumber',
  'phone',
];

type FormState = {
  companyName: string;
  tradeName: string;
  constitution: string;
  panNumber: string;
  confirmPanNumber: string;
  gstNumber: string;
  confirmGstNumber: string;
  tanNumber: string;
  cinNumber: string;
  msmeNumber: string;
  address: string;
  addressMasterId: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  serviceMasterId: string;
  serviceOther: string;
  reference: string;
  contactPerson: string;
  email: string;
  phone: string;
  bankAccountHolderName: string;
  bankAccountNumber: string;
  confirmBankAccountNumber: string;
  ifscCode: string;
  bankName: string;
  bankBranch: string;
  purchaseBillFileName: string;
  purchaseBillMimeType: string;
  purchaseBillDataUrl: string;
  purchaseBillFileSizeBytes: number;
  cancelledChequeFileName: string;
  cancelledChequeMimeType: string;
  cancelledChequeDataUrl: string;
  cancelledChequeFileSizeBytes: number;
  msmeCertFileName: string;
  msmeCertMimeType: string;
  msmeCertDataUrl: string;
  msmeCertFileSizeBytes: number;
  gstCertFileName: string;
  gstCertMimeType: string;
  gstCertDataUrl: string;
  gstCertFileSizeBytes: number;
  panCardFileName: string;
  panCardMimeType: string;
  panCardDataUrl: string;
  panCardFileSizeBytes: number;
};

const INITIAL_FORM: FormState = {
  companyName: '', tradeName: '', constitution: '',
  panNumber: '', confirmPanNumber: '', gstNumber: '', confirmGstNumber: '', tanNumber: '', cinNumber: '', msmeNumber: '',
  address: '', addressMasterId: '', city: '', state: '', country: 'India', pincode: '',
  serviceMasterId: '', serviceOther: '', reference: '',
  contactPerson: '', email: '', phone: '',
  bankAccountHolderName: '', bankAccountNumber: '', confirmBankAccountNumber: '', ifscCode: '', bankName: '', bankBranch: '',
  purchaseBillFileName: '', purchaseBillMimeType: '', purchaseBillDataUrl: '', purchaseBillFileSizeBytes: 0,
  cancelledChequeFileName: '', cancelledChequeMimeType: '', cancelledChequeDataUrl: '', cancelledChequeFileSizeBytes: 0,
  msmeCertFileName: '', msmeCertMimeType: '', msmeCertDataUrl: '', msmeCertFileSizeBytes: 0,
  gstCertFileName: '', gstCertMimeType: '', gstCertDataUrl: '', gstCertFileSizeBytes: 0,
  panCardFileName: '', panCardMimeType: '', panCardDataUrl: '', panCardFileSizeBytes: 0,
};

function validateForm(f: FormState): Partial<Record<keyof FormState, string>> {
  const e: Partial<Record<keyof FormState, string>> = {};
  const req = (k: keyof FormState, label: string, min = 1) => {
    const v = String(f[k] ?? '');
    if (!v.trim()) e[k] = `${label} is required.`;
    else if (v.trim().length < min) e[k] = `${label} must be at least ${min} characters.`;
  };

  req('companyName', 'Company name', 3);
  if (f.companyName.trim().length > 120) e.companyName = 'Company name must be at most 120 characters.';

  if (!f.panNumber) e.panNumber = 'PAN number is required.';
  else if (!PAN_RE.test(f.panNumber)) e.panNumber = 'Invalid PAN format. Example: ABCDE1234F.';
  if (!f.confirmPanNumber) e.confirmPanNumber = 'Please re-enter the PAN number to confirm.';
  else if (f.confirmPanNumber !== f.panNumber) e.confirmPanNumber = 'PAN numbers do not match.';

  if (f.gstNumber) {
    if (!GSTIN_RE.test(f.gstNumber)) e.gstNumber = 'Invalid GSTIN format. Example: 22AAAAA0000A1Z5.';
    else {
      const stateCode = Number(f.gstNumber.slice(0, 2));
      if (stateCode < 1 || stateCode > 38) e.gstNumber = 'Invalid GSTIN state code.';
      else if (f.panNumber && f.gstNumber.slice(2, 12) !== f.panNumber) {
        e.gstNumber = 'GSTIN does not match the PAN number entered.';
      }
    }
    if (!f.confirmGstNumber) e.confirmGstNumber = 'Please re-enter the GSTIN to confirm.';
    else if (f.confirmGstNumber !== f.gstNumber) e.confirmGstNumber = 'GSTINs do not match.';
  } else if (f.confirmGstNumber) {
    e.confirmGstNumber = 'GSTIN above is blank — clear this confirmation field.';
  }

  if (f.tanNumber && !PAN_RE.test(f.tanNumber)) e.tanNumber = 'Invalid TAN format. Example: ABCDE1234F.';
  if (f.cinNumber && !CIN_RE.test(f.cinNumber)) e.cinNumber = 'Invalid CIN format (21 characters). Example: U74999DL2020PTC123456.';
  if (f.msmeNumber && !UDYAM_RE.test(f.msmeNumber)) e.msmeNumber = 'Invalid Udyam number. Example: UDYAM-DL-06-0000000.';

  req('address', 'Address', 10);
  req('city', 'City', 2);
  if (!f.state) e.state = 'State is required.';
  if (!f.country) e.country = 'Country is required.';
  if (!f.pincode) e.pincode = 'PIN code is required.';
  else if (!PIN_RE.test(f.pincode)) e.pincode = 'Invalid PIN code. Enter a 6-digit Indian PIN.';

  if (!f.serviceMasterId) {
    if (!f.serviceOther.trim()) e.serviceOther = 'Please specify your service, or select one from the master.';
  }

  req('contactPerson', 'Contact person', 3);
  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim()) || f.email.length > 254) e.email = 'Enter a valid email address.';
  if (!f.phone) e.phone = 'Phone number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';

  req('bankAccountHolderName', 'Account holder name', 3);
  if (!f.bankAccountNumber) e.bankAccountNumber = 'Bank account number is required.';
  else if (!BANK_ACCT_RE.test(f.bankAccountNumber)) e.bankAccountNumber = 'Account number must be 9–18 digits.';
  if (!f.confirmBankAccountNumber) e.confirmBankAccountNumber = 'Please re-enter the account number to confirm.';
  else if (f.confirmBankAccountNumber !== f.bankAccountNumber) e.confirmBankAccountNumber = 'Account numbers do not match.';
  if (!f.ifscCode) e.ifscCode = 'IFSC code is required.';
  else if (!IFSC_RE.test(f.ifscCode)) e.ifscCode = 'Invalid IFSC format. Example: SBIN0123456.';

  if (!f.purchaseBillDataUrl) e.purchaseBillDataUrl = 'Please upload a purchase bill / PO copy for verification.';
  if (!f.cancelledChequeDataUrl) e.cancelledChequeDataUrl = 'Please upload a cancelled cheque / bank statement copy.';

  return e;
}

const FIELD_ID = (k: string) => `vendor-${k}`;

export function VendorRegistrationPage() {
  const navigate = useNavigate();
  const [addresses, setAddresses] = useState<AddressOption[]>([]);
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [fileErrors, setFileErrors] = useState<Record<'bill' | 'cheque' | 'msme' | 'gst' | 'pan', string>>({
    bill: '', cheque: '', msme: '', gst: '', pan: '',
  });

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [visible, setVisible] = useState<Partial<Record<keyof FormState, boolean>>>({});

  useEffect(() => {
    const loadMasters = async () => {
      try {
        const [addrRes, svcRes] = await Promise.all([
          fetch('/api/v3/vendor/master/addresses'),
          fetch('/api/v3/vendor/master/services'),
        ]);
        if (addrRes.ok) {
          const data = await addrRes.json();
          setAddresses(data.addresses ?? []);
        }
        if (svcRes.ok) {
          const data = await svcRes.json();
          setServices(data.services ?? []);
        }
      } catch {
        setError('Unable to load master data. Please retry.');
      }
    };
    void loadMasters();
  }, []);

  const setField = (key: keyof FormState, raw: string) => {
    const transform = TRANSFORMS[key];
    const value = transform ? transform(raw) : raw;
    setForm((prev) => ({ ...prev, [key]: value }));
    if (touched[key] || errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurField = (key: keyof FormState) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors(validateForm(form));
  };

  type UploadKind = 'bill' | 'cheque' | 'msme' | 'gst' | 'pan';

  const clearUpload = (kind: UploadKind) => {
    setFileErrors((prev) => ({ ...prev, [kind]: '' }));
    if (kind === 'bill') {
      setForm((prev) => ({
        ...prev,
        purchaseBillFileName: '', purchaseBillMimeType: '', purchaseBillDataUrl: '', purchaseBillFileSizeBytes: 0,
      }));
      setTouched((prev) => ({ ...prev, purchaseBillDataUrl: true }));
      setErrors((prev) => ({
        ...prev,
        purchaseBillDataUrl: 'Please upload a purchase bill / PO copy for verification.',
      }));
    } else if (kind === 'cheque') {
      setForm((prev) => ({
        ...prev,
        cancelledChequeFileName: '', cancelledChequeMimeType: '', cancelledChequeDataUrl: '', cancelledChequeFileSizeBytes: 0,
      }));
      setTouched((prev) => ({ ...prev, cancelledChequeDataUrl: true }));
      setErrors((prev) => ({
        ...prev,
        cancelledChequeDataUrl: 'Please upload a cancelled cheque / bank statement copy.',
      }));
    } else if (kind === 'msme') {
      setForm((prev) => ({
        ...prev,
        msmeCertFileName: '', msmeCertMimeType: '', msmeCertDataUrl: '', msmeCertFileSizeBytes: 0,
      }));
    } else if (kind === 'gst') {
      setForm((prev) => ({
        ...prev,
        gstCertFileName: '', gstCertMimeType: '', gstCertDataUrl: '', gstCertFileSizeBytes: 0,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        panCardFileName: '', panCardMimeType: '', panCardDataUrl: '', panCardFileSizeBytes: 0,
      }));
    }
  };

  const handleUpload = (kind: UploadKind) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileErrors((prev) => ({ ...prev, [kind]: '' }));
    if (!ALLOWED_BILL_MIMES.includes(file.type)) {
      setFileErrors((prev) => ({ ...prev, [kind]: 'Only PDF, JPG, PNG or WEBP files are accepted.' }));
      return;
    }
    if (file.size > MAX_BILL_BYTES) {
      setFileErrors((prev) => ({ ...prev, [kind]: 'File is larger than 5 MB. Please upload a smaller file.' }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      if (kind === 'bill') {
        setForm((prev) => ({
          ...prev,
          purchaseBillFileName: file.name,
          purchaseBillMimeType: file.type,
          purchaseBillDataUrl: dataUrl,
          purchaseBillFileSizeBytes: file.size,
        }));
        setTouched((prev) => ({ ...prev, purchaseBillDataUrl: true }));
        setErrors((prev) => {
          const next = { ...prev };
          delete next.purchaseBillDataUrl;
          return next;
        });
      } else if (kind === 'cheque') {
        setForm((prev) => ({
          ...prev,
          cancelledChequeFileName: file.name,
          cancelledChequeMimeType: file.type,
          cancelledChequeDataUrl: dataUrl,
          cancelledChequeFileSizeBytes: file.size,
        }));
        setTouched((prev) => ({ ...prev, cancelledChequeDataUrl: true }));
        setErrors((prev) => {
          const next = { ...prev };
          delete next.cancelledChequeDataUrl;
          return next;
        });
      } else if (kind === 'msme') {
        setForm((prev) => ({
          ...prev,
          msmeCertFileName: file.name,
          msmeCertMimeType: file.type,
          msmeCertDataUrl: dataUrl,
          msmeCertFileSizeBytes: file.size,
        }));
      } else if (kind === 'gst') {
        setForm((prev) => ({
          ...prev,
          gstCertFileName: file.name,
          gstCertMimeType: file.type,
          gstCertDataUrl: dataUrl,
          gstCertFileSizeBytes: file.size,
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          panCardFileName: file.name,
          panCardMimeType: file.type,
          panCardDataUrl: dataUrl,
          panCardFileSizeBytes: file.size,
        }));
      }
    };
    reader.onerror = () =>
      setFileErrors((prev) => ({ ...prev, [kind]: 'Could not read the selected file. Please try again.' }));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validation = validateForm(form);
    setErrors(validation);
    setTouched(
      Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<Record<keyof FormState, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof FormState)[])[0];
    if (firstInvalid) {
      setError('Please fix the highlighted fields and resubmit.');
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const { confirmPanNumber: _cp, confirmGstNumber: _cg, confirmBankAccountNumber: _cb, ...baseForm } = form;
      const payload = {
        ...baseForm,
        companyName: form.companyName.trim(),
        tradeName: form.tradeName.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone,
        address: form.address.trim(),
        city: form.city.trim(),
        serviceMasterId: form.serviceMasterId === SERVICE_OTHER ? '' : form.serviceMasterId,
        serviceOther: form.serviceMasterId === SERVICE_OTHER ? form.serviceOther.trim() : '',
        bankAccountHolderName: form.bankAccountHolderName.trim(),
        bankName: form.bankName.trim(),
        bankBranch: form.bankBranch.trim(),
      };
      const res = await fetch('/api/v3/vendor/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(data.error?.error || data.error || data.message || 'Registration failed. Please retry.');
        setSubmitting(false);
        return;
      }
      setSubmitted(true);
      setSubmitting(false);
    } catch {
      setError('Network error. Please check your connection and retry.');
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setTouched({});
    setErrors({});
    setVisible({});
    setFileErrors({ bill: '', cheque: '', msme: '', gst: '', pan: '' });
    setSubmitted(false);
    setError('');
  };

  const inputCls = (key: keyof FormState) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${PII_KEYS.includes(key) ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      touched[key] && errors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const typeFor = (key: keyof FormState, fallback: string) =>
    PII_KEYS.includes(key) ? (visible[key] ? 'text' : 'password') : fallback;

  const eyeBtn = (key: keyof FormState) => (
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

  const fieldError = (key: keyof FormState) =>
    touched[key] && errors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof FormState) => ({
    id: FIELD_ID(key),
    'aria-invalid': touched[key] && errors[key] ? true : undefined,
    'aria-describedby': touched[key] && errors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

  const SectionTitle = ({ n, title }: { n: number; title: string }) => (
    <div className="md:col-span-2 flex items-center gap-2 pt-2">
      <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary font-label text-label-sm shrink-0">
        {n}
      </span>
      <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
      <span className="flex-1 border-t border-outline-variant" aria-hidden="true" />
    </div>
  );

  if (submitted) {
    return (
      <section className="min-h-screen flex flex-col bg-surface text-on-surface">
        <div className="max-w-2xl mx-auto px-page-margin py-section flex flex-col items-center justify-center text-center">
          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-xl max-w-lg w-full">
            <div className="mb-6">
              <span className="material-symbols-outlined text-primary text-headline-lg" aria-hidden="true">
                check_circle
              </span>
            </div>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface mb-3">
              Vendor Registration Submitted
            </h2>
            <p className="font-body text-body-md text-on-surface-variant mb-6 text-pretty">
              Your registration request has been received and is pending admin verification.
              Once approved, your username and temporary password will be shared on your registered
              email ID ({form.email}).
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container-low transition-colors"
              >
                Register Another Vendor
              </button>
              <Link
                to="/vendor/login"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
              >
                Vendor Login
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-screen flex flex-col bg-surface text-on-surface">
      <div className="max-w-4xl mx-auto px-page-margin py-section">
        <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl">
          {/* Left: Registration Form */}
          <div className="flex-1 lg:w-2/3">
            <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-8">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-tertiary">
                    Vendor Onboarding · SAVIOR Webstore
                  </span>
                  <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                    Vendor Registration
                  </h2>
                </div>
                <p className="font-body text-body-md text-on-surface-variant text-right lg:text-left max-w-md">
                  Fields marked with <span className="text-error">*</span> are compulsory.
                  Your request will be verified by STJ admin before credentials are issued.
                </p>
              </div>

              {error && (
                <div className="rounded-lg bg-error-container/60 border border-error/40 p-3 mb-6 text-error flex items-center gap-2">
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    error
                  </span>
                  <p className="font-body text-body-md">{error}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                <SectionTitle n={1} title="Company Identity" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('companyName')} className="font-label text-label-md text-on-surface">
                    Legal Company Name <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('companyName')}
                    type="text"
                    autoComplete="organization"
                    maxLength={120}
                    value={form.companyName}
                    onChange={(e) => setField('companyName', e.target.value)}
                    onBlur={() => blurField('companyName')}
                    placeholder="e.g. ABC Engineering Pvt. Ltd."
                    className={inputCls('companyName')}
                  />
                  {fieldError('companyName')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('tradeName')} className="font-label text-label-md text-on-surface">
                    Trade Name / Doing Business As
                  </label>
                  <input
                    {...ariaFor('tradeName')}
                    type="text"
                    autoComplete="organization"
                    maxLength={120}
                    value={form.tradeName}
                    onChange={(e) => setField('tradeName', e.target.value)}
                    onBlur={() => blurField('tradeName')}
                    placeholder="If different from legal name"
                    className={inputCls('tradeName')}
                  />
                  {fieldError('tradeName')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('constitution')} className="font-label text-label-md text-on-surface">
                    Constitution / Business Type
                  </label>
                  <select
                    {...ariaFor('constitution')}
                    value={form.constitution}
                    onChange={(e) => setField('constitution', e.target.value)}
                    onBlur={() => blurField('constitution')}
                    className={inputCls('constitution')}
                  >
                    <option value="">Select constitution</option>
                    {CONSTITUTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  {fieldError('constitution')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('cinNumber')} className="font-label text-label-md text-on-surface">
                    CIN Number
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('cinNumber')}
                      type={typeFor('cinNumber', 'text')}
                      maxLength={21}
                      value={form.cinNumber}
                      onChange={(e) => setField('cinNumber', e.target.value)}
                      onBlur={() => blurField('cinNumber')}
                      placeholder="U74999DL2020PTC123456"
                      className={`${inputCls('cinNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('cinNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">21-char Corporate Identification Number</p>
                  {fieldError('cinNumber')}
                </div>

                <SectionTitle n={2} title="Tax & Compliance" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('panNumber')} className="font-label text-label-md text-on-surface">
                    PAN Number <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('panNumber')}
                      type={typeFor('panNumber', 'text')}
                      maxLength={10}
                      value={form.panNumber}
                      onChange={(e) => setField('panNumber', e.target.value)}
                      onBlur={() => blurField('panNumber')}
                      placeholder="ABCDE1234F"
                      className={`${inputCls('panNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('panNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">10 characters · 5 letters + 4 digits + 1 letter · masked for privacy</p>
                  {fieldError('panNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('confirmPanNumber')} className="font-label text-label-md text-on-surface">
                    Confirm PAN Number <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('confirmPanNumber')}
                      type={typeFor('confirmPanNumber', 'text')}
                      maxLength={10}
                      value={form.confirmPanNumber}
                      onChange={(e) => setField('confirmPanNumber', e.target.value)}
                      onBlur={() => blurField('confirmPanNumber')}
                      placeholder="Re-enter PAN number"
                      className={`${inputCls('confirmPanNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('confirmPanNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">Re-enter exactly as above to confirm</p>
                  {fieldError('confirmPanNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('gstNumber')} className="font-label text-label-md text-on-surface">
                    GSTIN
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('gstNumber')}
                      type={typeFor('gstNumber', 'text')}
                      maxLength={15}
                      value={form.gstNumber}
                      onChange={(e) => setField('gstNumber', e.target.value)}
                      onBlur={() => blurField('gstNumber')}
                      placeholder="22AAAAA0000A1Z5"
                      className={`${inputCls('gstNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('gstNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">15 characters · embedded PAN must match above · masked for privacy</p>
                  {fieldError('gstNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('confirmGstNumber')} className="font-label text-label-md text-on-surface">
                    Confirm GSTIN
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('confirmGstNumber')}
                      type={typeFor('confirmGstNumber', 'text')}
                      maxLength={15}
                      value={form.confirmGstNumber}
                      onChange={(e) => setField('confirmGstNumber', e.target.value)}
                      onBlur={() => blurField('confirmGstNumber')}
                      placeholder="Re-enter GSTIN (only if entered above)"
                      className={`${inputCls('confirmGstNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('confirmGstNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">Required only when GSTIN is entered above</p>
                  {fieldError('confirmGstNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('tanNumber')} className="font-label text-label-md text-on-surface">
                    TAN Number
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('tanNumber')}
                      type={typeFor('tanNumber', 'text')}
                      maxLength={10}
                      value={form.tanNumber}
                      onChange={(e) => setField('tanNumber', e.target.value)}
                      onBlur={() => blurField('tanNumber')}
                      placeholder="ABCDE1234F"
                      className={`${inputCls('tanNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('tanNumber')}
                  </div>
                  {fieldError('tanNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('msmeNumber')} className="font-label text-label-md text-on-surface">
                    MSME / Udyam Registration
                  </label>
                  <input
                    {...ariaFor('msmeNumber')}
                    type="text"
                    maxLength={19}
                    value={form.msmeNumber}
                    onChange={(e) => setField('msmeNumber', e.target.value)}
                    onBlur={() => blurField('msmeNumber')}
                    placeholder="UDYAM-DL-06-0000000"
                    className={`${inputCls('msmeNumber')} uppercase font-mono`}
                  />
                  {fieldError('msmeNumber')}
                </div>

                <SectionTitle n={3} title="Registered Address" />

                <div className="md:col-span-2 flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('address')} className="font-label text-label-md text-on-surface">
                    Address <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('address')}
                    type="text"
                    autoComplete="street-address"
                    maxLength={300}
                    value={form.address}
                    onChange={(e) => setField('address', e.target.value)}
                    onBlur={() => blurField('address')}
                    placeholder="Plot / building, street, floor, landmark"
                    className={inputCls('address')}
                  />
                  {fieldError('address')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('city')} className="font-label text-label-md text-on-surface">
                    City <span className="text-error">*</span>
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
                  <label htmlFor={FIELD_ID('state')} className="font-label text-label-md text-on-surface">
                    State <span className="text-error">*</span>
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
                  <label htmlFor={FIELD_ID('pincode')} className="font-label text-label-md text-on-surface">
                    PIN Code <span className="text-error">*</span>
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

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('country')} className="font-label text-label-md text-on-surface">
                    Country <span className="text-error">*</span>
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

                <div className="md:col-span-2 flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('addressMasterId')} className="font-label text-label-md text-on-surface">
                    Registered Address (Central Master)
                  </label>
                  <select
                    {...ariaFor('addressMasterId')}
                    value={form.addressMasterId}
                    onChange={(e) => setField('addressMasterId', e.target.value)}
                    onBlur={() => blurField('addressMasterId')}
                    className={inputCls('addressMasterId')}
                  >
                    <option value="">Select from central master (optional)</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} — {a.addressLine}, {a.city}, {a.state}, {a.country}
                      </option>
                    ))}
                  </select>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Existing registered vendors may link their verified master address instead of retyping it above.
                  </p>
                </div>

                <SectionTitle n={4} title="Service & Reference" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('serviceMasterId')} className="font-label text-label-md text-on-surface">
                    Service Category <span className="text-error">*</span>
                  </label>
                  <select
                    {...ariaFor('serviceMasterId')}
                    value={form.serviceMasterId}
                    onChange={(e) => setField('serviceMasterId', e.target.value)}
                    onBlur={() => blurField('serviceMasterId')}
                    className={inputCls('serviceMasterId')}
                  >
                    <option value="">Select service from central master</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} ({s.code})
                      </option>
                    ))}
                    <option value={SERVICE_OTHER}>Other — specify below</option>
                  </select>
                  {fieldError('serviceMasterId')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('reference')} className="font-label text-label-md text-on-surface">
                    Reference (if any)
                  </label>
                  <input
                    {...ariaFor('reference')}
                    type="text"
                    maxLength={120}
                    value={form.reference}
                    onChange={(e) => setField('reference', e.target.value)}
                    onBlur={() => blurField('reference')}
                    placeholder="STJ employee / partner reference code"
                    className={inputCls('reference')}
                  />
                  {fieldError('reference')}
                </div>

                {form.serviceMasterId === SERVICE_OTHER && (
                  <div className="md:col-span-2 flex flex-col gap-2">
                    <label htmlFor={FIELD_ID('serviceOther')} className="font-label text-label-md text-on-surface">
                      Specify Service <span className="text-error">*</span>
                    </label>
                    <input
                      {...ariaFor('serviceOther')}
                      type="text"
                      maxLength={200}
                      value={form.serviceOther}
                      onChange={(e) => setField('serviceOther', e.target.value)}
                      onBlur={() => blurField('serviceOther')}
                      placeholder="Describe your service offering"
                      className={inputCls('serviceOther')}
                    />
                    {fieldError('serviceOther')}
                  </div>
                )}

                <SectionTitle n={5} title="Primary Contact" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('contactPerson')} className="font-label text-label-md text-on-surface">
                    Contact Person <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('contactPerson')}
                    type="text"
                    autoComplete="name"
                    maxLength={80}
                    value={form.contactPerson}
                    onChange={(e) => setField('contactPerson', e.target.value)}
                    onBlur={() => blurField('contactPerson')}
                    placeholder="Full name of contact person"
                    className={inputCls('contactPerson')}
                  />
                  {fieldError('contactPerson')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('email')} className="font-label text-label-md text-on-surface">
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
                    placeholder="vendor@company.com"
                    className={inputCls('email')}
                  />
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Login credentials will be sent to this email after approval.
                  </p>
                  {fieldError('email')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('phone')} className="font-label text-label-md text-on-surface">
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
                  <p className="font-mono text-mono-xs text-on-surface-variant">10-digit Indian mobile (starts 6–9)</p>
                  {fieldError('phone')}
                </div>

                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-md text-on-surface" aria-hidden="true">
                    &nbsp;
                  </span>
                  <p className="font-body text-body-sm text-on-surface-variant flex items-center gap-1.5 h-full">
                    <span className="material-symbols-outlined text-primary text-title-md shrink-0" aria-hidden="true">
                      verified_user
                    </span>
                    PAN, GSTIN and contact details are verified by STJ admin before activation.
                  </p>
                </div>

                <SectionTitle n={6} title="Bank Details (for Payments)" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('bankAccountHolderName')} className="font-label text-label-md text-on-surface">
                    Account Holder Name <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('bankAccountHolderName')}
                    type="text"
                    autoComplete="cc-name"
                    maxLength={80}
                    value={form.bankAccountHolderName}
                    onChange={(e) => setField('bankAccountHolderName', e.target.value)}
                    onBlur={() => blurField('bankAccountHolderName')}
                    placeholder="As per bank records"
                    className={inputCls('bankAccountHolderName')}
                  />
                  {fieldError('bankAccountHolderName')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('bankAccountNumber')} className="font-label text-label-md text-on-surface">
                    Account Number <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('bankAccountNumber')}
                      type={typeFor('bankAccountNumber', 'text')}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={18}
                      value={form.bankAccountNumber}
                      onChange={(e) => setField('bankAccountNumber', e.target.value)}
                      onBlur={() => blurField('bankAccountNumber')}
                      placeholder="9–18 digit account number"
                      className={`${inputCls('bankAccountNumber')} font-mono`}
                    />
                    {eyeBtn('bankAccountNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">Masked for privacy — tap eye to view</p>
                  {fieldError('bankAccountNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('confirmBankAccountNumber')} className="font-label text-label-md text-on-surface">
                    Confirm Account Number <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('confirmBankAccountNumber')}
                      type={typeFor('confirmBankAccountNumber', 'text')}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={18}
                      value={form.confirmBankAccountNumber}
                      onChange={(e) => setField('confirmBankAccountNumber', e.target.value)}
                      onBlur={() => blurField('confirmBankAccountNumber')}
                      placeholder="Re-enter account number"
                      className={`${inputCls('confirmBankAccountNumber')} font-mono`}
                    />
                    {eyeBtn('confirmBankAccountNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">Re-enter exactly as above to confirm</p>
                  {fieldError('confirmBankAccountNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('ifscCode')} className="font-label text-label-md text-on-surface">
                    IFSC Code <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('ifscCode')}
                    type="text"
                    maxLength={11}
                    value={form.ifscCode}
                    onChange={(e) => setField('ifscCode', e.target.value)}
                    onBlur={() => blurField('ifscCode')}
                    placeholder="SBIN0123456"
                    className={`${inputCls('ifscCode')} uppercase font-mono`}
                  />
                  <p className="font-mono text-mono-xs text-on-surface-variant">11 characters · 4-letter bank code + 0 + 6-char branch</p>
                  {fieldError('ifscCode')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('bankName')} className="font-label text-label-md text-on-surface">
                    Bank Name
                  </label>
                  <input
                    {...ariaFor('bankName')}
                    type="text"
                    maxLength={80}
                    value={form.bankName}
                    onChange={(e) => setField('bankName', e.target.value)}
                    onBlur={() => blurField('bankName')}
                    placeholder="e.g. State Bank of India"
                    className={inputCls('bankName')}
                  />
                  {fieldError('bankName')}
                </div>

                <div className="flex flex-col gap-2 md:col-span-2">
                  <label htmlFor={FIELD_ID('bankBranch')} className="font-label text-label-md text-on-surface">
                    Bank Branch
                  </label>
                  <input
                    {...ariaFor('bankBranch')}
                    type="text"
                    maxLength={120}
                    value={form.bankBranch}
                    onChange={(e) => setField('bankBranch', e.target.value)}
                    onBlur={() => blurField('bankBranch')}
                    placeholder="Branch name / city"
                    className={inputCls('bankBranch')}
                  />
                  {fieldError('bankBranch')}
                </div>

                <SectionTitle n={7} title="Supporting Documents" />

                <div className="flex flex-col gap-2">
                  <span id="purchase-bill-label" className="font-label text-label-md text-on-surface">
                    Purchase Bill / PO Copy <span className="text-error">*</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('purchaseBillDataUrl')}
                    className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer h-full ${
                      touched.purchaseBillDataUrl && errors.purchaseBillDataUrl
                        ? 'border-error'
                        : 'border-outline-variant hover:border-primary/50'
                    }`}
                  >
                    <input
                      id={FIELD_ID('purchaseBillDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleUpload('bill')}
                      aria-describedby={
                        touched.purchaseBillDataUrl && errors.purchaseBillDataUrl
                          ? `${FIELD_ID('purchaseBillDataUrl')}-error`
                          : undefined
                      }
                      aria-invalid={touched.purchaseBillDataUrl && errors.purchaseBillDataUrl ? true : undefined}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      cloud_upload
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      Latest purchase bill / PO — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.purchaseBillFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.purchaseBillFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.purchaseBillFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.purchaseBillFileName && (
                    <button
                      type="button"
                      onClick={() => clearUpload('bill')}
                      className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      Remove file
                    </button>
                  )}
                  {fileErrors.bill && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {fileErrors.bill}
                    </p>
                  )}
                  {fieldError('purchaseBillDataUrl')}
                </div>

                <div className="flex flex-col gap-2">
                  <span id="cancelled-cheque-label" className="font-label text-label-md text-on-surface">
                    Cancelled Cheque / Bank Statement <span className="text-error">*</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('cancelledChequeDataUrl')}
                    className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer h-full ${
                      touched.cancelledChequeDataUrl && errors.cancelledChequeDataUrl
                        ? 'border-error'
                        : 'border-outline-variant hover:border-primary/50'
                    }`}
                  >
                    <input
                      id={FIELD_ID('cancelledChequeDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleUpload('cheque')}
                      aria-describedby={
                        touched.cancelledChequeDataUrl && errors.cancelledChequeDataUrl
                          ? `${FIELD_ID('cancelledChequeDataUrl')}-error`
                          : undefined
                      }
                      aria-invalid={touched.cancelledChequeDataUrl && errors.cancelledChequeDataUrl ? true : undefined}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      account_balance
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      First page showing account number, IFSC &amp; holder name — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.cancelledChequeFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.cancelledChequeFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.cancelledChequeFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.cancelledChequeFileName && (
                    <button
                      type="button"
                      onClick={() => clearUpload('cheque')}
                      className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      Remove file
                    </button>
                  )}
                  {fileErrors.cheque && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {fileErrors.cheque}
                    </p>
                  )}
                  {fieldError('cancelledChequeDataUrl')}
                </div>

                <div className="flex flex-col gap-2">
                  <span id="msme-cert-label" className="font-label text-label-md text-on-surface">
                    MSME / Udyam Certificate <span className="text-on-surface-variant">(Optional)</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('msmeCertDataUrl')}
                    className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer h-full"
                  >
                    <input
                      id={FIELD_ID('msmeCertDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleUpload('msme')}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      workspace_premium
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      Udyam registration certificate copy — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.msmeCertFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.msmeCertFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.msmeCertFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.msmeCertFileName && (
                    <button
                      type="button"
                      onClick={() => clearUpload('msme')}
                      className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      Remove file
                    </button>
                  )}
                  {fileErrors.msme && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {fileErrors.msme}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <span id="gst-cert-label" className="font-label text-label-md text-on-surface">
                    GST Registration Certificate <span className="text-on-surface-variant">(Optional)</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('gstCertDataUrl')}
                    className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer h-full"
                  >
                    <input
                      id={FIELD_ID('gstCertDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleUpload('gst')}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      receipt_long
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      GSTIN registration certificate copy — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.gstCertFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.gstCertFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.gstCertFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.gstCertFileName && (
                    <button
                      type="button"
                      onClick={() => clearUpload('gst')}
                      className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      Remove file
                    </button>
                  )}
                  {fileErrors.gst && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {fileErrors.gst}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <span id="pan-card-label" className="font-label text-label-md text-on-surface">
                    PAN Card Copy <span className="text-on-surface-variant">(Optional)</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('panCardDataUrl')}
                    className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer h-full"
                  >
                    <input
                      id={FIELD_ID('panCardDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleUpload('pan')}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      badge
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      Company PAN card copy — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.panCardFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.panCardFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.panCardFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.panCardFileName && (
                    <button
                      type="button"
                      onClick={() => clearUpload('pan')}
                      className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      Remove file
                    </button>
                  )}
                  {fileErrors.pan && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {fileErrors.pan}
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting || loading}
                    className="inline-flex items-center justify-center gap-2 w-full px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
                        Submitting…
                      </span>
                    ) : (
                      <span>
                        Submit Vendor Registration
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                      </span>
                    )}
                  </button>
                  <p className="font-body text-body-sm text-on-surface-variant text-center mt-3">
                    Once approved, your login credentials will be emailed to
                    <strong>{form.email || 'your registered email'}</strong>.
                  </p>
                </div>
              </form>
            </div>
          </div>

          {/* Right: Info Panel */}
          <div className="lg:w-1/3 flex flex-col gap-6">
            <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
              <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
              <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                <li>
                  Fill in all compulsory fields and upload your latest purchase bill.
                </li>
                <li>
                  STJ admin reviews your registration and verifies the documents.
                </li>
                <li>
                  On approval, a username and temporary password are created for you.
                </li>
                <li>
                  Credentials are sent to your registered email ID.
                </li>
                <li>
                  Sign in via Vendor Login to access the vendor portal.
                </li>
              </ol>
            </div>
            <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
              <h3 className="font-headline text-title-lg text-white mb-4">Required Documents</h3>
              <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                <li>Company PAN card</li>
                <li>GST registration certificate (if applicable)</li>
                <li>Latest purchase bill / PO copy</li>
                <li>Cancelled cheque / bank statement (account proof)</li>
                <li>MSME/Udyam certificate, GST certificate &amp; PAN card copy (optional)</li>
                <li>Valid email ID and mobile number</li>
              </ul>
            </div>
            <div className="mt-auto">
              <Link
                to="/vendor/login"
                className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-lg border border-primary text-primary font-label text-label-md text-center hover:bg-primary/10 transition-colors"
              >
                Already registered? Vendor Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
