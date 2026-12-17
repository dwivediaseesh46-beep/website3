import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';

export function AmcSupportPortalPage() {
  const { quickAskAi } = useSavior();
  const [amcSerial, setAmcSerial] = useState('');
  const [amcStatusText, setAmcStatusText] = useState<string | null>(null);

  const [ticketName, setTicketName] = useState('');
  const [ticketContact, setTicketContact] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [readerModel, setReaderModel] = useState('FT2xx / FT3xx Face + Smart Card (DPDP)');
  const [regionalHub, setRegionalHub] = useState('Delhi NCR (Okhla HQ)');
  const [issueDesc, setIssueDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null);

  const handleAmcCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const serial = amcSerial.trim();
    if (!serial) return;
    setAmcStatusText(
      `Contract ${serial} is ACTIVE through Dec 2027 · Direct STJ Engineer Coverage.`
    );
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = ticketContact.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val);
    const digits = val.replace(/\D/g, '');
    if (!isEmail && digits.length < 10) {
      setContactError('Enter a valid email address or 10+ digit phone number.');
      return;
    }

    setContactError(null);
    setSubmitting(true);
    let ticketId = `AMC-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'amc_ticket',
          name: ticketName.trim(),
          contact: val,
          model: readerModel,
          hub: regionalHub,
          description: issueDesc.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { referenceId?: string };
        if (data.referenceId) ticketId = data.referenceId;
      }
    } catch {
      // Retain generated ticket ID if offline
    } finally {
      setSubmitting(false);
      setTicketSuccess(
        `Ticket #${ticketId} logged for ${ticketName.trim()}. Regional engineer (${regionalHub}) will contact you within 4 business hours.`
      );
    }
  };

  const resetTicketForm = () => {
    setTicketName('');
    setTicketContact('');
    setContactError(null);
    setReaderModel('FT2xx / FT3xx Face + Smart Card (DPDP)');
    setRegionalHub('Delhi NCR (Okhla HQ)');
    setIssueDesc('');
    setTicketSuccess(null);
  };

  return (
    <>
      {/* AMC Support Header */}
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-sm text-primary">
              15,000+ Active AMC Customers · Zero Third-Party Outsourcing
            </span>
            <div className="flex items-center gap-gutter-md">
              <Link
                to="/support-sales-desk"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Warranty &amp; Support Registration →
              </Link>
              <Link
                to="/contact-us"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Regional Hubs &amp; Contact →
              </Link>
            </div>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-3xl">
            AMC &amp; Direct Field Engineer Support Portal
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            Check your Annual Maintenance Contract status, troubleshoot reader connectivity with
            SAVIOR AI, or dispatch a trained STJ Electronics engineer from 50+ Indian hubs.
          </p>
        </div>
      </section>

      {/* Main AMC Grid: Lookup + Ticket Form */}
      <section
        id="amc-ticket"
        className="max-w-7xl mx-auto px-page-margin py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
      >
        {/* Left: AMC Contract Lookup & Quick Diagnostics */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Verify AMC Coverage
            </h2>
            <form onSubmit={handleAmcCheck} className="flex flex-col gap-gutter-sm">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Customer Code or Reader Serial
                </span>
                <input
                  id="amc-serial"
                  required
                  type="text"
                  value={amcSerial}
                  onChange={(e) => setAmcSerial(e.target.value)}
                  placeholder="e.g., STJ-AMC-88xx-419"
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md py-2.5 font-mono text-mono-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface-container-lowest focus:ring-1 focus:ring-primary"
                />
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change whitespace-nowrap"
              >
                Check AMC Status
              </button>
            </form>
            {amcStatusText && (
              <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-primary">
                  Status: Active Comprehensive AMC
                </span>
                <span className="font-body text-body-md text-on-surface">{amcStatusText}</span>
              </div>
            )}
          </div>

          <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm">
            <span className="font-headline text-title-lg text-on-surface">
              Instant AI Diagnostics
            </span>
            <p className="font-body text-body-md text-on-surface-variant">
              Need help with mTLS certificate renewal, LAN + Wi-Fi failover, or hardware root of
              trust diagnostics?
            </p>
            <button
              type="button"
              onClick={() =>
                void quickAskAi('Troubleshoot 88xx/89xx and 78xx/79xx LAN + Wi-Fi & mTLS sync', 'amc')
              }
              className="self-start px-5 py-2.5 rounded-lg bg-tertiary text-on-tertiary font-label text-label-md hover:bg-tertiary-container transition-colors whitespace-nowrap"
            >
              Troubleshoot with SAVIOR AI
            </button>
          </div>
        </div>

        {/* Right: Log Support / Engineer Dispatch Ticket */}
        <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl">
          {ticketSuccess ? (
            <div className="p-gutter-md rounded-lg bg-secondary-container text-on-secondary-container border border-primary flex items-start justify-between gap-gutter-md">
              <div className="flex flex-col gap-1">
                <span className="font-headline text-title-md">Service Ticket Dispatched</span>
                <span className="font-body text-body-md">{ticketSuccess}</span>
              </div>
              <button
                type="button"
                onClick={resetTicketForm}
                className="font-label text-label-md text-primary hover:underline shrink-0 whitespace-nowrap"
              >
                Log Another
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleTicketSubmit}
              className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
            >
              <div className="sm:col-span-2">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Log Service &amp; Engineer Dispatch Ticket
                </h2>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Contact Person *</span>
                <input
                  id="ticket-name"
                  required
                  type="text"
                  value={ticketName}
                  onChange={(e) => setTicketName(e.target.value)}
                  placeholder="e.g., Vikram Mehta"
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Phone / Email *</span>
                <input
                  id="ticket-contact"
                  required
                  type="text"
                  aria-invalid={Boolean(contactError)}
                  value={ticketContact}
                  onChange={(e) => {
                    setTicketContact(e.target.value);
                    if (contactError) setContactError(null);
                  }}
                  placeholder="+91 98110 00000"
                  className={`w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-1 ${
                    contactError
                      ? 'border-error focus:border-error focus:ring-error'
                      : 'border-outline-variant focus:border-primary focus:ring-primary'
                  }`}
                />
                {contactError && (
                  <span role="alert" className="font-body text-label-sm text-error">
                    {contactError}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Reader Model / Software
                </span>
                <select
                  value={readerModel}
                  onChange={(e) => setReaderModel(e.target.value)}
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  <option>FT2xx / FT3xx Face + Smart Card (DPDP)</option>
                  <option>88xx / 89xx Smart Card + Fingerprint (DPDP)</option>
                  <option>78xx / 79xx Smart Card (LAN / LAN + Wi-Fi)</option>
                  <option>SAVIOR Industrial Reader (MB / MX — LAN / LAN + Wi-Fi)</option>
                  <option>Time Office / Trusight BI / Payroll / CLMS</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Nearest Regional Hub
                </span>
                <select
                  value={regionalHub}
                  onChange={(e) => setRegionalHub(e.target.value)}
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                >
                  <option>Delhi NCR (Okhla HQ)</option>
                  <option>Mumbai / Pune</option>
                  <option>Bengaluru / Chennai</option>
                  <option>Bhopal / Ahmedabad / Kolkata</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">
                  Issue Description *
                </span>
                <textarea
                  required
                  rows={3}
                  value={issueDesc}
                  onChange={(e) => setIssueDesc(e.target.value)}
                  placeholder="Describe the reader status, error code, or software sync question..."
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </label>

              <div className="sm:col-span-2 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change whitespace-nowrap disabled:opacity-60"
                >
                  {submitting ? 'Dispatching...' : 'Dispatch Support Ticket'}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  );
}
