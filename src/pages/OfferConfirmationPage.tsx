import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9][0-9]{9}$/;

const ID_TYPES = ['Aadhaar Card', 'PAN Card', 'Passport', 'Driving Licence', 'Voter ID', 'Company ID Card'];
const NOTICE_PERIODS = ['Immediate', '15 Days', '30 Days', '60 Days', '90 Days or More'];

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

type ConfirmForm = {
  fullName: string;
  email: string;
  phone: string;
  idType: string;
  idNumber: string;
  joiningDate: string;
  noticePeriod: string;
  startDateConfirmed: boolean;
  termsAccepted: boolean;
  signature: string;
  notes: string;
};

const INITIAL_FORM: ConfirmForm = {
  fullName: '', email: '', phone: '', idType: 'Aadhaar Card', idNumber: '',
  joiningDate: '', noticePeriod: '30 Days',
  startDateConfirmed: false, termsAccepted: false, signature: '', notes: '',
};

const FIELD_ID = (k: string) => `offer-confirm-${k}`;

function validateConfirm(f: ConfirmForm): Partial<Record<keyof ConfirmForm, string>> {
  const e: Partial<Record<keyof ConfirmForm, string>> = {};
  if (!f.fullName.trim()) e.fullName = 'Full name is required.';
  else if (f.fullName.trim().length < 3) e.fullName = 'Full name must be at least 3 characters.';

  const idErr = idNumberError(f.idType, f.idNumber.trim());
  if (idErr) e.idNumber = idErr;

  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim()) || f.email.length > 254) e.email = 'Enter a valid email address.';

  if (!f.phone) e.phone = 'Mobile number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';

  if (!f.joiningDate) e.joiningDate = 'Joining date is required.';
  else {
    const today = new Date().toISOString().slice(0, 10);
    if (f.joiningDate < today) e.joiningDate = 'Joining date cannot be in the past.';
  }

  if (!f.signature.trim()) e.signature = 'Type your full name as digital signature.';
  else if (f.signature.trim().toLowerCase() !== f.fullName.trim().toLowerCase()) {
    e.signature = 'Signature must exactly match your full name.';
  }

  if (!f.startDateConfirmed) e.startDateConfirmed = 'Please confirm your start date availability.';
  if (!f.termsAccepted) e.termsAccepted = 'Please accept the offer terms to proceed.';

  return e;
}

export function OfferConfirmationPage() {
  const { authToken, currentUser } = useSavior();

  const [offer, setOffer] = useState<any | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);
  const [form, setForm] = useState<ConfirmForm>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof ConfirmForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof ConfirmForm, string>>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadOffer = useCallback(async () => {
    if (!authToken) return;
    setOfferLoading(true);
    try {
      const res = await fetch('/api/v3/recruitment/my-offer', {
        headers: createFapiHeaders(authToken),
      });
      if (!res.ok) return;
      const data: any = await res.json().catch(() => ({}));
      if (data?.offer) {
        setOffer(data.offer);
        setForm((prev) => ({
          ...prev,
          fullName: data.offer.candidateName || prev.fullName,
          joiningDate: data.offer.joiningDate || prev.joiningDate,
        }));
      }
    } finally {
      setOfferLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (authToken && currentUser) {
      void loadOffer();
    }
  }, [authToken, currentUser, loadOffer]);

  const setField = (key: keyof ConfirmForm, raw: string) => {
    let value = raw;
    if (key === 'idNumber') value = transformIdNumber(raw, form.idType);
    else if (key === 'phone') value = normalizeMobile(raw);
    setForm((prev) => ({ ...prev, [key]: value } as ConfirmForm));
    if (touched[key] || errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const setBool = (key: 'startDateConfirmed' | 'termsAccepted', val: boolean) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (val) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurField = (key: keyof ConfirmForm) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors(validateConfirm(form));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const validation = validateConfirm(form);
    setErrors(validation);
    setTouched(
      Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<Record<keyof ConfirmForm, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof ConfirmForm)[])[0];
    if (firstInvalid) {
      setBanner({ kind: 'err', text: 'Please fix the highlighted fields and resubmit.' });
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v3/recruitment/offer/confirm', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          offerId: offer?.id ?? null,
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone,
          idType: form.idType,
          idNumber: form.idNumber.trim(),
          joiningDate: form.joiningDate,
          noticePeriod: form.noticePeriod,
          signature: form.signature.trim(),
          acceptedTerms: form.termsAccepted,
          startDateConfirmed: form.startDateConfirmed,
          notes: form.notes.trim(),
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        const errTxt =
          typeof data?.error === 'string' ? data.error : data?.error?.error || data?.message || 'Could not confirm offer acceptance.';
        setBanner({ kind: 'err', text: errTxt });
        return;
      }
      setConfirmed(true);
      setBanner({ kind: 'ok', text: 'Offer acceptance recorded. HR will share joining formalities on your email.' });
    } catch {
      setBanner({ kind: 'err', text: 'Network error confirming offer.' });
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = (key: keyof ConfirmForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${(key === 'idNumber' || key === 'phone') ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      touched[key] && errors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const typeFor = (key: string, fallback: string) =>
    key === 'idNumber' || key === 'phone' ? (visible[key] ? 'text' : 'password') : fallback;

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

  const fieldError = (key: keyof ConfirmForm) =>
    touched[key] && errors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof ConfirmForm) => ({
    id: FIELD_ID(key),
    'aria-invalid': touched[key] && errors[key] ? true : undefined,
    'aria-describedby': touched[key] && errors[key] ? `${FIELD_ID(key)}-error` : undefined,
  });

  const labelCls = 'font-label text-label-md text-on-surface';

  const roleTitle = offer?.positionTitle || offer?.roleTitle || 'your position';

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Offer Confirmation
            </span>
            <Link
              to="/offer-letter"
              className="font-label text-label-md text-primary hover:underline"
            >
              Review Offer Letter →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Confirm Your Offer Acceptance
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Verify your details, confirm your joining date and digitally sign your acceptance.
            HR activates onboarding only after your confirmation.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section">
        {offerLoading ? (
          <p className="font-body text-body-md text-on-surface-variant text-center py-6">
            Loading your offer…
          </p>
        ) : !offer ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-2 max-w-2xl mx-auto">
            <span className="font-headline text-title-lg text-on-surface">
              No Offer Letter Yet
            </span>
            <p className="font-body text-body-md text-on-surface-variant">
              Confirmation unlocks once HR issues your offer letter after the interview rounds.
              Nothing is needed from you right now.
            </p>
            <Link
              to="/offer-letter"
              className="mt-2 inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline self-start"
            >
              <span>Check Offer Letter</span>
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
                  OFFER REF {offer.id} · STATUS {(offer.status ?? 'issued').replace(/_/g, ' ')}
                </span>
                <h2 className="font-headline text-headline-sm text-balance">
                  {roleTitle} — {offer.department || 'STJ Electronics'}
                </h2>
                <p className="font-body text-body-md text-inverse-on-surface/70">
                  Joining: {offer.joiningDate || '—'} · {offer.location || 'Okhla HQ, New Delhi'}
                </p>
              </div>
              <Link
                to="/offer-letter"
                className="inline-flex items-center gap-1 font-label text-label-md text-inverse-primary hover:underline whitespace-nowrap"
              >
                <span>Re-read Offer</span>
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

            <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl">
              <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
                <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-gutter-md">
                  <div className="flex flex-col">
                    <span className="font-mono text-mono-sm text-primary">DIGITAL ACCEPTANCE</span>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Offer Confirmation Form
                    </h3>
                  </div>
                  <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                    how_to_reg
                  </span>
                </div>

                {confirmed ? (
                  <div className="p-gutter-md rounded-lg border border-primary bg-secondary-container text-on-secondary-container flex flex-col gap-2">
                    <span className="font-mono text-mono-sm text-primary uppercase">OFFER ACCEPTED</span>
                    <h4 className="font-headline text-title-md">Welcome Aboard, {form.fullName}</h4>
                    <p className="font-body text-body-md">
                      Your acceptance for <strong>{roleTitle}</strong> (joining {form.joiningDate}) is recorded.
                      HR will share joining formalities, reporting time and document checklist on{' '}
                      <strong>{form.email.toLowerCase()}</strong>. Keep your candidate documents updated
                      in Document Upload meanwhile.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Link
                        to="/candidate-documents"
                        className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
                      >
                        <span>Complete Document Upload</span>
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          arrow_forward
                        </span>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                    <p className="sm:col-span-2 font-body text-body-md text-on-surface-variant">
                      Verify your identity details exactly as on your ID proof, confirm your joining
                      date, and sign digitally. Fields marked * are compulsory.
                    </p>

                    <div className="flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('fullName')} className={labelCls}>
                        Full Name (as on ID) <span className="text-error">*</span>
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
                      <p className="font-mono text-mono-xs text-on-surface-variant">Masked for privacy — tap eye to view</p>
                      {fieldError('phone')}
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

                    <div className="flex flex-col gap-2 sm:col-span-2">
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
                      <label htmlFor={FIELD_ID('joiningDate')} className={labelCls}>
                        Confirmed Joining Date <span className="text-error">*</span>
                      </label>
                      <input
                        {...ariaFor('joiningDate')}
                        type="date"
                        value={form.joiningDate}
                        onChange={(e) => setField('joiningDate', e.target.value)}
                        onBlur={() => blurField('joiningDate')}
                        className={inputCls('joiningDate')}
                      />
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Offer date: {offer.joiningDate || '—'} · Adjust only with HR approval.
                      </p>
                      {fieldError('joiningDate')}
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('noticePeriod')} className={labelCls}>
                        Notice Period with Current Employer
                      </label>
                      <select
                        {...ariaFor('noticePeriod')}
                        value={form.noticePeriod}
                        onChange={(e) => setField('noticePeriod', e.target.value)}
                        onBlur={() => blurField('noticePeriod')}
                        className={inputCls('noticePeriod')}
                      >
                        {NOTICE_PERIODS.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                      {fieldError('noticePeriod')}
                    </div>

                    <div className="sm:col-span-2 flex flex-col gap-3 pt-1">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.startDateConfirmed}
                          onChange={(e) => setBool('startDateConfirmed', e.target.checked)}
                          className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary shrink-0"
                          aria-invalid={touched.startDateConfirmed && errors.startDateConfirmed ? true : undefined}
                        />
                        <span className="font-body text-body-md text-on-surface">
                          I confirm I can join on the selected date. <span className="text-error">*</span>
                        </span>
                      </label>
                      {fieldError('startDateConfirmed')}
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.termsAccepted}
                          onChange={(e) => setBool('termsAccepted', e.target.checked)}
                          className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary shrink-0"
                          aria-invalid={touched.termsAccepted && errors.termsAccepted ? true : undefined}
                        />
                        <span className="font-body text-body-md text-on-surface">
                          I have read and accept the offer terms &amp; conditions in my offer letter.{' '}
                          <span className="text-error">*</span>
                        </span>
                      </label>
                      {fieldError('termsAccepted')}
                    </div>

                    <div className="flex flex-col gap-2 sm:col-span-2">
                      <label htmlFor={FIELD_ID('signature')} className={labelCls}>
                        Digital Signature — type your full name <span className="text-error">*</span>
                      </label>
                      <input
                        {...ariaFor('signature')}
                        type="text"
                        autoComplete="off"
                        maxLength={80}
                        value={form.signature}
                        onChange={(e) => setField('signature', e.target.value)}
                        onBlur={() => blurField('signature')}
                        placeholder="Type full name exactly as above"
                        className={inputCls('signature')}
                      />
                      <p className="font-body text-body-sm text-on-surface-variant">
                        Typing your full name constitutes your digital acceptance of this offer.
                      </p>
                      {fieldError('signature')}
                    </div>

                    <div className="sm:col-span-2 flex flex-col gap-2">
                      <label htmlFor={FIELD_ID('notes')} className={labelCls}>
                        Notes for HR (Optional)
                      </label>
                      <textarea
                        {...ariaFor('notes')}
                        rows={3}
                        maxLength={1000}
                        value={form.notes}
                        onChange={(e) => setField('notes', e.target.value)}
                        onBlur={() => blurField('notes')}
                        placeholder="Relieving letter timeline, document pending, relocation query…"
                        className={`${inputCls('notes')} resize-y`}
                      />
                      {fieldError('notes')}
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
                            Recording Acceptance…
                          </span>
                        ) : (
                          <span>
                            Confirm &amp; Accept Offer
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                          </span>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right: Info Panel */}
              <div className="lg:w-1/3 flex flex-col gap-6">
                <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
                  <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
                  <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                    <li>Verify your identity details exactly as on your ID proof.</li>
                    <li>Confirm your joining date and notice period.</li>
                    <li>Sign digitally by typing your full name.</li>
                    <li>HR activates onboarding and shares joining formalities by email.</li>
                    <li>Complete Document Upload before your joining date.</li>
                  </ol>
                </div>
                <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
                  <h3 className="font-headline text-title-lg text-white mb-4">Before You Confirm</h3>
                  <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                    <li>Re-read every term in your offer letter</li>
                    <li>Keep your ID proof (matching number above) ready</li>
                    <li>Confirm you can join on the selected date</li>
                    <li>Acceptance is recorded against Offer Ref {offer.id}</li>
                  </ul>
                </div>
                <div className="mt-auto">
                  <Link
                    to="/candidate-documents"
                    className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-lg border border-primary text-primary font-label text-label-md text-center hover:bg-primary/10 transition-colors"
                  >
                    Complete Document Upload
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
