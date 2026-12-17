import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';
import {
  DEPLOYMENT_MODELS,
  FINANCE_GRADE_APIS,
  FUTURE_ROADMAP,
  IAM_DIRECTORY_PROVIDERS,
  IMAGES,
  ZTA_SECURITY_PILLARS,
  ZTA_SUITE_APPS,
} from '../data/saviorData';
import { ResilientImage } from '../components/ResilientImage';

type SuiteTab = 'hardware' | 'software' | 'iam' | 'verticals';
type MobileTab = 'gps' | 'tablet' | 'leaves' | 'payslip' | 'attendance';

const CRM_MODULES = [
  { value: 'Face + Smart Card Readers', label: 'Face Readers (500–1L)' },
  { value: 'Fingerprint / Smart Card Readers', label: 'Fingerprint (500–10K)' },
  { value: '7xxx / 78xx / 79xx Smart Card Series', label: 'Smart Card (1.3L Txns)' },
  { value: 'SAVIOR Industrial Reader (MB / MX)', label: 'Industrial Reader (MB/MX)' },
  { value: 'CCTV-Based Attendance Monitoring System', label: 'CCTV Attendance Monitoring' },
  { value: 'Mobile & Tablet Face Attendance System', label: 'Mobile & Tablet Face AI' },
  { value: 'Trusight BI (DPDP Zero-Trust)', label: 'Trusight BI (ZTA)' },
  { value: 'Full ZT-Standard Suite (8 Apps)', label: 'Full ZTA 8-App Suite' },
  { value: 'API 3.0 & SIEM Logging', label: 'API 3.0 & SIEM Logging' },
  { value: 'AMC & Reader Support', label: 'AMC & Reader Support' },
];

const ENTERPRISE_CLIENT_NAMES = [
  'Tata Motors',
  'Samvardhana Motherson',
  'Hyundai Motor India',
  'Honda Group',
  'Mahindra Group',
  'Vedanta Group',
  'Hindustan Group',
  'CRIS Indian Railways',
  'Surya Roshni Group',
  'Imperial Auto',
  'Jubilant Life Sciences',
  "Dr Batra's Healthcare",
  'Jaypee Univ. & Hospitals',
  'Dainik Jagran Group',
  'Dainik Bhaskar Group',
  'Amar Ujala Group',
  'Havells · ITC · Sony',
  '15,000+ Enterprises',
];

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function getSizingEstimate(headcount: string): { terminals: string; stack: string } {
  if (headcount.includes('5,000+')) {
    return {
      terminals: '25+ Terminals · Dedicated HA',
      stack: 'Full 8-App ZTA Suite + Trusight BI + Pan-India SLA',
    };
  }
  if (headcount.includes('1,000')) {
    return {
      terminals: '10–24 Readers (Multi-Site)',
      stack: 'Time Office + CLMS + Payroll + Trusight BI',
    };
  }
  if (headcount.includes('250 - 1,000')) {
    return {
      terminals: '4–9 Readers (FT-1xxx / 88xx)',
      stack: 'Time Office (TOS) + Statutory Payroll + Mobile HRMS',
    };
  }
  return {
    terminals: '2–3 Readers (FT2xx / 88xx)',
    stack: 'Time Office (TOS) + Mobile HRMS · GST Proforma in 4 hrs',
  };
}

export function HomePage() {
  const {
    quickAskAi,
    openAiDrawer,
    crmPrefillNotes,
    setCrmPrefillNotes,
    quoteBasket,
    toggleBasketItem,
  } = useSavior();
  const [heroPrompt, setHeroPrompt] = useState('');
  const [activeTab, setActiveTab] = useState<SuiteTab>('hardware');
  const [mobileTab, setMobileTab] = useState<MobileTab>('gps');
  const [leaveApproved, setLeaveApproved] = useState(false);
  const [gpsPunched, setGpsPunched] = useState(false);
  const [selectedPillar, setSelectedPillar] = useState(0);
  const [selectedApiIdx, setSelectedApiIdx] = useState(0);
  const [copiedApi, setCopiedApi] = useState(false);

  // CRM Form State
  const [crmName, setCrmName] = useState('');
  const [crmEmail, setCrmEmail] = useState('');
  const [crmPhone, setCrmPhone] = useState('');
  const [crmCompany, setCrmCompany] = useState('');
  const [crmIndustry, setCrmIndustry] = useState('Automotive & Manufacturing');
  const [crmHeadcount, setCrmHeadcount] = useState('Under 250 employees (1 site)');
  const [crmDeployment, setCrmDeployment] = useState('Enterprise SaaS · Cloud Directory / OIDC');
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [crmNotes, setCrmNotes] = useState('');
  const [crmErrors, setCrmErrors] = useState<{ email?: string; phone?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<{ id: string; summary: string } | null>(
    null
  );
  const [copiedTicket, setCopiedTicket] = useState(false);

  useEffect(() => {
    if (crmPrefillNotes) {
      setCrmNotes(crmPrefillNotes);
      setCrmPrefillNotes('');
    }
  }, [crmPrefillNotes, setCrmPrefillNotes]);

  const handleHeroAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = heroPrompt.trim();
    if (!val) return;
    setHeroPrompt('');
    await quickAskAi(val, 'all-in-one');
  };

  const handleCopyPayload = () => {
    const payload = FINANCE_GRADE_APIS[selectedApiIdx].samplePayload;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(payload).catch(() => {});
    }
    setCopiedApi(true);
    setTimeout(() => setCopiedApi(false), 1800);
  };

  const handleCopyTicket = () => {
    if (!submittedTicket) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(submittedTicket.id).catch(() => {});
    }
    setCopiedTicket(true);
    setTimeout(() => setCopiedTicket(false), 1800);
  };

  const toggleModule = (val: string) => {
    setSelectedModules((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleCrmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; phone?: string } = {};
    if (!isValidEmail(crmEmail)) {
      nextErrors.email = 'Enter a valid work email address (e.g., lead@enterprise.in).';
    }
    if (!isValidPhone(crmPhone)) {
      nextErrors.phone = 'Enter a valid 10–15 digit phone or WhatsApp number.';
    }
    if (nextErrors.email || nextErrors.phone) {
      setCrmErrors(nextErrors);
      return;
    }

    setCrmErrors({});
    setSubmitting(true);
    let ticketId = `SAV-CRM-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'crm_enquiry',
          name: crmName.trim(),
          email: crmEmail.trim(),
          phone: crmPhone.trim(),
          company: crmCompany.trim(),
          industry: crmIndustry,
          headcount: crmHeadcount,
          deploymentPreference: crmDeployment,
          modules: Array.from(new Set([...selectedModules, ...quoteBasket])),
          notes: crmNotes.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { referenceId?: string };
        if (data.referenceId) ticketId = data.referenceId;
      }
    } catch {
      // Retain generated ticket ID if network is offline
    } finally {
      setSubmitting(false);
      setSubmittedTicket({
        id: ticketId,
        summary: `Reference #${ticketId} created for ${crmName.trim()} (${crmCompany.trim()}). A SAVIOR engineer will reach out within 4 business hours.`,
      });
    }
  };

  const resetCrmForm = () => {
    setCrmName('');
    setCrmEmail('');
    setCrmPhone('');
    setCrmCompany('');
    setCrmIndustry('Automotive & Manufacturing');
    setCrmHeadcount('Under 250 employees (1 site)');
    setSelectedModules([]);
    setCrmNotes('');
    setCrmErrors({});
    setSubmittedTicket(null);
    setCopiedTicket(false);
  };

  return (
    <>
      {/* Split Architectural Hero */}
      <section className="bg-surface-container-lowest border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-page-margin py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
            {/* Left Column: Single Value Proposition + Primary CTA + Hairline-Separated Copilot Bar */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-gutter-xl">
              <div className="flex flex-col gap-gutter-md">
                <p className="font-mono text-mono-sm text-primary tracking-wide">
                  STJ Electronics · Engineered in India since 1984 · SAVOR ONE HRMS
                </p>

                <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
                  Zero-Trust Biometric Access &amp; AI Workforce Intelligence
                </h1>

                <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty leading-relaxed">
                  Designed and manufactured 100% in-house by STJ Electronics with zero
                  outsourcing—uniting DPDP-compliant biometric terminals, Time Office, CLMS, and
                  Payroll under NIST 805 Zero-Trust Architecture over TLS 1.3 and PQC.
                </p>

                <div className="flex flex-wrap items-center gap-gutter-md pt-2">
                  <a
                    href="#crm-enquiry"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Request Architecture Quote</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </a>
                  <a
                    href="#suite"
                    className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-outline-variant bg-surface-container-low font-label text-label-lg text-on-surface hover:border-primary hover:text-primary transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Explore Readers &amp; Suite</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      south
                    </span>
                  </a>
                </div>
              </div>

              {/* Clean Hairline-Separated Copilot Bar (Zero Box-in-Hero Clutter) */}
              <div
                id="ai-copilot-section"
                className="pt-gutter-lg border-t border-outline-variant flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="material-symbols-outlined text-primary text-title-md"
                      aria-hidden="true"
                    >
                      auto_awesome
                    </span>
                    <span className="font-headline text-title-md text-on-surface">
                      SAVIOR Architecture Copilot
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    Hardware · ZTA · AMC
                  </span>
                </div>

                <form
                  onSubmit={handleHeroAiSubmit}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <label className="sr-only" htmlFor="hero-ai-input">
                    Ask SAVIOR AI
                  </label>
                  <input
                    id="hero-ai-input"
                    type="text"
                    value={heroPrompt}
                    onChange={(e) => setHeroPrompt(e.target.value)}
                    placeholder="Ask about FT-1xxx/FT2xx, 88xx, Time Office, or Trusight BI..."
                    className="flex-1 rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Ask Copilot</span>
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-label-sm font-label text-on-surface-variant">
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'Explain SAVIOR Copilot for HRMS Mobile App (GPS fencing, leaves, payslips, attendance view)',
                        'demo'
                      )
                    }
                    className="hover:text-primary transition-colors whitespace-nowrap"
                  >
                    Mobile HRMS Demo
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'How does Trusight BI implement Zero-Trust Architecture, mTLS, hardware root of trust, and DPDP compliance?',
                        'recommend'
                      )
                    }
                    className="hover:text-primary transition-colors whitespace-nowrap"
                  >
                    Trusight BI &amp; ZTA
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi('Recommend mTLS readers for a 500-worker factory', 'recommend')
                    }
                    className="hover:text-primary transition-colors whitespace-nowrap"
                  >
                    Size 500-Worker Plant
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Dominant Architectural Focal Visual */}
            <div className="lg:col-span-6 flex">
              <div className="relative w-full min-h-80 lg:min-h-full overflow-hidden rounded-xl border border-outline-variant bg-inverse-surface">
                <ResilientImage
                  src={IMAGES.heroTerminal}
                  alt="Modern corporate lobby equipped with SAVIOR facial recognition biometric terminals and access turnstiles"
                  fallbackTitle="SAVIOR Enterprise Access"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-gutter-lg flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    Hardware Root of Trust · Mutual TLS 1.3 + PQC
                  </span>
                  <span className="font-headline text-title-lg text-white">
                    Single-Window Biometric Access &amp; Workforce Telemetry
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Enterprise Scale & Certification Strip */}
      <section className="bg-surface-container-low border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-page-margin py-gutter-xl grid grid-cols-2 lg:grid-cols-4 gap-gutter-lg lg:divide-x lg:divide-outline-variant">
          <div className="flex flex-col gap-1 lg:pr-6">
            <span className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary tabular-nums">
              100% In-House
            </span>
            <span className="font-body text-body-md text-on-surface-variant">
              Circuit boards, firmware &amp; software by STJ · Zero outsourcing
            </span>
          </div>
          <div className="flex flex-col gap-1 lg:px-6">
            <span className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary tabular-nums">
              30,000+
            </span>
            <span className="font-body text-body-md text-on-surface-variant">
              Active deployments · 50+ Pan-India service hubs
            </span>
          </div>
          <div className="flex flex-col gap-1 lg:px-6">
            <span className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary tabular-nums">
              15,000+
            </span>
            <span className="font-body text-body-md text-on-surface-variant">
              Enterprise, manufacturing &amp; PSU clients since 1984
            </span>
          </div>
          <div className="flex flex-col gap-1 lg:pl-6">
            <span className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary tabular-nums">
              ISO 9001 · 20000 · 27001
            </span>
            <span className="font-body text-body-md text-on-surface-variant">
              CRISIL SE1A · NIST 805 ZTA · DPDP &amp; API 3.0 ready
            </span>
          </div>
        </div>
      </section>

      {/* Tabbed Hardware, ZTA Suite & Industry Verticals */}
      <section
        id="suite"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-mono text-mono-sm text-tertiary">
              01 · One-Window Enterprise Platform
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              DPDP Hardware &amp; Zero-Trust Workforce Suite Built Together
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Zero third-party middleware. All STJ readers and software suites are IoT-enabled and
              NIST 805 Standard Qualified using Zero-Trust Architecture (ZTA) with hardware root of
              trust and mTLS.
            </p>
          </div>
          <div className="flex items-center gap-gutter-md shrink-0">
            <Link
              to="/ai-solutions-catalog"
              className="font-label text-label-lg text-primary hover:underline whitespace-nowrap"
            >
              Solutions Catalog →
            </Link>
            <Link
              to="/readers-catalog"
              className="font-label text-label-lg text-primary hover:underline whitespace-nowrap"
            >
              All Readers →
            </Link>
          </div>
        </div>

        {/* Segmented Control */}
        <div className="flex flex-col gap-gutter-lg">
          <div
            role="tablist"
            aria-label="SAVIOR Suite Categories"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hardware'}
              onClick={() => setActiveTab('hardware')}
              className={`px-4 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                activeTab === 'hardware'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Biometric Readers
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'software'}
              onClick={() => setActiveTab('software')}
              className={`px-4 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                activeTab === 'software'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              8-App ZTA Suite
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'iam'}
              onClick={() => setActiveTab('iam')}
              className={`px-4 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                activeTab === 'iam'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              SaaS, On-Prem &amp; IAM
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'verticals'}
              onClick={() => setActiveTab('verticals')}
              className={`px-4 py-2 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                activeTab === 'verticals'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Industry Verticals
            </button>
          </div>

          {activeTab === 'hardware' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-lg">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
                <article className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                  <ResilientImage
                    src={IMAGES.readerFaceSmartcard}
                    alt="SAVIOR FT-1xxx, FT2xx, and FT3xx Face Recognition and Smart Card Reader"
                    fallbackTitle="FT-1xxx / FT2xx / FT3xx"
                    className="w-full aspect-[4/3] object-cover object-center rounded-lg"
                  />
                  <header className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 font-mono text-mono-sm text-primary">
                      <span>500–1L Faces</span>
                      <span aria-hidden="true">·</span>
                      <span>1.3L Records</span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Face + Smart Card Readers
                    </h3>
                  </header>
                  <p className="font-body text-body-md text-on-surface-variant flex-1">
                    FT-1xxx / FT2xx / FT3xx series in 500, 1K, 3K, 5K, 10K, 30K, 50K &amp; up to 1
                    Lakh face models with 1.3 Lakh offline record storage and mask-ready liveness.
                  </p>
                  <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem('Face + Smart Card Readers')}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        quoteBasket.includes('Face + Smart Card Readers')
                          ? 'text-success'
                          : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {quoteBasket.includes('Face + Smart Card Readers')
                          ? 'check_circle'
                          : 'add_circle_outline'}
                      </span>
                      <span>
                        {quoteBasket.includes('Face + Smart Card Readers') ? 'In Quote' : 'Add to Quote'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        quickAskAi(
                          'Explain FT-1xxx / FT2xx / FT3xx Face Reader capacity tiers (500 to 1 Lakh faces) and 1.3 Lakh records storage',
                          'recommend'
                        )
                      }
                      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      <span>Specs</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>

                <article className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                  <ResilientImage
                    src={IMAGES.readerFingerprint}
                    alt="SAVIOR 8xxx, 88xx, and 89xx Fingerprint and Smart Card Reader"
                    fallbackTitle="8xxx / 88xx / 89xx"
                    className="w-full aspect-[4/3] object-cover object-center rounded-lg"
                  />
                  <header className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 font-mono text-mono-sm text-primary">
                      <span>500 / 3K / 5K / 10K Users</span>
                      <span aria-hidden="true">·</span>
                      <span>Battery</span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Smart Card + Fingerprint
                    </h3>
                  </header>
                  <p className="font-body text-body-md text-on-surface-variant flex-1">
                    8xxx / 88xx / 89xx DPDP terminals built in 500, 3,000, 5,000 &amp; 10,000 user
                    capacities with internal battery backup and USB / GPRS / LAN / Wi-Fi.
                  </p>
                  <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem('Fingerprint / Smart Card Readers')}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        quoteBasket.includes('Fingerprint / Smart Card Readers')
                          ? 'text-success'
                          : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {quoteBasket.includes('Fingerprint / Smart Card Readers')
                          ? 'check_circle'
                          : 'add_circle_outline'}
                      </span>
                      <span>
                        {quoteBasket.includes('Fingerprint / Smart Card Readers')
                          ? 'In Quote'
                          : 'Add to Quote'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        quickAskAi(
                          'Compare 8xxx, 88xx, and 89xx Fingerprint readers across 500, 3000, 5000, and 10000 user capacities',
                          'recommend'
                        )
                      }
                      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      <span>Specs</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>

                <article className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                  <ResilientImage
                    src={IMAGES.readerSmartCard7xxx}
                    alt="SAVIOR 7xxx, 78xx, and 79xx Smart Card Access and Turnstile Reader"
                    fallbackTitle="7xxx / 78xx / 79xx"
                    className="w-full aspect-[4/3] object-cover object-center rounded-lg"
                  />
                  <header className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 font-mono text-mono-sm text-tertiary">
                      <span>7xxx / 78xx / 79xx</span>
                      <span aria-hidden="true">·</span>
                      <span>1.3L Txns</span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Smart Card &amp; Turnstile
                    </h3>
                  </header>
                  <p className="font-body text-body-md text-on-surface-variant flex-1">
                    Non-duplicatable 13.56 MHz Mifare &amp; DESFire readers storing 1,30,000 (1.3
                    Lakh) transactions for turnstiles, doors, boom barriers, and canteen POS.
                  </p>
                  <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem('7xxx / 78xx / 79xx Smart Card Series')}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        quoteBasket.includes('7xxx / 78xx / 79xx Smart Card Series')
                          ? 'text-success'
                          : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {quoteBasket.includes('7xxx / 78xx / 79xx Smart Card Series')
                          ? 'check_circle'
                          : 'add_circle_outline'}
                      </span>
                      <span>
                        {quoteBasket.includes('7xxx / 78xx / 79xx Smart Card Series')
                          ? 'In Quote'
                          : 'Add to Quote'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        quickAskAi(
                          'Share specs for 7xxx / 78xx / 79xx Smart Card Readers with 1.3 Lakh transaction capacity',
                          'recommend'
                        )
                      }
                      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      <span>Specs</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>

                <article className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                  <ResilientImage
                    src={IMAGES.readerIndustrialGate}
                    alt="SAVIOR Industrial Reader MB and MX Series"
                    fallbackTitle="SAVIOR Industrial MB/MX"
                    className="w-full aspect-[4/3] object-cover object-center rounded-lg"
                  />
                  <header className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 font-mono text-mono-sm text-tertiary">
                      <span>MB / MX IP65</span>
                      <span aria-hidden="true">·</span>
                      <span>500–10K Users</span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      SAVIOR Industrial Reader
                    </h3>
                  </header>
                  <p className="font-body text-body-md text-on-surface-variant flex-1">
                    Rugged IP65 metallic casing (500–10,000 users) for factories and mines with
                    battery backup, bilingual voice prompts, pendrive, GPRS, LAN &amp; Wi-Fi.
                  </p>
                  <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem('SAVIOR Industrial Reader (MB / MX)')}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        quoteBasket.includes('SAVIOR Industrial Reader (MB / MX)')
                          ? 'text-success'
                          : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {quoteBasket.includes('SAVIOR Industrial Reader (MB / MX)')
                          ? 'check_circle'
                          : 'add_circle_outline'}
                      </span>
                      <span>
                        {quoteBasket.includes('SAVIOR Industrial Reader (MB / MX)')
                          ? 'In Quote'
                          : 'Add to Quote'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        quickAskAi(
                          'Tell me specs for SAVIOR Industrial Reader (MB / MX Series) with LAN / LAN + Wi-Fi and DPDP + ZTA support',
                          'recommend'
                        )
                      }
                      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      <span>Specs</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>
              </div>

              {/* Camera & Mobile/Tablet Face Attendance Companion Strip */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
                <article className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-primary">
                        AI Vision · Existing IP Cameras
                      </span>
                      <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                        videocam
                      </span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      CCTV-Based Attendance Monitoring System
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Passive multi-face detection directly from RTSP/ONVIF IP CCTV streams for
                      touchless entry logging, anti-tailgating alerts, and floor occupancy tracking.
                    </p>
                  </div>
                  <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem('CCTV-Based Attendance Monitoring System')}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        quoteBasket.includes('CCTV-Based Attendance Monitoring System')
                          ? 'text-success'
                          : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {quoteBasket.includes('CCTV-Based Attendance Monitoring System')
                          ? 'check_circle'
                          : 'add_circle_outline'}
                      </span>
                      <span>
                        {quoteBasket.includes('CCTV-Based Attendance Monitoring System')
                          ? 'In Quote'
                          : 'Add to Quote'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        quickAskAi('Explain SAVIOR CCTV-Based Attendance Monitoring System', 'demo')
                      }
                      className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      View CCTV AI Specs →
                    </button>
                  </div>
                </article>

                <article className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-primary">
                        iOS · Android · Kiosk Tablets
                      </span>
                      <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                        tablet_android
                      </span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">
                      Mobile-Based &amp; Tablet-Based Face Attendance System
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      AI face liveness punch-in on personal smartphones (GPS geo-fenced) or dedicated
                      wall/desk kiosk tablets for project sites, branches, and fleet buses.
                    </p>
                  </div>
                  <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem('Mobile & Tablet Face Attendance System')}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        quoteBasket.includes('Mobile & Tablet Face Attendance System')
                          ? 'text-success'
                          : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {quoteBasket.includes('Mobile & Tablet Face Attendance System')
                          ? 'check_circle'
                          : 'add_circle_outline'}
                      </span>
                      <span>
                        {quoteBasket.includes('Mobile & Tablet Face Attendance System')
                          ? 'In Quote'
                          : 'Add to Quote'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        quickAskAi(
                          'Explain SAVIOR Mobile-Based and Tablet-Based Face Attendance System',
                          'demo'
                        )
                      }
                      className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      View Mobile &amp; Tablet AI →
                    </button>
                  </div>
                </article>
              </div>
            </div>
          )}

          {activeTab === 'software' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-lg">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 relative min-h-56 lg:min-h-64 overflow-hidden">
                  <ResilientImage
                    src={IMAGES.enterpriseCommand}
                    alt="SAVIOR Unified Workforce Command & Trusight BI Telemetry Workspace"
                    fallbackTitle="SAVIOR ZTA Command Workspace"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="lg:col-span-5 p-gutter-xl flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-mono-sm text-primary">
                      NIST 805 Standard Qualified · Zero-Trust Architecture (ZTA)
                    </span>
                    <h3 className="font-headline text-headline-sm text-on-surface">
                      Unified 8-Application Enterprise Workforce Control
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                      Zero third-party connectors—Time Office, CLMS, Payroll, AERM, FAME, Orbit,
                      and Trusight BI share one signed DPDP audit stream over TLS 1.3 + PQC.
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-gutter-sm border-t border-outline-variant">
                    <span className="font-mono text-mono-sm text-on-surface-variant">
                      SaaS · On-Premises
                    </span>
                    <Link
                      to="/ai-solutions-catalog"
                      className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      Explore Full ZTA Suite →
                    </Link>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
                {ZTA_SUITE_APPS.map((sw) => (
                  <article
                    key={sw.code}
                    className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-primary">{sw.code}</span>
                      <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
                        {sw.icon}
                      </span>
                    </div>
                    <h3 className="font-headline text-title-md text-on-surface">{sw.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant flex-1">{sw.desc}</p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'iam' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-lg">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
                {DEPLOYMENT_MODELS.map((dep) => (
                  <article
                    key={dep.id}
                    className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-primary">{dep.code}</span>
                      <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
                        {dep.icon}
                      </span>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface">{dep.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">{dep.summary}</p>
                    <ul className="pt-gutter-xs border-t border-outline-variant flex flex-col gap-1 font-mono text-mono-sm text-on-surface">
                      {dep.highlights.map((h) => (
                        <li key={h}>· {h}</li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              <div className="border border-outline-variant rounded-xl bg-surface-container-lowest grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-outline-variant">
                {IAM_DIRECTORY_PROVIDERS.map((iam) => (
                  <div
                    key={iam.title}
                    className="p-gutter-lg flex flex-col justify-between gap-2"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-mono-sm text-tertiary">{iam.code}</span>
                      <h4 className="font-headline text-title-md text-on-surface">{iam.title}</h4>
                      <p className="font-body text-body-md text-on-surface-variant">{iam.detail}</p>
                    </div>
                    <span className="font-mono text-mono-sm text-primary pt-2 border-t border-outline-variant">
                      {iam.protocol}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'verticals' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-lg">
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-7 relative min-h-56 lg:min-h-64 overflow-hidden">
                  <ResilientImage
                    src={IMAGES.factoryTurnstile}
                    alt="Modern industrial plant lobby with SAVIOR stainless turnstiles and biometric terminals"
                    fallbackTitle="Pan-India Factory Deployments"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="lg:col-span-5 p-gutter-xl flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-mono-sm text-tertiary">
                      30,000+ Production Installations
                    </span>
                    <h3 className="font-headline text-headline-sm text-on-surface">
                      Field-Proven Across Automotive Lines, Mines &amp; Clean Rooms
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                      Direct factory turnstile integration, harsh-climate IP65 enclosures, and 50+
                      Pan-India service hubs keep critical facilities synchronized 24/7.
                    </p>
                  </div>
                  <Link
                    to="/solutions-case-studies"
                    className="font-label text-label-md text-primary hover:underline pt-gutter-sm border-t border-outline-variant"
                  >
                    Read Sector Case Studies →
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
                {[
                  {
                    kicker: 'Automotive & Manufacturing',
                    title: 'High-Throughput Plant & Shift Control',
                    desc: 'Handle 3-shift factory handovers with ruggedized readers, CLMS blacklisted contractor detection, and canteen integration.',
                  },
                  {
                    kicker: 'Mines, Cement & Heavy Industry',
                    title: 'Zero-Trust Remote Site Telemetry',
                    desc: 'mTLS-authenticated LAN + Wi-Fi & GPRS readers keep remote plants synced with Trusight BI and corporate HR.',
                  },
                  {
                    kicker: 'Textiles, Chemicals & Pharma',
                    title: 'Contactless Clean-Zone Access',
                    desc: 'FT-1xxx/FT2xx/FT3xx Face + Smart Card verification prevents contamination even with respirator masks and spectacles.',
                  },
                  {
                    kicker: 'Corporates, Campuses & Institutions',
                    title: 'Unified Campus, Student & Payroll Suite',
                    desc: 'Combine Student Attendance Monitoring, visitor desk, SAVIOR Copilot mobile HRMS, and automated statutory payroll.',
                  },
                ].map((vert) => (
                  <article
                    key={vert.title}
                    className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-sm"
                  >
                    <span className="font-label text-label-md text-primary">{vert.kicker}</span>
                    <h3 className="font-headline text-title-lg text-on-surface">{vert.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">{vert.desc}</p>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Dark Obsidian Zero-Trust Showcase: Flat Single-Elevation Surfaces with Hairline Dividers */}
      <section
        id="copilot-trusight"
        className="bg-inverse-surface text-inverse-on-surface border-y border-white/10 py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="font-mono text-mono-sm text-inverse-primary tracking-wide">
                02 · Mobile Workforce &amp; Zero-Trust Intelligence
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-white text-balance">
                SAVIOR Copilot for HRMS &amp; Trusight BI
              </h2>
              <p className="font-body text-body-lg text-inverse-on-surface/80 text-pretty">
                Full Zero-Trust DPDP compliance across every endpoint—connecting native iOS &amp;
                Android workforce self-service with hardware-rooted forensic analytics.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                quickAskAi(
                  'Explain SAVIOR Copilot for HRMS Mobile App and Trusight BI Zero-Trust Architecture',
                  'demo'
                )
              }
              className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors shrink-0 self-start md:self-auto whitespace-nowrap"
            >
              Book Mobile &amp; BI Demo
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
            {/* Left Single-Elevation Panel: SAVIOR Copilot Mobile */}
            <article className="lg:col-span-6 bg-white/[0.04] border border-white/12 rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    Mobile App · iOS &amp; Android
                  </span>
                  <h3 className="font-headline text-headline-sm text-white">
                    SAVIOR Copilot for HRMS
                  </h3>
                </div>
                <span className="font-mono text-mono-sm text-inverse-on-surface/75">
                  DPDP Secured
                </span>
              </div>

              <div className="relative h-40 w-full rounded-lg overflow-hidden border border-white/10">
                <ResilientImage
                  src={IMAGES.mobileHrmsWorkspace}
                  alt="SAVIOR Copilot mobile HRMS workstation with RFID smart card and biometric access"
                  fallbackTitle="SAVIOR Mobile HRMS"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 py-2 flex items-center justify-between font-mono text-mono-xs text-white/90">
                  <span>Device-Bound Identity · DESFire + App</span>
                  <span className="text-inverse-primary">Zero-Trust Ready</span>
                </div>
              </div>

              {/* Clean Hairline Underline Tabs (No Nested Rounded Card Box) */}
              <div
                role="tablist"
                aria-label="SAVIOR Copilot Mobile Features"
                className="flex items-center gap-4 border-b border-white/10 overflow-x-auto"
              >
                {[
                  { id: 'gps' as const, label: 'GPS Fencing' },
                  { id: 'tablet' as const, label: 'Mobile & Tablet Face' },
                  { id: 'leaves' as const, label: 'Leaves' },
                  { id: 'payslip' as const, label: 'Payslips' },
                  { id: 'attendance' as const, label: 'Attendance' },
                ].map((tab) => {
                  const active = mobileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMobileTab(tab.id)}
                      className={`pb-2.5 font-label text-label-md whitespace-nowrap border-b-2 transition-colors ${
                        active
                          ? 'border-inverse-primary text-inverse-primary'
                          : 'border-transparent text-inverse-on-surface/70 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 flex flex-col justify-between gap-gutter-lg py-2">
                {mobileTab === 'gps' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-mono-sm text-inverse-primary tabular-nums">
                          Geofence Radius: 50m Locked
                        </span>
                        <h4 className="font-headline text-title-lg text-white">
                          GPS Fencing Attendance
                        </h4>
                        <p className="font-body text-body-md text-inverse-on-surface/80 leading-relaxed">
                          Verified coordinates at Okhla Works Gate 2 with device-bound cryptographic
                          attestation and mock-GPS rejection.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md shrink-0"
                        aria-hidden="true"
                      >
                        my_location
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-gutter-md border-t border-white/10">
                      <span className="font-mono text-mono-sm text-inverse-on-surface/80 tabular-nums">
                        {gpsPunched
                          ? 'Punch Logged · UUID 9f41-8a2c'
                          : '28.5355° N, 77.2732° E · Ready'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setGpsPunched((p) => !p)}
                        className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap"
                      >
                        {gpsPunched ? 'Reset Punch Preview' : 'Test GPS Punch-In'}
                      </button>
                    </div>
                  </>
                )}

                {mobileTab === 'tablet' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          Mobile Selfie Liveness + Tablet 1:N Kiosk
                        </span>
                        <h4 className="font-headline text-title-lg text-white">
                          Mobile &amp; Tablet-Based Face Attendance
                        </h4>
                        <p className="font-body text-body-md text-inverse-on-surface/80 leading-relaxed">
                          Capture touchless AI face punches from employee smartphones or dedicated
                          kiosk tablets across construction sites, lobbies, branches, and buses with
                          offline encrypted sync.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md shrink-0"
                        aria-hidden="true"
                      >
                        tablet_android
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-gutter-md border-t border-white/10 font-mono text-mono-sm text-inverse-on-surface/80 tabular-nums">
                      <span>Anti-Spoof Liveness · Kiosk &amp; BYOD</span>
                      <span className="text-inverse-primary">Zero Hardware Lock</span>
                    </div>
                  </>
                )}

                {mobileTab === 'leaves' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          Real-Time Workflow
                        </span>
                        <h4 className="font-headline text-title-lg text-white">
                          Leave Requests &amp; Approvals
                        </h4>
                        <p className="font-body text-body-md text-inverse-on-surface/80 leading-relaxed">
                          Instant CL/PL/SL balance validation, multi-tier shift supervisor sign-off,
                          and automatic Time Office roster sync.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md shrink-0"
                        aria-hidden="true"
                      >
                        event_available
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-gutter-md border-t border-white/10">
                      <span className="font-mono text-mono-sm text-inverse-on-surface/80">
                        {leaveApproved
                          ? 'Approved · Roster & Payroll Updated'
                          : 'Earned Leave (2 Days) · Pending Sign-Off'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLeaveApproved((v) => !v)}
                        className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap"
                      >
                        {leaveApproved ? 'Undo Approval' : 'Approve Request'}
                      </button>
                    </div>
                  </>
                )}

                {mobileTab === 'payslip' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          DPDP Encrypted PDF
                        </span>
                        <h4 className="font-headline text-title-lg text-white">
                          Instant Payslip Download
                        </h4>
                        <p className="font-body text-body-md text-inverse-on-surface/80 leading-relaxed">
                          Employees view and download monthly salary slips with transparent PF, ESI,
                          TDS, and overtime calculations on iOS &amp; Android.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md shrink-0"
                        aria-hidden="true"
                      >
                        receipt_long
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-gutter-md border-t border-white/10 font-mono text-mono-sm text-inverse-on-surface/80 tabular-nums">
                      <span>Cycle: Nov 2026 · PF/ESI Verified</span>
                      <span className="text-inverse-primary">PDF · UUID Audited</span>
                    </div>
                  </>
                )}

                {mobileTab === 'attendance' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          Live Punch Timeline (iOS &amp; Android)
                        </span>
                        <h4 className="font-headline text-title-lg text-white">
                          Unified Attendance View
                        </h4>
                        <p className="font-body text-body-md text-inverse-on-surface/80 leading-relaxed">
                          Track biometric reader punches alongside mobile geofenced check-ins,
                          shift rosters, and regularisation in one view.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md shrink-0"
                        aria-hidden="true"
                      >
                        fact_check
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-gutter-md border-t border-white/10 font-mono text-mono-sm text-inverse-on-surface/80 tabular-nums">
                      <span>In: 08:57 AM (FT3xx) · Shift A</span>
                      <span className="text-inverse-primary">Synced &lt; 1s</span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-body-md text-inverse-on-surface/70">
                <span>Native iOS &amp; Android Self-Service</span>
                <span className="font-mono text-mono-sm text-inverse-primary">
                  GPS · Leaves · Payslips · Attendance
                </span>
              </div>
            </article>

            {/* Right Single-Elevation Panel: Trusight BI & Defense-Grade ZTA */}
            <article className="lg:col-span-6 bg-white/[0.04] border border-white/12 rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    Zero-Trust Architecture · DPDP Compliant
                  </span>
                  <h3 className="font-headline text-headline-sm text-white">
                    Trusight BI &amp; Defense-Grade Security
                  </h3>
                </div>
                <span className="font-mono text-mono-sm text-inverse-on-surface/75">
                  NIST 805 ZTA
                </span>
              </div>

              {/* Clean Segmented Pillar Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 border border-white/12 rounded-lg overflow-hidden divide-y sm:divide-y-0">
                {ZTA_SECURITY_PILLARS.map((pillar, idx) => {
                  const active = selectedPillar === idx;
                  return (
                    <button
                      key={pillar.code}
                      type="button"
                      onClick={() => setSelectedPillar(idx)}
                      className={`text-left px-4 py-3 transition-colors flex flex-col gap-0.5 border-white/10 ${
                        idx % 2 === 0 ? 'sm:border-r' : ''
                      } ${idx < 2 ? 'sm:border-b' : ''} ${
                        active
                          ? 'bg-primary/30 text-white'
                          : 'bg-transparent hover:bg-white/[0.04] text-inverse-on-surface/85'
                      }`}
                    >
                      <span className="font-mono text-mono-sm text-inverse-primary">
                        {pillar.code}
                      </span>
                      <span className="font-headline text-title-md">{pillar.title}</span>
                    </button>
                  );
                })}
              </div>

              {/* Specification Narrative Separated by Whitespace & Hairline */}
              <div className="flex-1 flex flex-col justify-between gap-gutter-md pt-2">
                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    {ZTA_SECURITY_PILLARS[selectedPillar].code} Specification
                  </span>
                  <p className="font-body text-body-md text-inverse-on-surface/85 leading-relaxed">
                    {ZTA_SECURITY_PILLARS[selectedPillar].detail}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-md border-t border-white/10">
                  <span className="font-mono text-mono-sm text-inverse-on-surface/70">
                    Time Office · AERM · CLMS · Payroll · Trusight BI · Visitor
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        `Explain ${ZTA_SECURITY_PILLARS[selectedPillar].title} in Trusight BI and SAVIOR ZTA suite`,
                        'recommend'
                      )
                    }
                    className="font-label text-label-md text-inverse-primary hover:underline shrink-0 whitespace-nowrap"
                  >
                    Ask AI Details →
                  </button>
                </div>
              </div>
            </article>
          </div>

          {/* Enterprise Deployment (SaaS / On-Premises) & Hairline-Divided IAM Grid */}
          <div className="bg-white/[0.04] border border-white/12 rounded-xl p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-5 flex flex-col gap-2">
              <span className="font-mono text-mono-sm text-inverse-primary">
                SaaS &amp; On-Premises · Directory Federation
              </span>
              <h3 className="font-headline text-headline-sm text-white text-balance">
                Deploy Your Way: Cloud SaaS or Sovereign On-Premises
              </h3>
              <p className="font-body text-body-md text-inverse-on-surface/80 text-pretty leading-relaxed">
                100% developed by STJ Electronics (zero outsourcing). Both hardware firmware and all
                eight applications run identically on TLS 1.2 / 1.3 with Post-Quantum Cryptography
                and enterprise directory federation.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 border border-white/12 rounded-lg overflow-hidden divide-y sm:divide-y-0">
              {IAM_DIRECTORY_PROVIDERS.map((iam, idx) => (
                <div
                  key={iam.title}
                  className={`p-gutter-md flex flex-col justify-between gap-2 border-white/10 ${
                    idx % 2 === 0 ? 'sm:border-r' : ''
                  } ${idx < 2 ? 'sm:border-b' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-md text-white">{iam.title}</span>
                    <span className="font-mono text-mono-sm text-inverse-primary shrink-0">
                      {iam.protocol}
                    </span>
                  </div>
                  <span className="font-body text-body-md text-inverse-on-surface/75">
                    {iam.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Finance-Grade API 3.0 & SIEM Gateway (Single-Elevation + Copy Action) */}
          <div
            id="api-3-integration"
            className="bg-white/[0.04] border border-white/12 rounded-xl p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch"
          >
            <div className="lg:col-span-5 flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-mono-sm text-inverse-primary">
                  Finance-Grade API 3.0 · SIEM Logging · TLS 1.3 + PQC
                </span>
                <h3 className="font-headline text-headline-sm text-white text-balance">
                  Third-Party ERP &amp; SIEM Logging API Gateway
                </h3>
                <p className="font-body text-body-md text-inverse-on-surface/80 text-pretty leading-relaxed">
                  Integrate SAP, Oracle, Workday, banking payroll, and enterprise SIEM tools (Splunk,
                  Microsoft Sentinel, IBM QRadar, Wazuh) via Finance-Grade API 3.0 endpoints over
                  TLS 1.2/1.3 with PQC cryptography.
                </p>
              </div>

              <div className="flex flex-col border border-white/12 rounded-lg overflow-hidden divide-y divide-white/10">
                {FINANCE_GRADE_APIS.map((api, idx) => {
                  const active = selectedApiIdx === idx;
                  return (
                    <button
                      key={api.id}
                      type="button"
                      onClick={() => setSelectedApiIdx(idx)}
                      className={`text-left px-4 py-3 transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-primary/30 text-white'
                          : 'bg-transparent text-inverse-on-surface/80 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="font-mono text-mono-sm truncate">
                        {api.method} {api.path}
                      </span>
                      <span className="font-label text-label-sm shrink-0 text-inverse-primary">
                        API 3.0
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7 lg:pl-gutter-xl lg:border-l lg:border-white/12 flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    {FINANCE_GRADE_APIS[selectedApiIdx].standard}
                  </span>
                  <span className="font-mono text-mono-sm text-inverse-on-surface/75">
                    {FINANCE_GRADE_APIS[selectedApiIdx].transport}
                  </span>
                </div>
                <h4 className="font-headline text-title-lg text-white">
                  {FINANCE_GRADE_APIS[selectedApiIdx].title}
                </h4>
                <p className="font-body text-body-md text-inverse-on-surface/80 leading-relaxed">
                  {FINANCE_GRADE_APIS[selectedApiIdx].summary}
                </p>
              </div>

              <div className="border-y border-white/12 py-gutter-md flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-inverse-on-surface/65">
                    Signed JSON Payload Sample
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPayload}
                    className="inline-flex items-center gap-1.5 font-label text-label-sm text-inverse-primary hover:underline whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      {copiedApi ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedApi ? 'Copied Payload' : 'Copy JSON'}</span>
                  </button>
                </div>
                <div className="bg-black/45 rounded-md p-gutter-md font-mono text-mono-sm text-inverse-primary overflow-x-auto">
                  <code>{FINANCE_GRADE_APIS[selectedApiIdx].samplePayload}</code>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-inverse-on-surface/70">
                  Zero Third-Party Code · Built by STJ Electronics
                </span>
                <button
                  type="button"
                  onClick={() =>
                    quickAskAi(
                      `Provide Finance-Grade API 3.0 specs for ${FINANCE_GRADE_APIS[selectedApiIdx].path} running on TLS 1.2/1.3 with Post-Quantum Cryptography`,
                      'recommend'
                    )
                  }
                  className="font-label text-label-md text-inverse-primary hover:underline shrink-0 whitespace-nowrap"
                >
                  Ask AI for API 3.0 Spec →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Proven Impact & Enterprise Clientele + Future Technology Roadmap */}
      <section
        id="future-roadmap"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-mono text-mono-sm text-primary">
              03 · Proven Impact &amp; Forward Engineering
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Trusted Across 30,000+ Active Sites &amp; 2026–2028 R&amp;D Horizons
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Built for continuous automotive lines, remote mining camps, clean-room pharma plants,
              and corporate campuses—with forward R&amp;D keeping your hardware future-proof.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md shrink-0">
            <Link
              to="/solutions-case-studies"
              className="font-label text-label-lg text-primary hover:underline whitespace-nowrap"
            >
              Case Studies →
            </Link>
            <Link
              to="/clients-solutions"
              className="font-label text-label-lg text-primary hover:underline whitespace-nowrap"
            >
              15,000+ Clients →
            </Link>
          </div>
        </div>

        {/* Flagship Case Benchmarks */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
          <article className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-primary">
                Automotive OEM &amp; Tier-1 Manufacturing
              </span>
              <h3 className="font-headline text-headline-sm text-on-surface">
                18,000+ Workers Unified on Single-Window Time Office &amp; CLMS
              </h3>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Replaced disparate legacy clocks across multi-shift assembly plants with SAVIOR
                FT-1xxx/FT2xx face readers, tripods, blacklisted-worker detection in CLMS, and
                real-time ERP Payroll integration.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-gutter-md border-t border-outline-variant tabular-nums">
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary">&lt; 10s</span>
                <span className="font-body text-body-sm text-on-surface-variant">Gate Sync</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary">4 Days → 4 Hr</span>
                <span className="font-body text-body-sm text-on-surface-variant">Payroll Close</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary">99.94%</span>
                <span className="font-body text-body-sm text-on-surface-variant">Fleet Uptime</span>
              </div>
            </div>
          </article>

          <article className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-tertiary">
                Mines, Cement &amp; Critical Infrastructure
              </span>
              <h3 className="font-headline text-headline-sm text-on-surface">
                Zero-Trust IP65 Field Readers Operating in Harsh Plant Climates
              </h3>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Deployed SAVIOR Industrial MB/MX metallic terminals with internal battery backup,
                bilingual voice prompts, and mTLS Wi-Fi/GPRS failover across remote smelting and
                railway transit hubs.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-gutter-md border-t border-outline-variant tabular-nums">
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-tertiary">IP65</span>
                <span className="font-body text-body-sm text-on-surface-variant">Dust &amp; Water</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-tertiary">0</span>
                <span className="font-body text-body-sm text-on-surface-variant">Ghost Punches</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-tertiary">50+ Hubs</span>
                <span className="font-body text-body-sm text-on-surface-variant">Direct STJ AMC</span>
              </div>
            </div>
          </article>
        </div>

        {/* R&D Roadmap Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {FUTURE_ROADMAP.map((item) => (
            <article
              key={item.horizon}
              className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      item.tertiary ? 'text-tertiary' : 'text-primary'
                    }`}
                  >
                    {item.horizon} · {item.code}
                  </span>
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      item.tertiary ? 'text-tertiary' : 'text-primary'
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">{item.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  {item.desc}
                </p>
              </div>
              <ul className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-1.5 font-mono text-mono-sm text-on-surface">
                {item.deliverables.map((del) => (
                  <li key={del}>· {del}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Full CRM Enquiry Section */}
      <section
        id="crm-enquiry"
        className="bg-surface-container-low border-y border-outline-variant py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Column: Direct Engineering & HQ Info */}
          <div id="solutions-band" className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-mono-sm text-primary">
                04 · Enterprise CRM Enquiry &amp; Sizing
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                Connect Directly with SAVIOR Engineers
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                Submit your site requirements for a tailored ZTA hardware + software quote, live
                Trusight BI demo, or AMC renewal directly from STJ Electronics.
              </p>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col divide-y divide-outline-variant">
              <div className="flex items-start gap-gutter-md pb-gutter-md">
                <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                  location_on
                </span>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-lg text-on-surface">
                    STJ Electronics Pvt. Ltd. (HQ &amp; Works)
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    X-51, Okhla Industrial Area Phase-2, New Delhi - 110020, India
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-gutter-md py-gutter-md">
                <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                  call
                </span>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-lg text-on-surface">
                    Sales &amp; Customer Support Desk
                  </span>
                  <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                    +91 11 4981 6000 · +91 11 6564 6000
                  </span>
                  <span className="font-mono text-mono-sm text-primary">
                    sales@saviorstj.com · support@saviorstj.com
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-gutter-md pt-gutter-md">
                <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                  schedule
                </span>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-lg text-on-surface">Business Hours</span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    09:00 am – 05:00 pm (Monday to Saturday)
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-secondary-container text-on-secondary-container rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-lg">Need guided stack sizing?</span>
                <span className="font-body text-body-md">
                  Use SAVIOR AI or our Zero-Trust Self-Assessment wizard.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to="/self-assessment"
                  className="px-3.5 py-2 rounded-lg border border-primary/40 text-primary font-label text-label-md hover:bg-primary/10 transition-colors whitespace-nowrap"
                >
                  Sizing Wizard
                </Link>
                <button
                  type="button"
                  onClick={() => openAiDrawer('recommend')}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap"
                >
                  Auto-Fill with AI
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Full CRM Enquiry Form with Validation & Copy Reference ID */}
          <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl">
            {submittedTicket ? (
              <div
                id="crm-success-banner"
                className="p-gutter-lg rounded-lg bg-secondary-container text-on-secondary-container border border-primary flex flex-col gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined text-primary text-title-lg mt-0.5" aria-hidden="true">
                    check_circle
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-title-md">Enquiry Logged in SAVIOR CRM</span>
                    <span className="font-body text-body-md">{submittedTicket.summary}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-gutter-sm border-t border-primary/20">
                  <button
                    type="button"
                    onClick={handleCopyTicket}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-primary/40 text-primary font-label text-label-md hover:bg-primary/10 transition-colors whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {copiedTicket ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedTicket ? 'Copied Reference' : `Copy ${submittedTicket.id}`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetCrmForm}
                    className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
                  >
                    Submit Another Enquiry →
                  </button>
                </div>
              </div>
            ) : (
              <form
                id="crm-form"
                onSubmit={handleCrmSubmit}
                className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
              >
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Full Name *</span>
                  <input
                    id="crm-name"
                    required
                    type="text"
                    value={crmName}
                    onChange={(e) => setCrmName(e.target.value)}
                    placeholder="e.g., Rajesh Kulkarni"
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Work Email *</span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md"
                      aria-hidden="true"
                    >
                      mail
                    </span>
                    <input
                      id="crm-email"
                      required
                      type="email"
                      inputMode="email"
                      aria-invalid={Boolean(crmErrors.email)}
                      value={crmEmail}
                      onChange={(e) => {
                        setCrmEmail(e.target.value);
                        if (crmErrors.email) setCrmErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      placeholder="hr.lead@enterprise.in"
                      className={`w-full rounded-lg border bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-1 ${
                        crmErrors.email
                          ? 'border-error focus:border-error focus:ring-error'
                          : 'border-outline-variant focus:border-primary focus:ring-primary'
                      }`}
                    />
                  </div>
                  {crmErrors.email && (
                    <span role="alert" className="font-body text-label-sm text-error">
                      {crmErrors.email}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Phone / WhatsApp *
                  </span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3 text-on-surface-variant text-title-md"
                      aria-hidden="true"
                    >
                      phone
                    </span>
                    <input
                      id="crm-phone"
                      required
                      type="tel"
                      inputMode="tel"
                      aria-invalid={Boolean(crmErrors.phone)}
                      value={crmPhone}
                      onChange={(e) => {
                        setCrmPhone(e.target.value);
                        if (crmErrors.phone) setCrmErrors((prev) => ({ ...prev, phone: undefined }));
                      }}
                      placeholder="+91 98100 00000"
                      className={`w-full rounded-lg border bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:ring-1 ${
                        crmErrors.phone
                          ? 'border-error focus:border-error focus:ring-error'
                          : 'border-outline-variant focus:border-primary focus:ring-primary'
                      }`}
                    />
                  </div>
                  {crmErrors.phone && (
                    <span role="alert" className="font-body text-label-sm text-error">
                      {crmErrors.phone}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Company &amp; City *
                  </span>
                  <input
                    id="crm-company"
                    required
                    type="text"
                    value={crmCompany}
                    onChange={(e) => setCrmCompany(e.target.value)}
                    placeholder="e.g., Apex Auto Components, Pune"
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Industry Vertical
                  </span>
                  <select
                    id="crm-industry"
                    value={crmIndustry}
                    onChange={(e) => setCrmIndustry(e.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option value="Automotive & Manufacturing">Automotive &amp; Manufacturing</option>
                    <option value="Mines, Ores & Cement">Mines, Ores &amp; Cement</option>
                    <option value="Textiles & Chemicals">Textiles &amp; Chemicals</option>
                    <option value="Corporate & IT Campus">Corporate &amp; IT Campus</option>
                    <option value="Institutions & Hospitality">Institutions &amp; Hospitality</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Workforce Size / Sites
                  </span>
                  <select
                    id="crm-headcount"
                    value={crmHeadcount}
                    onChange={(e) => setCrmHeadcount(e.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option value="Under 250 employees (1 site)">Under 250 employees (1 site)</option>
                    <option value="250 - 1,000 employees">250 – 1,000 employees</option>
                    <option value="1,000 - 5,000 employees (Multi-site)">
                      1,000 – 5,000 employees (Multi-site)
                    </option>
                    <option value="5,000+ Enterprise Rollout">5,000+ Enterprise Rollout</option>
                  </select>
                </label>

                <label className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Software Deployment &amp; Identity Directory
                  </span>
                  <select
                    id="crm-deployment"
                    value={crmDeployment}
                    onChange={(e) => setCrmDeployment(e.target.value)}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option value="Enterprise SaaS · Cloud Directory / OIDC">
                      Enterprise SaaS · Cloud Directory (Entra ID / Okta / Google)
                    </option>
                    <option value="On-Premises · Microsoft Active Directory (AD)">
                      On-Premises Server · Microsoft Active Directory (AD / LDAPS)
                    </option>
                    <option value="On-Premises · OpenLDAP / Local IAM">
                      On-Premises Server · OpenLDAP or Native Local IAM
                    </option>
                    <option value="Air-Gapped Sovereign Factory LAN">
                      Air-Gapped Sovereign Plant LAN (Local IAM)
                    </option>
                  </select>
                </label>

                <div className="sm:col-span-2 rounded-lg border border-primary/25 bg-surface-container-low px-gutter-md py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-mono-xs text-primary">
                      LIVE DEPLOYMENT ESTIMATE
                    </span>
                    <span className="font-label text-label-md text-on-surface tabular-nums">
                      {getSizingEstimate(crmHeadcount).terminals}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-on-surface-variant">
                    {getSizingEstimate(crmHeadcount).stack}
                  </span>
                </div>

                {quoteBasket.length > 0 && (
                  <div className="sm:col-span-2 rounded-lg border border-outline-variant bg-surface-container-low px-gutter-md py-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-xs text-primary">
                        SELECTED FROM CATALOG ({quoteBasket.length})
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant">
                        Included automatically in your enquiry
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {quoteBasket.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleBasketItem(item)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-primary/40 bg-secondary-container/50 text-primary font-label text-label-sm hover:bg-error-container hover:text-error hover:border-error/40 transition-colors"
                          title="Click to remove from quote"
                        >
                          <span>{item}</span>
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            close
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2 flex flex-col gap-gutter-sm pt-1">
                  <span className="font-label text-label-md text-on-surface">
                    Modules &amp; Hardware Needed
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CRM_MODULES.map((mod) => {
                      const checked =
                        selectedModules.includes(mod.value) || quoteBasket.includes(mod.value);
                      return (
                        <label
                          key={mod.value}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                            checked
                              ? 'border-primary bg-secondary-container/45 text-primary'
                              : 'border-outline-variant bg-surface-container-low hover:border-primary/60 text-on-surface'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              if (quoteBasket.includes(mod.value)) {
                                toggleBasketItem(mod.value);
                              } else {
                                toggleModule(mod.value);
                              }
                            }}
                            className="rounded border-outline text-primary focus:ring-primary"
                          />
                          <span className="font-body text-body-md">{mod.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <label className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Project Notes &amp; Site Requirements
                  </span>
                  <textarea
                    id="crm-notes"
                    rows={3}
                    value={crmNotes}
                    onChange={(e) => setCrmNotes(e.target.value)}
                    placeholder="Tell us about number of gates, LAN vs Wi-Fi requirements, Trusight BI, or mobile HRMS rollout..."
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-gutter-md pt-2">
                  <span className="font-body text-label-sm text-on-surface-variant">
                    Response within 4 business hours from your nearest SAVIOR hub.
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    <span>{submitting ? 'Submitting...' : 'Submit CRM Enquiry'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Company Heritage, Governance, Portals Strip & Unboxed Architectural Client Ledger */}
      <section
        id="governance"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-mono text-mono-sm text-primary">
              05 · Leadership, Governance &amp; Enterprise Portals
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Four Decades of Indigenous Engineering &amp; Direct Accountability
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Certified under ISO 9001:2015, ISO 20000:2011, and ISO 27001:2013 with CRISIL SE1A
              rating, zero outsourcing, and guided facility visits at our New Delhi headquarters.
            </p>
          </div>
          <Link
            to="/about-us"
            className="font-label text-label-lg text-primary hover:underline shrink-0 whitespace-nowrap"
          >
            About STJ Electronics →
          </Link>
        </div>

        {/* 3 Single-Elevation Governance Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-primary">Office of the Directors</span>
              <h3 className="font-headline text-title-lg text-on-surface">
                Director&apos;s Message
              </h3>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                &ldquo;True enterprise trust comes from owning every schematic, every line of ZTA
                firmware, and every direct support call across India.&rdquo;
              </p>
            </div>
            <Link
              to="/about-us#director-message"
              className="font-label text-label-md text-primary hover:underline pt-gutter-sm border-t border-outline-variant"
            >
              Read Full Director&apos;s Message →
            </Link>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-tertiary">Okhla HQ &amp; R&amp;D Tour</span>
              <h3 className="font-headline text-title-lg text-on-surface">
                Schedule a Company Visit
              </h3>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Tour our Okhla Phase-2 manufacturing floor, hardware root provisioning lab, and live
                Trusight BI ZTA showcase in New Delhi.
              </p>
            </div>
            <Link
              to="/about-us#company-visit"
              className="font-label text-label-md text-primary hover:underline pt-gutter-sm border-t border-outline-variant"
            >
              Book Guided Facility Visit →
            </Link>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-primary">
                DPDP · ISO 27001 · Ethics
              </span>
              <h3 className="font-headline text-title-lg text-on-surface">Company Policies</h3>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Review our DPDP biometric data privacy policy, ISO 27001:2013 Zero-Trust charter,
                ISO 9001:2015 manufacturing standards, and corporate ethics rules.
              </p>
            </div>
            <Link
              to="/about-us#company-policy"
              className="font-label text-label-md text-primary hover:underline pt-gutter-sm border-t border-outline-variant"
            >
              View Corporate Policies →
            </Link>
          </article>
        </div>

        {/* Unified Enterprise Portals Access Strip (Hairline-Divided Bar) */}
        <div className="border border-outline-variant rounded-xl bg-surface-container-lowest overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant">
          <Link
            to="/employee-zone"
            className="p-gutter-lg flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">Employee Zone</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Team media, demos &amp; HR desk
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg shrink-0" aria-hidden="true">
              photo_library
            </span>
          </Link>

          <Link
            to="/visitor-pass"
            className="p-gutter-lg flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">Visitor Gate Pass</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Digital QR visitor onboarding
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg shrink-0" aria-hidden="true">
              qr_code_2
            </span>
          </Link>

          <Link
            to="/recruitment-portal"
            className="p-gutter-lg flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">Candidate Portal</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Onboarding &amp; careers at STJ
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg shrink-0" aria-hidden="true">
              badge
            </span>
          </Link>

          <Link
            to="/amc-support-portal"
            className="p-gutter-lg flex items-center justify-between gap-3 hover:bg-surface-container-low transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">50+ AMC Hubs</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Pan-India hardware &amp; SLA desk
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg shrink-0" aria-hidden="true">
              support_agent
            </span>
          </Link>
        </div>

        {/* Unboxed Architectural Enterprise Client Wall */}
        <div className="pt-gutter-md flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-sm text-on-surface-variant">
              Trusted by 15,000+ Enterprise Organizations &amp; Flagship Groups
            </span>
            <Link
              to="/clients-solutions"
              className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
            >
              View Full Client Directory →
            </Link>
          </div>
          <div className="border border-outline-variant rounded-xl overflow-hidden bg-outline-variant/60 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[1px]">
            {ENTERPRISE_CLIENT_NAMES.map((client) => (
              <div
                key={client}
                className="bg-surface-container-lowest px-4 py-3.5 flex items-center justify-center text-center"
              >
                <span className="font-label text-label-sm text-on-surface">{client}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
