import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { createFapiHeaders, useSavior } from '../context/SaviorContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^[6-9][0-9]{9}$/;

const REASONS = [
  'Better Opportunity',
  'Relocation',
  'Personal Reasons',
  'Compensation',
  'Work Environment',
  'Career Pivot',
  'Other',
];

const MAX_DOC_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOC_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

function normalizeMobile(v: string): string {
  let digits = v.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
}

type ResignForm = {
  fullName: string;
  email: string;
  phone: string;
  employeeId: string;
  reason: string;
  reasonDetails: string;
  lastWorkingDay: string;
  handoverContact: string;
  declaration: boolean;
  letterFileName: string;
  letterMimeType: string;
  letterDataUrl: string;
  letterFileSizeBytes: number;
};

const INITIAL_FORM: ResignForm = {
  fullName: '', email: '', phone: '', employeeId: '', reason: '', reasonDetails: '',
  lastWorkingDay: '', handoverContact: '', declaration: false,
  letterFileName: '', letterMimeType: '', letterDataUrl: '', letterFileSizeBytes: 0,
};

const FIELD_ID = (k: string) => `resign-${k}`;

function validateResign(f: ResignForm): Partial<Record<keyof ResignForm, string>> {
  const e: Partial<Record<keyof ResignForm, string>> = {};
  if (!f.fullName.trim()) e.fullName = 'Full name is required.';
  else if (f.fullName.trim().length < 3) e.fullName = 'Full name must be at least 3 characters.';

  if (!f.email.trim()) e.email = 'Email ID is required.';
  else if (!EMAIL_RE.test(f.email.trim()) || f.email.length > 254) e.email = 'Enter a valid email address.';

  if (!f.phone) e.phone = 'Mobile number is required.';
  else if (!MOBILE_RE.test(f.phone)) e.phone = 'Enter a valid 10-digit Indian mobile number.';

  if (!f.reason) e.reason = 'Please select a reason.';
  if (!f.reasonDetails.trim()) e.reasonDetails = 'Please describe your reason in detail.';
  else if (f.reasonDetails.trim().length < 20) e.reasonDetails = 'Please describe your reason in at least 20 characters.';

  if (!f.lastWorkingDay) e.lastWorkingDay = 'Last working day is required.';
  else {
    const today = new Date().toISOString().slice(0, 10);
    if (f.lastWorkingDay < today) e.lastWorkingDay = 'Last working day cannot be in the past.';
  }

  if (!f.declaration) e.declaration = 'Please confirm this resignation is voluntary.';

  return e;
}

export function ResignationPage() {
  const { authToken, currentUser } = useSavior();

  const [form, setForm] = useState<ResignForm>(INITIAL_FORM);
  const [touched, setTouched] = useState<Partial<Record<keyof ResignForm, boolean>>>({});
  const [errors, setErrors] = useState<Partial<Record<keyof ResignForm, string>>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Prefill identity from the signed-in account when available.
  useEffect(() => {
    if (currentUser) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || currentUser.fullName || '',
        email: prev.email || currentUser.email || '',
      }));
    }
  }, [currentUser]);

  const setField = (key: keyof ResignForm, raw: string) => {
    const value = key === 'phone' ? normalizeMobile(raw) : raw;
    setForm((prev) => ({ ...prev, [key]: value } as ResignForm));
    if (touched[key] || errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const blurField = (key: keyof ResignForm) => {
    setTouched((prev) => ({ ...prev, [key]: true }));
    setErrors(validateResign(form));
  };

  const clearLetter = () => {
    setFileError('');
    setForm((prev) => ({ ...prev, letterFileName: '', letterMimeType: '', letterDataUrl: '', letterFileSizeBytes: 0 }));
  };

  const handleLetterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError('');
    if (!ALLOWED_DOC_MIMES.includes(file.type)) {
      setFileError('Only PDF, JPG, PNG or WEBP files are accepted.');
      return;
    }
    if (file.size > MAX_DOC_BYTES) {
      setFileError('File is larger than 5 MB. Please upload a smaller file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setForm((prev) => ({
        ...prev,
        letterFileName: file.name,
        letterMimeType: file.type,
        letterDataUrl: reader.result as string,
        letterFileSizeBytes: file.size,
      }));
    reader.onerror = () => setFileError('Could not read the selected file. Please try again.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    const validation = validateResign(form);
    setErrors(validation);
    setTouched(
      Object.fromEntries(Object.keys(form).map((k) => [k, true])) as Partial<Record<keyof ResignForm, boolean>>
    );
    const firstInvalid = (Object.keys(validation) as (keyof ResignForm)[])[0];
    if (firstInvalid) {
      setBanner({ kind: 'err', text: 'Please fix the highlighted fields and resubmit.' });
      document.getElementById(FIELD_ID(firstInvalid))?.focus();
      return;
    }
    if (!authToken) {
      setBanner({
        kind: 'err',
        text: 'Sign in to submit your resignation. Candidates: Recruitment Portal · Employees: Employee Zone.',
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v3/recruitment/resignation', {
        method: 'POST',
        headers: createFapiHeaders(authToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          phone: form.phone,
          employeeId: form.employeeId.trim(),
          reason: form.reason,
          reasonDetails: form.reasonDetails.trim(),
          lastWorkingDay: form.lastWorkingDay,
          handoverContact: form.handoverContact.trim(),
          declaration: form.declaration,
          letterFileName: form.letterFileName,
          letterMimeType: form.letterMimeType,
          letterDataUrl: form.letterDataUrl,
          letterFileSizeBytes: form.letterFileSizeBytes,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok === false) {
        const errTxt =
          typeof data?.error === 'string' ? data.error : data?.error?.error || data?.message || 'Could not submit resignation.';
        setBanner({ kind: 'err', text: errTxt });
        return;
      }
      const saved = data?.resignation || data?.record || data;
      setSubmittedId(saved?.id ?? saved?.uuid ?? '');
      setBanner({ kind: 'ok', text: 'Resignation submitted successfully. HR will acknowledge on your email.' });
    } catch {
      setBanner({ kind: 'err', text: 'Network error submitting resignation.' });
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setTouched({});
    setErrors({});
    setVisible({});
    setFileError('');
    setSubmittedId(null);
    setBanner(null);
  };

  const inputCls = (key: keyof ResignForm) =>
    `w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 ${key === 'phone' ? 'pr-11 ' : ''}font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-1 ${
      touched[key] && errors[key]
        ? 'border-error focus:border-error focus:ring-error'
        : 'border-outline-variant focus:border-primary focus:ring-primary'
    }`;

  const typeForPhone = visible.phone ? 'text' : 'password';

  const eyeBtn = (
    <button
      type="button"
      onClick={() => setVisible((prev) => ({ ...prev, phone: !prev.phone }))}
      aria-label={visible.phone ? 'Hide value' : 'Show value'}
      className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors"
    >
      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
        {visible.phone ? 'visibility_off' : 'visibility'}
      </span>
    </button>
  );

  const fieldError = (key: keyof ResignForm) =>
    touched[key] && errors[key] ? (
      <p role="alert" id={`${FIELD_ID(key)}-error`} className="flex items-center gap-1 font-body text-body-sm text-error">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          error
        </span>
        {errors[key]}
      </p>
    ) : null;

  const ariaFor = (key: keyof ResignForm) => ({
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

  const labelCls = 'font-label text-label-md text-on-surface';

  return (
    <>
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              SAVIOR · Resignation
            </span>
            <Link
              to="/recruitment-portal"
              className="font-label text-label-md text-primary hover:underline"
            >
              Recruitment Portal →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-4xl">
            Submit Resignation / Withdrawal
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Formally record your resignation or candidature withdrawal. HR acknowledges every
            submission on email — please state your reason clearly for a smooth handover.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-page-margin py-section">
        {!currentUser && (
          <div className="mb-gutter-md rounded-lg border border-primary/40 bg-primary/5 px-gutter-md py-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-body text-body-md text-on-surface flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-title-md shrink-0" aria-hidden="true">
                visibility
              </span>
              Previewing as guest — sign in to submit your resignation.
            </p>
            <span className="flex items-center gap-3">
              <Link to="/recruitment-portal" className="font-label text-label-md text-primary hover:underline whitespace-nowrap">
                Candidate Sign-In →
              </Link>
              <Link to="/employee-zone" className="font-label text-label-md text-primary hover:underline whitespace-nowrap">
                Employee Zone →
              </Link>
            </span>
          </div>
        )}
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

        {submittedId !== null ? (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm text-center max-w-lg mx-auto">
            <div className="mb-6">
              <span className="material-symbols-outlined text-primary text-headline-lg" aria-hidden="true">
                check_circle
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-on-surface mb-3">
              Resignation Submitted
            </h2>
            <p className="font-body text-body-md text-on-surface-variant mb-6 text-pretty">
              Your resignation{form.lastWorkingDay ? ` (last working day ${form.lastWorkingDay})` : ''} is
              recorded{submittedId ? <> with reference <strong>{submittedId}</strong></> : ''}. HR will
              acknowledge on <strong>{form.email.toLowerCase() || 'your registered email'}</strong> and
              share handover &amp; full-and-final steps.
            </p>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-lg border border-outline-variant bg-surface text-on-surface font-label text-label-md hover:bg-surface-container-low transition-colors"
            >
              Submit Another
            </button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row lg:items-start gap-gutter-xl">
            <div className="flex-1 lg:w-2/3 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl shadow-sm">
              <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm mb-gutter-md">
                <div className="flex flex-col">
                  <span className="font-mono text-mono-sm text-primary">FORMAL SUBMISSION</span>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    Resignation Form
                  </h3>
                </div>
                <span className="material-symbols-outlined text-primary text-headline-sm" aria-hidden="true">
                  assignment_return
                </span>
              </div>

              <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <p className="sm:col-span-2 font-body text-body-md text-on-surface-variant">
                  Fields marked <span className="text-error">*</span> are compulsory. This submission is
                  recorded against your candidate account and routed to HR.
                </p>

                <SectionTitle n={1} title="Your Details" />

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
                    placeholder="As on your application / ID"
                    className={inputCls('fullName')}
                  />
                  {fieldError('fullName')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('employeeId')} className={labelCls}>
                    Candidate / Employee ID
                  </label>
                  <input
                    {...ariaFor('employeeId')}
                    type="text"
                    maxLength={40}
                    value={form.employeeId}
                    onChange={(e) => setField('employeeId', e.target.value)}
                    onBlur={() => blurField('employeeId')}
                    placeholder="If issued (optional)"
                    className={inputCls('employeeId')}
                  />
                  {fieldError('employeeId')}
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
                    placeholder="you@example.com"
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
                      type={typeForPhone}
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={10}
                      value={form.phone}
                      onChange={(e) => setField('phone', e.target.value)}
                      onBlur={() => blurField('phone')}
                      placeholder="98765 43210"
                      className={`${inputCls('phone')} pl-12 pr-11 font-mono`}
                    />
                    {eyeBtn}
                  </div>
                  <p className="font-mono text-mono-xs text-on-surface-variant">Masked for privacy — tap eye to view</p>
                  {fieldError('phone')}
                </div>

                <SectionTitle n={2} title="Reason & Last Working Day" />

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('reason')} className={labelCls}>
                    Reason for Resignation <span className="text-error">*</span>
                  </label>
                  <select
                    {...ariaFor('reason')}
                    value={form.reason}
                    onChange={(e) => setField('reason', e.target.value)}
                    onBlur={() => blurField('reason')}
                    className={inputCls('reason')}
                  >
                    <option value="">Select reason</option>
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  {fieldError('reason')}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('lastWorkingDay')} className={labelCls}>
                    Last Working Day <span className="text-error">*</span>
                  </label>
                  <input
                    {...ariaFor('lastWorkingDay')}
                    type="date"
                    value={form.lastWorkingDay}
                    onChange={(e) => setField('lastWorkingDay', e.target.value)}
                    onBlur={() => blurField('lastWorkingDay')}
                    className={inputCls('lastWorkingDay')}
                  />
                  {fieldError('lastWorkingDay')}
                </div>

                <div className="sm:col-span-2 flex flex-col gap-2">
                  <label htmlFor={FIELD_ID('reasonDetails')} className={labelCls}>
                    Reason in Detail <span className="text-error">*</span>
                  </label>
                  <textarea
                    {...ariaFor('reasonDetails')}
                    rows={4}
                    maxLength={2000}
                    value={form.reasonDetails}
                    onChange={(e) => setField('reasonDetails', e.target.value)}
                    onBlur={() => blurField('reasonDetails')}
                    placeholder="Briefly explain your reason (min 20 characters)…"
                    className={`${inputCls('reasonDetails')} resize-y`}
                  />
                  {fieldError('reasonDetails')}
                </div>

                <div className="flex flex-col gap-2 sm:col-span-2">
                  <label htmlFor={FIELD_ID('handoverContact')} className={labelCls}>
                    Handover Contact (Optional)
                  </label>
                  <input
                    {...ariaFor('handoverContact')}
                    type="text"
                    maxLength={120}
                    value={form.handoverContact}
                    onChange={(e) => setField('handoverContact', e.target.value)}
                    onBlur={() => blurField('handoverContact')}
                    placeholder="Team member / manager coordinating handover"
                    className={inputCls('handoverContact')}
                  />
                  {fieldError('handoverContact')}
                </div>

                <SectionTitle n={3} title="Resignation Letter (Optional)" />

                <div className="sm:col-span-2 flex flex-col gap-2">
                  <span id="resign-letter-label" className="font-label text-label-md text-on-surface">
                    Upload Resignation Letter <span className="text-on-surface-variant">(Optional)</span>
                  </span>
                  <label
                    htmlFor={FIELD_ID('letterDataUrl')}
                    className="border border-outline-variant rounded-lg p-4 flex flex-col items-center gap-2 bg-surface-container-lowest hover:border-primary/50 transition-colors cursor-pointer"
                  >
                    <input
                      id={FIELD_ID('letterDataUrl')}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleLetterChange}
                      className="sr-only"
                    />
                    <span className="material-symbols-outlined text-on-surface-variant text-title-lg" aria-hidden="true">
                      cloud_upload
                    </span>
                    <p className="font-body text-body-sm text-on-surface-variant text-center">
                      Signed resignation letter — PDF, JPG, PNG or WEBP, max 5 MB
                    </p>
                    {form.letterFileName && (
                      <span className="flex items-center gap-2 font-mono text-mono-sm text-primary break-all">
                        <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                          attach_file
                        </span>
                        {form.letterFileName}
                        <span className="text-on-surface-variant shrink-0">
                          ({(form.letterFileSizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </span>
                    )}
                  </label>
                  {form.letterFileName && (
                    <button
                      type="button"
                      onClick={clearLetter}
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
                </div>

                <div className="sm:col-span-2 flex flex-col gap-2 pt-1">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.declaration}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setForm((prev) => ({ ...prev, declaration: val }));
                        if (val) {
                          setErrors((prev) => {
                            const next = { ...prev };
                            delete next.declaration;
                            return next;
                          });
                        }
                      }}
                      className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary shrink-0"
                      aria-invalid={touched.declaration && errors.declaration ? true : undefined}
                    />
                    <span className="font-body text-body-md text-on-surface">
                      I confirm this resignation/withdrawal is voluntary and my details above are
                      accurate. <span className="text-error">*</span>
                    </span>
                  </label>
                  {fieldError('declaration')}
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
                        Submitting…
                      </span>
                    ) : (
                      <span>
                        Submit Resignation
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
                      </span>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Right: Info Panel */}
            <div className="lg:w-1/3 flex flex-col gap-6">
              <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg shadow-sm">
                <h3 className="font-headline text-title-lg text-on-surface mb-4">What happens next?</h3>
                <ol className="font-body text-body-md text-on-surface-variant space-y-4 list-decimal list-inside">
                  <li>Your resignation is recorded against your candidate account.</li>
                  <li>HR acknowledges on your registered email within 2 working days.</li>
                  <li>Handover &amp; knowledge-transfer steps are shared by your manager.</li>
                  <li>Full-and-final settlement is processed per policy after your last working day.</li>
                </ol>
              </div>
              <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-gutter-lg">
                <h3 className="font-headline text-title-lg text-white mb-4">Before You Submit</h3>
                <ul className="font-body text-body-md text-inverse-on-surface/80 space-y-2 list-disc list-inside">
                  <li>State your reason clearly — it guides HR&apos;s response</li>
                  <li>Pick a realistic last working day (notice period)</li>
                  <li>Attach your signed resignation letter (optional)</li>
                  <li>This submission is voluntary &amp; recorded</li>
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
        )}
      </section>
    </>
  );
}
