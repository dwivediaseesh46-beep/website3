import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CAREER_ROLES } from '../data/saviorData';
import { createFapiHeaders } from '../context/SaviorContext';

interface CareerVacancy {
  id: string;
  title: string;
  department: string;
  locations: string;
  employmentType: string;
  experience: string;
  description: string;
  status: 'open' | 'closed';
  tertiary?: boolean;
}

const FALLBACK_OPENINGS: CareerVacancy[] = CAREER_ROLES.map((item, idx) => ({
  id: `7a9e1010-1b2c-4d3e-8f4a-10000000010${idx + 1}`,
  title: item.title,
  department: item.department,
  locations: item.locations,
  employmentType: 'Full-Time',
  experience: '2–6 Years',
  description: item.description,
  status: 'open',
  tertiary: item.tertiary,
}));

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to read resume file.'));
    reader.readAsDataURL(file);
  });
}

export function CareersPage() {
  const [openings, setOpenings] = useState<CareerVacancy[]>(FALLBACK_OPENINGS);
  const [loadingOpenings, setLoadingOpenings] = useState(true);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('New Delhi (Okhla HQ)');
  const [role, setRole] = useState('Senior Sales Engineer');
  const [summary, setSummary] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] = useState<{
    id: string;
    name: string;
    role: string;
    email: string;
  } | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/v3/vacancies', { headers: createFapiHeaders() })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as { vacancies?: CareerVacancy[] };
      })
      .then((data) => {
        if (!active || !data?.vacancies) return;
        setOpenings(data.vacancies);
        if (data.vacancies.length > 0) {
          setRole((prev) =>
            data.vacancies!.some((v) => v.title === prev) ? prev : data.vacancies![0].title
          );
        } else {
          setRole('General Talent Pool');
        }
      })
      .catch(() => {
        // Keep baseline openings if server is unreachable
      })
      .finally(() => {
        if (active) setLoadingOpenings(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectRole = (roleTitle: string) => {
    setRole(roleTitle);
    setSubmittedApp(null);
    setSubmitError(null);
    const formEl = document.getElementById('apply-form');
    if (formEl) formEl.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
      nameInputRef.current?.focus();
    }, 150);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(null);

    try {
      const matchedVacancy = openings.find((v) => v.title === role);
      let resumeDataUrl = '';
      if (resumeFile && resumeFile.size <= 12 * 1024 * 1024) {
        resumeDataUrl = await readFileAsDataUrl(resumeFile);
      }

      const res = await fetch('/api/v3/recruitment/apply', {
        method: 'POST',
        headers: createFapiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          vacancyId: matchedVacancy?.id ?? null,
          roleTitle: role,
          fullName: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          preferredCity: city,
          summary: summary.trim(),
          resumeFileName: resumeFile?.name || '',
          resumeMimeType: resumeFile?.type || '',
          resumeDataUrl,
        }),
      });

      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setSubmitError(data.error || 'Could not submit application. Please check required fields.');
        return;
      }

      setSubmittedApp({
        id: data.id,
        name: name.trim(),
        role,
        email: email.trim(),
      });
    } catch {
      setSubmitError('Network error submitting candidate application.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setCity('New Delhi (Okhla HQ)');
    setRole(openings[0]?.title || 'General Talent Pool');
    setSummary('');
    setResumeFile(null);
    if (resumeInputRef.current) resumeInputRef.current.value = '';
    setSubmittedApp(null);
    setSubmitError(null);
  };

  return (
    <>
      {/* Careers Hero Header */}
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              Careers at STJ Electronics · Recruitment Portal
            </span>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <Link
                to="/recruitment-portal"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Confirmed Candidate Login (Docs &amp; Calendar) →
              </Link>
              <Link
                to="/employee-zone"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Employee Zone (HR &amp; Vacancies) →
              </Link>
            </div>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-3xl">
            Build India&apos;s Next-Gen Biometric &amp; AI Workforce Systems
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Submit your resume for a Recruitment profile. Once HR confirms your interview, your email
            ID, username, and password are issued so you can upload all educational documents and
            book your interview calendar slot before arriving.
          </p>
        </div>
      </section>

      {/* Open Roles + Application Form */}
      <section
        id="open-roles"
        className="max-w-7xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
      >
        {/* Left: Open Roles List (Synced live with Employee Zone SQLite vacancies) */}
        <div className="lg:col-span-6 flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">Current Openings</h2>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {loadingOpenings ? 'SYNCING...' : `${openings.length} OPEN POSITIONS`}
            </span>
          </div>

          {openings.length === 0 ? (
            <article className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-2">
              <span className="font-mono text-mono-sm text-tertiary">RECRUITMENT STATUS</span>
              <h3 className="font-headline text-title-lg text-on-surface">
                All Listed Positions Currently Filled
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
                No active vacancies are open right now. You may still submit a general profile on
                the right for upcoming openings across STJ Electronics hubs.
              </p>
            </article>
          ) : (
            openings.map((item) => (
              <article
                key={item.id}
                className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-mono text-mono-sm ${
                      item.tertiary || item.department.includes('FIELD')
                        ? 'text-tertiary'
                        : 'text-primary'
                    }`}
                  >
                    {item.department}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {item.employmentType} · {item.experience}
                  </span>
                </header>
                <h3 className="font-headline text-title-lg text-on-surface">{item.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant">{item.description}</p>
                <footer className="pt-gutter-xs flex items-center justify-between gap-2 border-t border-outline-variant">
                  <span className="font-mono text-mono-sm text-on-surface-variant truncate">
                    {item.locations}
                  </span>
                  <button
                    type="button"
                    onClick={() => selectRole(item.title)}
                    className="font-label text-label-md text-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    Select Role →
                  </button>
                </footer>
              </article>
            ))
          )}
        </div>

        {/* Right: Candidate Application Form */}
        <div
          id="apply-form"
          className="lg:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl"
        >
          {submittedApp ? (
            <div className="p-gutter-md rounded-md bg-secondary-container text-on-secondary-container border border-primary flex flex-col gap-3">
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-primary uppercase">
                    PROFILE CREATED · RECRUITMENT
                  </span>
                  <span className="font-headline text-title-lg">
                    Resume &amp; Application Submitted
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetForm}
                  className="font-label text-label-md text-primary hover:underline shrink-0"
                >
                  Apply Another
                </button>
              </div>
              <p className="font-body text-body-md">
                Thank you, {submittedApp.name}. Your recruitment application for{' '}
                <strong>{submittedApp.role}</strong> is queued for HR review. Once HR confirms you
                for interview, login credentials (username &amp; password) will be sent to{' '}
                <strong>{submittedApp.email}</strong> so you can upload your educational documents
                and set your interview calendar slot.
              </p>
              <div className="pt-2 border-t border-outline-variant flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
                <span>UUID: {submittedApp.id}</span>
                <Link to="/recruitment-portal" className="text-primary hover:underline">
                  Open Candidate Portal →
                </Link>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
            >
              <div className="sm:col-span-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Submit Resume &amp; Recruitment Profile
                </h2>
                <span className="font-mono text-mono-sm text-primary">PROFILE: RECRUITMENT</span>
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="sm:col-span-2 p-3 rounded-md border border-error bg-error-container text-on-error-container font-body text-body-md"
                >
                  {submitError}
                </div>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Full Name *</span>
                <input
                  ref={nameInputRef}
                  id="cand-name"
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Ananya Sharma"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Email ID *</span>
                <input
                  id="cand-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ananya@example.com"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Contact Number *</span>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98100 00000"
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Preferred City</span>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  <option>New Delhi (Okhla HQ)</option>
                  <option>Chennai</option>
                  <option>Bengaluru</option>
                  <option>Mumbai / Pune</option>
                  <option>Bhopal / Ahmedabad</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Role Applying For *
                </span>
                <select
                  id="cand-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  {openings.map((item) => (
                    <option key={item.id} value={item.title}>
                      {item.title} ({item.locations})
                    </option>
                  ))}
                  <option value="General Talent Pool">General / Future Opportunity</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Upload Resume / CV File (Optional PDF, DOC, DOCX)
                </span>
                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,image/*"
                  onChange={(e) => setResumeFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded border border-outline-variant bg-surface-container-low px-gutter-md py-2 font-body text-body-md text-on-surface file:mr-3 file:rounded file:border-0 file:bg-secondary-container file:px-3 file:py-1 file:font-label file:text-label-sm file:text-on-secondary-container"
                />
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Qualification &amp; Experience Summary *
                </span>
                <textarea
                  required
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Share degree, years of experience, technical skills, and LinkedIn URL..."
                  className="w-full rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  UUID ID · FAPI 3.0 Secured
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-gutter-xl py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Resume for Review'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
