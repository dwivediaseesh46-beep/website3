import { useState } from 'react';
import { Link } from 'react-router-dom';

type AuthMode = 'landing' | 'register' | 'login';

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

const MAX_INVOICE_BYTES = 5 * 1024 * 1024;
const ALLOWED_INVOICE_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CIN_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const UDYAM_RE = /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/;
const PIN_RE = /^[1-9][0-9]{5}$/;
const MOBILE_RE = /^[6-9][0-9]{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  pincode: (v) => v.replace(/\D/g, '').slice(0, 6),
  phone: normalizeMobile,
};

type RegisterForm = {
  organization: string;
  tradeName: string;
  constitution: string;
  cinNumber: string;
  panNumber: string;
  confirmPanNumber: string;
  gstNumber: string;
  confirmGstNumber: string;
  tanNumber: string;
  msmeNumber: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  contactPerson: string;
  email: string;
  phone: string;
  geoPlaceName: string;
  geoLatitude: string;
  geoLongitude: string;
  invoiceFileName: string;
  invoiceMimeType: string;
  invoiceDataUrl: string;
  invoiceFileSizeBytes: number;
};

const INITIAL_REGISTER: RegisterForm = {
  organization: '', tradeName: '', constitution: '', cinNumber: '',
  panNumber: '', confirmPanNumber: '', gstNumber: '', confirmGstNumber: '', tanNumber: '', msmeNumber: '',
  address: '', city: '', state: '', country: 'India', pincode: '',
  contactPerson: '', email: '', phone: '',
  geoPlaceName: '', geoLatitude: '', geoLongitude: '',
  invoiceFileName: '', invoiceMimeType: '', invoiceDataUrl: '', invoiceFileSizeBytes: 0,
};

type LoginForm = { email: string; phone: string; password: string };
const INITIAL_LOGIN: LoginForm = { email: '', phone: '', password: '' };

const PII_KEYS: (keyof RegisterForm | keyof LoginForm)[] = [
  'panNumber', 'confirmPanNumber', 'gstNumber', 'confirmGstNumber',
  'tanNumber', 'cinNumber', 'msmeNumber', 'phone', 'password',
];

const FIELD_ID = (k: string) => `cust-${k}`;

function validateRegister(f: RegisterForm): Partial<Record<keyof RegisterForm, string>> {
  const e: Partial<Record<keyof RegisterForm, string>> = {};
  const req = (k: keyof RegisterForm, label: string, min = 1) => {
    const v = String(f[k] ?? '');
    if (!v.trim()) e[k] = `${label} is required.`;
    else if (v.trim().length < min) e[k] = `${label} must be at least ${min} characters.`;
  };

  req('organization', 'Company / organization', 3);
  if (f.organization.trim().length > 120) e.organization = 'Organization must be at most 120 characters.';

  // Optional identifiers: format-checked only when entered.
  if (f.cinNumber && !CIN_RE.test(f.cinNumber)) e.cinNumber = 'Invalid CIN format (21 characters).';
  if (f.tanNumber && !PAN_RE.test(f.tanNumber)) e.tanNumber = 'Invalid TAN format. Example: ABCDE1234F.';
  if (f.msmeNumber && !UDYAM_RE.test(f.msmeNumber)) e.msmeNumber = 'Invalid Udyam number. Example: UDYAM-DL-06-0000000.';

  if (f.panNumber && !PAN_RE.test(f.panNumber)) e.panNumber = 'Invalid PAN format. Example: ABCDE1234F.';
  if (f.panNumber) {
    if (!f.confirmPanNumber) e.confirmPanNumber = 'Please re-enter the PAN number to confirm.';
    else if (f.confirmPanNumber !== f.panNumber) e.confirmPanNumber = 'PAN numbers do not match.';
  } else if (f.confirmPanNumber) {
    e.confirmPanNumber = 'PAN above is blank — clear this confirmation field.';
  }

  if (f.gstNumber) {
    if (!GSTIN_RE.test(f.gstNumber)) e.gstNumber = 'Invalid GSTIN format. Example: 22AAAAA0000A1Z5.';
    else {
      const stateCode = Number(f.gstNumber.slice(0, 2));
      if (stateCode < 1 || stateCode > 38) e.gstNumber = 'Invalid GSTIN state code.';
      else if (f.panNumber && PAN_RE.test(f.panNumber) && f.gstNumber.slice(2, 12) !== f.panNumber) {
        e.gstNumber = 'GSTIN does not match the PAN number entered.';
      }
    }
    if (!f.confirmGstNumber) e.confirmGstNumber = 'Please re-enter the GSTIN to confirm.';
    else if (f.confirmGstNumber !== f.gstNumber) e.confirmGstNumber = 'GSTINs do not match.';
  } else if (f.confirmGstNumber) {
    e.confirmGstNumber = 'GSTIN above is blank — clear this confirmation field.';
  }

  req('address', 'Address', 10);
  req('city', 'City', 2);
  if (!f.state) e.state = 'State is required.';
  if (!f.country) e.country = 'Country is required.';
  if (!f.pincode) e.pincode = 'PIN code is required.';
  else if (!PIN_RE.test(f.pincode)) e.pincode = 'Invalid PIN code. Enter a 6-digit Indian PIN.';

  req('contactPerson', 'Contact person', 3);
  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim()) || f.email.length > 254) e.email = 'Enter a valid email address.';
  if (!f.phone) e.phone = 'Phone number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';

  const lat = f.geoLatitude.trim();
  const lng = f.geoLongitude.trim();
  if (lat && !lng) e.geoLongitude = 'Enter longitude too, or clear both coordinates.';
  if (!lat && lng) e.geoLatitude = 'Enter latitude too, or clear both coordinates.';
  if (lat && (Number.isNaN(Number(lat)) || Number(lat) < -90 || Number(lat) > 90)) {
    e.geoLatitude = 'Latitude must be between -90 and 90.';
  }
  if (lng && (Number.isNaN(Number(lng)) || Number(lng) < -180 || Number(lng) > 180)) {
    e.geoLongitude = 'Longitude must be between -180 and 180.';
  }

  if (!f.invoiceDataUrl) e.invoiceDataUrl = 'Please upload your latest invoice for verification.';

  return e;
}

function validateLogin(f: LoginForm): Partial<Record<keyof LoginForm, string>> {
  const e: Partial<Record<keyof LoginForm, string>> = {};
  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim())) e.email = 'Enter a valid email address.';
  if (!f.phone) e.phone = 'Phone number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (!f.password) e.password = 'Password is required.';
  return e;
}

function fnError(data: any, fallback: string): string {
  if (typeof data?.error === 'string') return data.error;
  return data?.error?.error || data?.error?.message || data?.message || fallback;
}

export function CustomerPortalPage() {
  const [mode, setMode] = useState<AuthMode>('landing');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');

  // Geo-location picker (place search via OpenStreetMap Nominatim — no API key)
  const [geoQuery, setGeoQuery] = useState('');
  const [geoResults, setGeoResults] = useState<{ display_name: string; lat: string; lon: string }[]>([]);
  const [geoSearching, setGeoSearching] = useState(false);
  const [geoError, setGeoError] = useState('');

  const [form, setForm] = useState<RegisterForm>(INITIAL_REGISTER);
  const [touched, setTouched] = useState<Partial<Record<keyof RegisterForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterForm, string>>>({});

  const [loginForm, setLoginForm] = useState<LoginForm>(INITIAL_LOGIN);
  const [loginTouched, setLoginTouched] = useState<Partial<Record<keyof LoginForm, boolean>>>({});
  const [loginErrors, setLoginErrors] = useState<Partial<Record<keyof LoginForm, string>>>({});

  const [visible, setVisible] = useState<Partial<Record<string, boolean>>>({});

  const setField = (key: keyof RegisterForm, raw: string) => {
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

  const blurField = (key: keyof RegisterForm) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors(validateRegister(form));
  };

  const setLoginField = (key: keyof LoginForm, raw: string) => {
    const value = key === 'phone' ? normalizeMobile(raw) : raw;
    setLoginForm((prev) => ({ ...prev, [key]: value }));
    if (loginTouched[key] || loginErrors[key]) {
      setLoginErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurLogin = (key: keyof LoginForm) => {
    setLoginTouched((prev) => ({ ...prev, [key]: true }));
    setLoginErrors(validateLogin(loginForm));
  };

  const clearInvoice = () => {
    setFileError('');
    setForm((prev) => ({
      ...prev,
      invoiceFileName: '', invoiceMimeType: '', invoiceDataUrl: '', invoiceFileSizeBytes: 0,
    }));
    setTouched((prev) => ({ ...prev, invoiceDataUrl: true }));
    setErrors((prev) => ({
      ...prev,
      invoiceDataUrl: 'Please upload your latest invoice for verification.',
    }));
  };

  const handleInvoiceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError('');
    if (!ALLOWED_INVOICE_MIMES.includes(file.type)) {
      setFileError('Only PDF, JPG, PNG or WEBP files are accepted.');
      return;
    }
    if (file.size > MAX_INVOICE_BYTES) {
      setFileError('File is larger than 5 MB. Please upload a smaller file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setForm((prev) => ({
        ...prev,
        invoiceFileName: file.name,
        invoiceMimeType: file.type,
        invoiceDataUrl: dataUrl,
        invoiceFileSizeBytes: file.size,
      }));
      setTouched((prev) => ({ ...prev, invoiceDataUrl: true }));
      setErrors((prev) => {
        const next = { ...prev };
        delete next.invoiceDataUrl;
        return next;
      });
    };
    reader.onerror = () => setFileError('Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const fixGeo = (placeName: string, lat: string, lng: string) => {
    setField('geoPlaceName', placeName);
    setField('geoLatitude', lat);
    setField('geoLongitude', lng);
    setTouched((prev) => ({ ...prev, geoLatitude: true, geoLongitude: true }));
    setGeoResults([]);
    setGeoQuery(placeName);
  };

  const searchGeo = async () => {
    const q = geoQuery.trim();
    if (!q) return;
    setGeoSearching(true);
    setGeoError('');
    setGeoResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`
      );
      if (!res.ok) throw new Error('search failed');
      const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
      if (!Array.isArray(data) || data.length === 0) {
        setGeoError('No places found. Try a more specific search (city + area).');
      } else {
        setGeoResults(data);
      }
    } catch {
      setGeoError('Location search failed. Check your connection and retry.');
    } finally {
      setGeoSearching(false);
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser. Search manually instead.');
      return;
    }
    setGeoError('');
    setGeoSearching(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        let name = 'Current location (GPS)';
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
          );
          if (res.ok) {
            const d: any = await res.json().catch(() => ({}));
            if (d?.display_name) name = d.display_name;
          }
        } catch {
          // Reverse-geocode is best-effort; coordinates are already fixed.
        }
        fixGeo(name, lat, lng);
        setGeoSearching(false);
      },
      () => {
        setGeoError('Location permission denied. Search manually or enter coordinates below.');
        setGeoSearching(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const clearGeo = () => {
    setField('geoPlaceName', '');
    setField('geoLatitude', '');
    setField('geoLongitude', '');
    setGeoResults([]);
    setGeoQuery('');
    setGeoError('');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validation = validateRegister(form);
    setErrors(validation);
    setTouched(
      Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<Record<keyof RegisterForm, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof RegisterForm)[])[0];
    if (firstInvalid) {
      setError('Please fix the highlighted fields and resubmit.');
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const { confirmPanNumber: _cpn, confirmGstNumber: _cgn, ...baseForm } = form;
      const payload = {
        ...baseForm,
        organization: form.organization.trim(),
        tradeName: form.tradeName.trim(),
        fullName: form.contactPerson.trim(),
        contactPerson: form.contactPerson.trim(),
        email: form.email.trim().toLowerCase(),
        address: form.address.trim(),
        city: form.city.trim(),
        geoPlaceName: form.geoPlaceName.trim(),
        geoLatitude: form.geoLatitude.trim(),
        geoLongitude: form.geoLongitude.trim(),
      };
      const res = await fetch('/api/v3/customer/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(fnError(data, 'Registration failed. Please retry.'));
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const validation = validateLogin(loginForm);
    setLoginErrors(validation);
    setLoginTouched({ email: true, phone: true, password: true });
    const firstInvalid = (Object.keys(validation) as (keyof LoginForm)[])[0];
    if (firstInvalid) {
      setError('Please fix the highlighted fields and resubmit.');
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v3/customer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginForm.email.trim().toLowerCase(),
          phone: loginForm.phone,
          password: loginForm.password,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setError(fnError(data, 'Sign-in failed. Please retry.'));
        setSubmitting(false);
        return;
      }
      localStorage.setItem('savior_customer_token', data.token ?? '');
      localStorage.setItem('savior_customer_user', JSON.stringify(data.user ?? {}));
      setLoginForm(INITIAL_LOGIN);
      setLoginTouched({});
      setLoginErrors({});
      setSubmitting(false);
    } catch {
      setError('Network error. Please check your connection and retry.');
      setSubmitting(false);
    }
  };

  const resetRegister = () => {
    setForm(INITIAL_REGISTER);
    setTouched({});
    setErrors({});
    setVisible({});
    setFileError('');
    setSubmitted(false);
    setError('');
  };

  const inputCls = (key: keyof RegisterForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${PII_KEYS.includes(key) ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      touched[key] && errors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const loginInputCls = (key: keyof LoginForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${PII_KEYS.includes(key) ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      loginTouched[key] && loginErrors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const typeFor = (key: string, fallback: string) =>
    PII_KEYS.includes(key as keyof RegisterForm) ? (visible[key] ? 'text' : 'password') : fallback;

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

  const fieldError = (key: keyof RegisterForm) =>
    touched[key] && errors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {errors[key]}
      </p>
    ) : null;

  const loginFieldError = (key: keyof LoginForm) =>
    loginTouched[key] && loginErrors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {loginErrors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof RegisterForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': touched[key] && errors[key] ? true : undefined,
    'aria-describedby': touched[key] && errors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

  const loginAriaFor = (key: keyof LoginForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': loginTouched[key] && loginErrors[key] ? true : undefined,
    'aria-describedby': loginTouched[key] && loginErrors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

  const SectionTitle = ({ n, title, optional }: { n: number; title: string; optional?: boolean }) => (
    <div className="md:col-span-2 flex items-center gap-2 pt-2">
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

  const backToLanding = (
    <button
      type="button"
      onClick={() => setMode('landing')}
      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
    >
      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
        arrow_back
      </span>
      <span>Customer Portal</span>
    </button>
  );

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Customer Portal
            </span>
            <Link
              to="/contact-us"
              className="font-label text-label-md text-primary hover:underline"
            >
              Need Help? Contact SAVIOR →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Customer Onboarding &amp; Access
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Register your company as a SAVIOR customer or sign in to your existing account. New
            registrations are verified by HO against your latest invoice — on approval, your
            username and temporary password are emailed to you.
          </p>
        </div>
      </section>

      {submitted ? (
        <section className="max-w-2xl mx-auto px-page-margin py-section">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm text-center">
            <div className="mb-6">
              <span className="material-symbols-outlined text-primary text-headline-lg" aria-hidden="true">
                check_circle
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-on-surface mb-3">
              Customer Registration Submitted
            </h2>
            <p className="font-body text-body-md text-on-surface-variant mb-6 text-pretty">
              Your registration and latest invoice are pending HO verification. Once approved, your
              username and temporary password will be shared on your registered email ID (
              {form.email.toLowerCase() || 'your registered email'}).
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={resetRegister}
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container-low transition-colors"
              >
                Register Another Customer
              </button>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setMode('login');
                }}
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
              >
                Customer Login
              </button>
            </div>
          </div>
        </section>
      ) : mode === 'landing' ? (
        <section className="max-w-5xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl">
          {/* Customer Registration Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  customer onboarding
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Register as a Customer
                </h2>
              </div>
              <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                add_business
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              New to SAVIOR? Submit your company details and latest invoice for HO verification.
              Once approved, your username and temporary password will be emailed to you — accounts
              are never auto-created.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  receipt_long
                </span>
                <span className="font-body text-body-sm text-on-surface">Latest Invoice Copy</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  badge
                </span>
                <span className="font-body text-body-sm text-on-surface">PAN Card (optional)</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  receipt
                </span>
                <span className="font-body text-body-sm text-on-surface">GST Certificate (optional)</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg border border-outline-variant bg-surface-container-lowest">
                <span className="material-symbols-outlined text-primary" aria-hidden="true">
                  email
                </span>
                <span className="font-body text-body-sm text-on-surface">Valid Email &amp; Phone</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMode('register')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors shrink-0"
            >
              <span>Start Customer Registration</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          {/* Customer Login Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-tertiary uppercase">
                  customer sign-in
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  Customer Login
                </h2>
              </div>
              <span className="material-symbols-outlined text-tertiary text-headline-sm" aria-hidden="true">
                login
              </span>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Already registered and approved by HO? Sign in with your issued username (email ID)
              and temporary password to access your dashboard, orders and service requests.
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
              <span>Sign In as Customer</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </section>
      ) : (
        <section className="max-w-4xl mx-auto px-page-margin py-section">
          <div className="mb-gutter-md">{backToLanding}</div>
          <div className={mode === 'register' ? 'flex flex-col lg:flex-row lg:items-start gap-gutter-xl' : ''}>
            <div className={mode === 'register' ? 'flex-1 lg:w-2/3' : ''}>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-6">
              <div className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  {mode === 'register' ? 'customer onboarding' : 'customer sign-in'}
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  {mode === 'register' ? 'Customer Registration' : 'Customer Login'}
                </h2>
              </div>
              <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                {mode === 'register' ? 'add_business' : 'login'}
              </span>
            </div>

            {error && (
              <div className="mb-6 rounded-lg bg-error-container/60 border border-error/40 p-3 text-error flex items-center gap-2">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  error
                </span>
                <p className="font-body text-body-md">{error}</p>
              </div>
            )}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('email')} className="font-label text-label-md text-on-surface">
                    Email ID <span className="text-error">*</span>
                  </label>
                  <input
                    {...loginAriaFor('email')}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={254}
                    value={loginForm.email}
                    onChange={(e) => setLoginField('email', e.target.value)}
                    onBlur={() => blurLogin('email')}
                    placeholder="you@company.in"
                    className={loginInputCls('email')}
                  />
                  {loginFieldError('email')}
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
                      {...loginAriaFor('phone')}
                      type={typeFor('phone', 'tel')}
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      value={loginForm.phone}
                      onChange={(e) => setLoginField('phone', e.target.value)}
                      onBlur={() => blurLogin('phone')}
                      placeholder="98765 43210"
                      className={`${loginInputCls('phone')} pl-12 pr-11 font-mono`}
                    />
                    {eyeBtn('phone')}
                  </div>
                  {loginFieldError('phone')}
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label htmlFor={FIELD_ID('password')} className="font-label text-label-md text-on-surface">
                    Password <span className="text-error">*</span>
                  </label>
                  <div className="relative">
                    <input
                      {...loginAriaFor('password')}
                      type={typeFor('password', 'password')}
                      autoComplete="current-password"
                      value={loginForm.password}
                      onChange={(e) => setLoginField('password', e.target.value)}
                      onBlur={() => blurLogin('password')}
                      placeholder="Enter password"
                      className={loginInputCls('password')}
                    />
                    {eyeBtn('password')}
                  </div>
                  {loginFieldError('password')}
                </div>

                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    <span>{submitting ? 'Signing In…' : 'Sign In'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRegister} noValidate className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                <p className="md:col-span-2 font-body text-body-md text-on-surface-variant">
                  Fields marked <span className="text-error">*</span> are compulsory. PAN, GSTIN,
                  TAN, CIN and MSME details are optional — fill only if applicable. Your latest
                  invoice is verified by HO before activation; no account is created automatically.
                </p>

                <SectionTitle n={1} title="Company Identity" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('organization')} className="font-label text-label-md text-on-surface">
                    Legal Company / Organization Name <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('organization')}
                    type="text"
                    autoComplete="organization"
                    maxLength={120}
                    value={form.organization}
                    onChange={(e) => setField('organization', e.target.value)}
                    onBlur={() => blurField('organization')}
                    placeholder="e.g. Apex Auto Components Pvt. Ltd."
                    className={inputCls('organization')}
                  />
                  {fieldError('organization')}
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
                    CIN Number <span className="text-on-surface-variant">(Optional)</span>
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

                <SectionTitle n={2} title="Tax & Compliance" optional />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('panNumber')} className="font-label text-label-md text-on-surface">
                    PAN Number <span className="text-on-surface-variant">(Optional)</span>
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
                  <p className="font-mono text-mono-xs text-on-surface-variant">10 characters · masked for privacy</p>
                  {fieldError('panNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('confirmPanNumber')} className="font-label text-label-md text-on-surface">
                    Confirm PAN Number
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('confirmPanNumber')}
                      type={typeFor('confirmPanNumber', 'text')}
                      maxLength={10}
                      value={form.confirmPanNumber}
                      onChange={(e) => setField('confirmPanNumber', e.target.value)}
                      onBlur={() => blurField('confirmPanNumber')}
                      placeholder="Re-enter PAN (only if entered above)"
                      className={`${inputCls('confirmPanNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('confirmPanNumber')}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">Required only when PAN is entered</p>
                  {fieldError('confirmPanNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('gstNumber')} className="font-label text-label-md text-on-surface">
                    GSTIN <span className="text-on-surface-variant">(Optional)</span>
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
                  <p className="font-mono text-mono-xs text-on-surface-variant">Required only when GSTIN is entered</p>
                  {fieldError('confirmGstNumber')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('tanNumber')} className="font-label text-label-md text-on-surface">
                    TAN Number <span className="text-on-surface-variant">(Optional)</span>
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
                    MSME / Udyam Registration <span className="text-on-surface-variant">(Optional)</span>
                  </label>
                  <div className="relative">
                    <input
                      {...ariaFor('msmeNumber')}
                      type={typeFor('msmeNumber', 'text')}
                      maxLength={19}
                      value={form.msmeNumber}
                      onChange={(e) => setField('msmeNumber', e.target.value)}
                      onBlur={() => blurField('msmeNumber')}
                      placeholder="UDYAM-DL-06-0000000"
                      className={`${inputCls('msmeNumber')} uppercase font-mono`}
                    />
                    {eyeBtn('msmeNumber')}
                  </div>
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

                <SectionTitle n={4} title="Office Geo Location" optional />

                <div className="md:col-span-2 flex flex-col gap-2">
                  <span className="font-label text-label-md text-on-surface">
                    Search &amp; Fix Your Location
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[220px]">
                      <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-title-md pointer-events-none" aria-hidden="true">
                        search
                      </span>
                      <input
                        type="text"
                        value={geoQuery}
                        onChange={(e) => setGeoQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void searchGeo();
                          }
                        }}
                        placeholder="Search place, city or address… e.g. Connaught Place, New Delhi"
                        aria-label="Search location"
                        className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-10 pr-3 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => void searchGeo()}
                      disabled={geoSearching || !geoQuery.trim()}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-60"
                    >
                      {geoSearching ? 'Searching…' : 'Search'}
                    </button>
                    <button
                      type="button"
                      onClick={useMyLocation}
                      disabled={geoSearching}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-primary text-primary font-label text-label-md whitespace-nowrap hover:bg-primary/10 transition-colors disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        my_location
                      </span>
                      Use my location
                    </button>
                  </div>
                  {geoError && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {geoError}
                    </p>
                  )}
                  {geoResults.length > 0 && (
                    <ul className="rounded-lg border border-outline-variant bg-surface-container-lowest divide-y divide-outline-variant/60 overflow-hidden">
                      {geoResults.map((r, i) => (
                        <li key={`${r.lat}-${r.lon}-${i}`}>
                          <button
                            type="button"
                            onClick={() => fixGeo(r.display_name, r.lat, r.lon)}
                            className="w-full text-left px-3 py-2.5 hover:bg-surface-container transition-colors flex items-start gap-2"
                          >
                            <span className="material-symbols-outlined text-primary text-title-md shrink-0 mt-0.5" aria-hidden="true">
                              location_on
                            </span>
                            <span className="flex flex-col min-w-0">
                              <span className="font-body text-body-sm text-on-surface break-words">{r.display_name}</span>
                              <span className="font-mono text-mono-xs text-on-surface-variant tabular-nums">
                                {Number(r.lat).toFixed(6)}, {Number(r.lon).toFixed(6)}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {form.geoPlaceName && !geoResults.length && (
                    <span className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-primary/10 text-primary font-label text-label-sm max-w-full">
                      <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                        location_on
                      </span>
                      <span className="truncate">{form.geoPlaceName}</span>
                      <button
                        type="button"
                        onClick={clearGeo}
                        aria-label="Clear fixed location"
                        className="inline-flex items-center shrink-0 hover:text-error transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('geoLatitude')} className="font-label text-label-md text-on-surface">
                    Latitude
                  </label>
                  <input
                    {...ariaFor('geoLatitude')}
                    type="text"
                    inputMode="decimal"
                    value={form.geoLatitude}
                    onChange={(e) => setField('geoLatitude', e.target.value)}
                    onBlur={() => blurField('geoLatitude')}
                    placeholder="28.613900"
                    className={`${inputCls('geoLatitude')} font-mono`}
                  />
                  <p className="font-mono text-mono-xs text-on-surface-variant">−90 to 90 · auto-filled on search/GPS fix</p>
                  {fieldError('geoLatitude')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('geoLongitude')} className="font-label text-label-md text-on-surface">
                    Longitude
                  </label>
                  <input
                    {...ariaFor('geoLongitude')}
                    type="text"
                    inputMode="decimal"
                    value={form.geoLongitude}
                    onChange={(e) => setField('geoLongitude', e.target.value)}
                    onBlur={() => blurField('geoLongitude')}
                    placeholder="77.209000"
                    className={`${inputCls('geoLongitude')} font-mono`}
                  />
                  <p className="font-mono text-mono-xs text-on-surface-variant">−180 to 180 · auto-filled on search/GPS fix</p>
                  {fieldError('geoLongitude')}
                </div>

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
                    placeholder="you@company.in"
                    className={inputCls('email')}
                  />
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Username &amp; temporary password will be emailed here after HO approval.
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
                  <p className="font-mono text-mono-xs text-on-surface-variant">10-digit Indian mobile (starts 6–9) · masked for privacy</p>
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
                    Your latest invoice is verified by HO before activation.
                  </p>
                </div>

                <SectionTitle n={6} title="Supporting Document" />

                <div className="md:col-span-2 flex flex-col gap-2">
                  <span id="invoice-label" className="font-label text-label-md text-on-surface">
                    Latest Invoice (for verification) <span className="text-error">*</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('invoiceDataUrl')}
                    className={`border rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest transition-colors cursor-pointer ${
                      touched.invoiceDataUrl && errors.invoiceDataUrl
                        ? 'border-error'
                        : 'border-outline-variant hover:border-primary/50'
                    }`}
                  >
                    <input
                      id={FIELD_ID('invoiceDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleInvoiceChange}
                      aria-describedby={
                        touched.invoiceDataUrl && errors.invoiceDataUrl
                          ? `${FIELD_ID('invoiceDataUrl')}-error`
                          : undefined
                      }
                      aria-invalid={touched.invoiceDataUrl && errors.invoiceDataUrl ? true : undefined}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      cloud_upload
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      Upload your latest invoice — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.invoiceFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.invoiceFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.invoiceFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.invoiceFileName && (
                    <button
                      type="button"
                      onClick={clearInvoice}
                      className="self-start inline-flex items-center gap-1 font-label text-label-sm text-error hover:underline"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                      Remove file
                    </button>
                  )}
                  {fileError && (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {fileError}
                    </p>
                  )}
                  {fieldError('invoiceDataUrl')}
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 w-full px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    {submitting ? (
                      <span className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">hourglass_top</span>
                        Submitting…
                      </span>
                    ) : (
                      <span>
                        Submit Registration
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                      </span>
                    )}
                  </button>
                  <p className="font-body text-body-sm text-on-surface-variant text-center mt-3">
                    Once approved by HO, your username &amp; temporary password will be emailed to
                    <strong>{form.email || 'your registered email'}</strong>.
                  </p>
                </div>
              </form>
            )}
          </div>
            </div>
            {mode === 'register' && (
              <div className="lg:w-1/3 flex flex-col gap-6">
                <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
                  <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
                  <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                    <li>
                      Fill in all compulsory fields and upload your latest invoice.
                    </li>
                    <li>
                      HO admin reviews your registration and verifies the invoice.
                    </li>
                    <li>
                      On approval, a username and temporary password are created for you.
                    </li>
                    <li>
                      Credentials are sent to your registered email ID.
                    </li>
                    <li>
                      Sign in via Customer Login to access your dashboard.
                    </li>
                  </ol>
                </div>
                <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
                  <h3 className="font-headline text-title-lg text-white mb-4">Required Documents</h3>
                  <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                    <li>Latest invoice copy (for verification)</li>
                    <li>Company PAN card (optional)</li>
                    <li>GST registration certificate (optional)</li>
                    <li>Valid email ID and mobile number</li>
                  </ul>
                </div>
                <div className="mt-auto">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-lg border border-primary text-primary font-label text-label-md text-center hover:bg-primary/10 transition-colors"
                  >
                    Already registered? Customer Login
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
