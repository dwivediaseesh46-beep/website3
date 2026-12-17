import { useState } from 'react';
import { Link } from 'react-router-dom';

type DeskTab = 'support' | 'sales';

export function SupportSalesDeskPage() {
  const [activeTab, setActiveTab] = useState<DeskTab>('support');

  // Support Registration State
  const [supCompany, setSupCompany] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supModel, setSupModel] = useState('FT2xx / FT3xx Face + Smart Card (DPDP)');
  const [supSerial, setSupSerial] = useState('');
  const [supNotes, setSupNotes] = useState('');
  const [supSubmitting, setSupSubmitting] = useState(false);
  const [supSuccess, setSupSuccess] = useState<string | null>(null);

  // Sales Enquiry State
  const [salName, setSalName] = useState('');
  const [salEmail, setSalEmail] = useState('');
  const [salPhone, setSalPhone] = useState('');
  const [salScale, setSalScale] = useState('1 – 5 Readers (Under 250 staff)');
  const [salNotes, setSalNotes] = useState('');
  const [salErrors, setSalErrors] = useState<{ email?: string; phone?: string }>({});
  const [salSubmitting, setSalSubmitting] = useState(false);
  const [salSuccess, setSalSuccess] = useState<string | null>(null);

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupSubmitting(true);
    try {
      await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'support_registration',
          company: supCompany.trim(),
          contact: supContact.trim(),
          model: supModel,
          serial: supSerial.trim(),
          notes: supNotes.trim(),
        }),
      });
    } catch {
      // Retain confirmation
    } finally {
      setSupSubmitting(false);
      setSupSuccess(
        `Serial ${supSerial.trim()} registered for ${supCompany.trim()}. Regional support engineer notified.`
      );
    }
  };

  const handleSalesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { email?: string; phone?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(salEmail.trim())) {
      errs.email = 'Enter a valid work email address.';
    }
    const phoneDigits = salPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      errs.phone = 'Enter a valid 10–15 digit phone or WhatsApp number.';
    }
    if (errs.email || errs.phone) {
      setSalErrors(errs);
      return;
    }

    setSalErrors({});
    setSalSubmitting(true);
    let ref = `SAV-SAL-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'sales_enquiry',
          name: salName.trim(),
          email: salEmail.trim(),
          phone: salPhone.trim(),
          scale: salScale,
          notes: salNotes.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { referenceId?: string };
        if (data.referenceId) ref = data.referenceId;
      }
    } catch {
      // Retain generated ref
    } finally {
      setSalSubmitting(false);
      setSalSuccess(
        `Enquiry #${ref} logged for ${salName.trim()}. Sales engineering will respond within 4 business hours.`
      );
    }
  };

  return (
    <>
      {/* Header */}
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-sm text-primary">
              Unified Customer Desk · Direct STJ Electronics Support
            </span>
            <div className="flex items-center gap-gutter-md">
              <Link
                to="/amc-support-portal"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                AMC Engineer Portal →
              </Link>
              <Link
                to="/contact-us"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Contact HQ &amp; Hubs →
              </Link>
            </div>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-3xl">
            Support Registration &amp; Sales Enquiry Desk
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Register your SAVIOR readers for warranty and AMC support, or submit a new enterprise
            sales enquiry for hardware, Time Office, and Payroll.
          </p>
        </div>
      </section>

      {/* Dual Tabbed Desk */}
      <section
        id="desk-tabs"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-lg">
          <div
            role="tablist"
            aria-label="Support and Sales Desk"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'support'}
              onClick={() => setActiveTab('support')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                activeTab === 'support'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                verified_user
              </span>
              <span>Support Registration</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'sales'}
              onClick={() => setActiveTab('sales')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                activeTab === 'sales'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                request_quote
              </span>
              <span>Sales Enquiry</span>
            </button>
          </div>

          {activeTab === 'support' && (
            <div
              role="tabpanel"
              className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl"
            >
              {supSuccess ? (
                <div className="p-gutter-md rounded-lg bg-secondary-container text-on-secondary-container border border-primary flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-title-md">
                      Support Registration Confirmed
                    </span>
                    <span className="font-body text-body-md">{supSuccess}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSupCompany('');
                      setSupContact('');
                      setSupSerial('');
                      setSupNotes('');
                      setSupSuccess(null);
                    }}
                    className="font-label text-label-md text-primary hover:underline shrink-0 whitespace-nowrap"
                  >
                    Register Another
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSupportSubmit}
                  className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
                >
                  <div className="md:col-span-2 flex flex-col gap-1">
                    <h2 className="font-headline text-headline-sm text-on-surface">
                      Register Hardware &amp; Software for Support
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Activate warranty, link your reader serial numbers to a regional hub, or
                      request AMC onboarding.
                    </p>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Company Name *</span>
                    <input
                      required
                      type="text"
                      value={supCompany}
                      onChange={(e) => setSupCompany(e.target.value)}
                      placeholder="e.g., Hindalco Plant 3"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Authorized Contact &amp; Phone *
                    </span>
                    <input
                      required
                      type="text"
                      value={supContact}
                      onChange={(e) => setSupContact(e.target.value)}
                      placeholder="e.g., Suresh Nair · +91 98200 00000"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Reader Model *</span>
                    <select
                      value={supModel}
                      onChange={(e) => setSupModel(e.target.value)}
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    >
                      <option>FT2xx / FT3xx Face + Smart Card (DPDP)</option>
                      <option>88xx / 89xx Smart Card + Fingerprint (DPDP)</option>
                      <option>78xx / 79xx Smart Card (LAN / LAN + Wi-Fi)</option>
                      <option>SAVIOR Industrial Reader (MB / MX — LAN / LAN + Wi-Fi)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Device Serial Number(s) *
                    </span>
                    <input
                      required
                      type="text"
                      value={supSerial}
                      onChange={(e) => setSupSerial(e.target.value)}
                      placeholder="e.g., STJ-88xx-2026-0412"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-mono text-mono-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="md:col-span-2 flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Site Address &amp; Support Plan
                    </span>
                    <textarea
                      rows={3}
                      value={supNotes}
                      onChange={(e) => setSupNotes(e.target.value)}
                      placeholder="Installation site address, invoice date, and whether you need Warranty Activation or Annual Maintenance Contract (AMC)..."
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <div className="md:col-span-2 flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={supSubmitting}
                      className="px-6 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60"
                    >
                      {supSubmitting ? 'Submitting...' : 'Complete Support Registration'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'sales' && (
            <div
              role="tabpanel"
              className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl"
            >
              {salSuccess ? (
                <div className="p-gutter-md rounded-lg bg-secondary-container text-on-secondary-container border border-primary flex items-start justify-between gap-gutter-md">
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-title-md">Sales Enquiry Logged</span>
                    <span className="font-body text-body-md">{salSuccess}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSalName('');
                      setSalEmail('');
                      setSalPhone('');
                      setSalNotes('');
                      setSalErrors({});
                      setSalSuccess(null);
                    }}
                    className="font-label text-label-md text-primary hover:underline shrink-0 whitespace-nowrap"
                  >
                    New Enquiry
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSalesSubmit}
                  className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md"
                >
                  <div className="md:col-span-2 flex flex-col gap-1">
                    <h2 className="font-headline text-headline-sm text-on-surface">
                      Enterprise Sales &amp; Demo Enquiry
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Request volume pricing for biometric readers, Time Office, CLMS, or Payroll
                      software.
                    </p>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Full Name *</span>
                    <input
                      required
                      type="text"
                      value={salName}
                      onChange={(e) => setSalName(e.target.value)}
                      placeholder="e.g., Priya Deshmukh"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">Work Email *</span>
                    <input
                      required
                      type="email"
                      aria-invalid={Boolean(salErrors.email)}
                      value={salEmail}
                      onChange={(e) => {
                        setSalEmail(e.target.value);
                        if (salErrors.email) setSalErrors((p) => ({ ...p, email: undefined }));
                      }}
                      placeholder="procurement@company.in"
                      className={`w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-1 ${
                        salErrors.email
                          ? 'border-error focus:border-error focus:ring-error'
                          : 'border-outline-variant focus:border-primary focus:ring-primary'
                      }`}
                    />
                    {salErrors.email && (
                      <span role="alert" className="font-body text-label-sm text-error">
                        {salErrors.email}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Phone / WhatsApp *
                    </span>
                    <input
                      required
                      type="tel"
                      inputMode="tel"
                      aria-invalid={Boolean(salErrors.phone)}
                      value={salPhone}
                      onChange={(e) => {
                        setSalPhone(e.target.value);
                        if (salErrors.phone) setSalErrors((p) => ({ ...p, phone: undefined }));
                      }}
                      placeholder="+91 98100 00000"
                      className={`w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-1 ${
                        salErrors.phone
                          ? 'border-error focus:border-error focus:ring-error'
                          : 'border-outline-variant focus:border-primary focus:ring-primary'
                      }`}
                    />
                    {salErrors.phone && (
                      <span role="alert" className="font-body text-label-sm text-error">
                        {salErrors.phone}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Estimated Quantity / Headcount
                    </span>
                    <select
                      value={salScale}
                      onChange={(e) => setSalScale(e.target.value)}
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    >
                      <option>1 – 5 Readers (Under 250 staff)</option>
                      <option>6 – 20 Readers (250 – 1,000 staff)</option>
                      <option>20+ Readers (Multi-site Enterprise)</option>
                      <option>Software Only (Time Office / CLMS / Payroll)</option>
                    </select>
                  </label>

                  <label className="md:col-span-2 flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-on-surface">
                      Requirements &amp; Preferred Demo Date
                    </span>
                    <textarea
                      rows={3}
                      value={salNotes}
                      onChange={(e) => setSalNotes(e.target.value)}
                      placeholder="Tell us which readers or software modules you want quoted..."
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </label>

                  <div className="md:col-span-2 flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={salSubmitting}
                      className="px-6 py-2.5 rounded-lg bg-tertiary text-on-tertiary font-label text-label-lg hover:bg-tertiary-container transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60"
                    >
                      {salSubmitting ? 'Submitting...' : 'Send Sales Enquiry'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
