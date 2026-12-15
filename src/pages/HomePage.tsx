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
type MobileTab = 'gps' | 'leaves' | 'payslip' | 'attendance';

const CRM_MODULES = [
  { value: 'Face + Smart Card Readers', label: 'Face + Smart Card' },
  { value: 'Fingerprint / Smart Card Readers', label: 'Fingerprint / Smart Card' },
  { value: 'SAVIOR Industrial Reader (MB / MX)', label: 'Industrial Reader' },
  { value: 'SAVIOR Copilot for HRMS (Mobile)', label: 'Mobile HRMS Copilot' },
  { value: 'Trusight BI (DPDP Zero-Trust)', label: 'Trusight BI (ZTA)' },
  { value: 'Full ZT-Standard Suite (8 Apps)', label: 'Full ZTA 8-App Suite' },
  { value: 'API 3.0 & SIEM Logging', label: 'API 3.0 & SIEM Logging' },
  { value: 'AMC & Reader Support', label: 'AMC & Support' },
];

export function HomePage() {
  const { quickAskAi, openAiDrawer, crmPrefillNotes, setCrmPrefillNotes } = useSavior();
  const [heroPrompt, setHeroPrompt] = useState('');
  const [activeTab, setActiveTab] = useState<SuiteTab>('hardware');
  const [mobileTab, setMobileTab] = useState<MobileTab>('gps');
  const [leaveApproved, setLeaveApproved] = useState(false);
  const [gpsPunched, setGpsPunched] = useState(false);
  const [selectedPillar, setSelectedPillar] = useState(0);
  const [selectedApiIdx, setSelectedApiIdx] = useState(0);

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
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<string | null>(null);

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

  const toggleModule = (val: string) => {
    setSelectedModules((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleCrmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
          modules: selectedModules,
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
      setSubmittedTicket(
        `Reference #${ticketId} created for ${crmName.trim()} (${crmCompany.trim()}). A SAVIOR engineer will reach out within 4 business hours.`
      );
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
    setSubmittedTicket(null);
  };

  return (
    <>
      {/* Split Architectural Hero */}
      <section className="bg-surface-container-lowest border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-page-margin py-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
            {/* Left Column: Clear Value Proposition + Primary Action + Concise AI Bar */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-gutter-lg">
              <div className="flex flex-col gap-gutter-md">
                <p className="font-label text-label-md text-primary">
                  STJ Electronics · Engineered in India since 1984
                </p>

                <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
                  Zero-Trust Biometric Access &amp; AI Workforce Intelligence
                </h1>

                <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
                  Designed and manufactured 100% in-house by STJ Electronics with zero outsourcing—uniting
                  DPDP-compliant biometric readers, Time Office, CLMS, and Payroll under NIST 805
                  Zero-Trust Architecture over TLS 1.3 and PQC.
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
                    className="font-label text-label-lg text-primary hover:underline whitespace-nowrap shrink-0 px-2 py-2"
                  >
                    Explore Readers &amp; Software →
                  </a>
                </div>
              </div>

              {/* Streamlined AI Stack Assistant */}
              <div
                id="ai-copilot-section"
                className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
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
                    className="flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-inverse-surface text-inverse-on-surface font-label text-label-md hover:bg-primary transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Ask Copilot</span>
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-label-sm font-label text-on-surface-variant">
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'Explain SAVIOR Copilot for HRMS Mobile App (GPS fencing, leaves, payslips, attendance view)',
                        'demo'
                      )
                    }
                    className="hover:text-primary transition-colors"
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
                    className="hover:text-primary transition-colors"
                  >
                    Trusight BI &amp; ZTA
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi('Recommend mTLS readers for a 500-worker factory', 'recommend')
                    }
                    className="hover:text-primary transition-colors"
                  >
                    Size 500-Worker Plant
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Dominant Architectural Focal Visual */}
            <div className="lg:col-span-6 flex">
              <div className="relative w-full min-h-72 lg:min-h-full overflow-hidden rounded-xl border border-outline-variant shadow-sm bg-inverse-surface">
                <ResilientImage
                  src={IMAGES.heroTerminal}
                  alt="Modern corporate lobby equipped with SAVIOR facial recognition biometric terminals and access turnstiles"
                  fallbackTitle="SAVIOR Enterprise Access"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-gutter-lg flex flex-col gap-1">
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
            <span className="font-label text-label-md text-tertiary">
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
            <div
              role="tabpanel"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch"
            >
              <article className="h-full bg-surface-container-lowest border border-outline-variant hover:border-primary/60 transition-colors rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
                <ResilientImage
                  src={IMAGES.readerFaceSmartcard}
                  alt="SAVIOR FT-1xxx, FT2xx, and FT3xx Face Recognition and Smart Card Reader"
                  fallbackTitle="FT-1xxx / FT2xx / FT3xx"
                  className="w-full aspect-[4/3] object-cover object-center rounded-lg"
                />
                <header className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 font-mono text-mono-sm text-primary">
                    <span>FT-1xxx / FT2xx / FT3xx</span>
                    <span aria-hidden="true">·</span>
                    <span>LAN / Wi-Fi</span>
                  </div>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    Face + Smart Card Readers
                  </h3>
                </header>
                <p className="font-body text-body-md text-on-surface-variant flex-1">
                  Dual-camera AI anti-spoofing facial terminals accurate in low or bright light—even
                  with respirator masks and spectacles—with 13.56 MHz card reading and ZTA.
                </p>
                <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'Compare FT-1xxx / FT2xx / FT3xx Face + Smart Card reader specs (LAN & LAN + Wi-Fi)',
                        'recommend'
                      )
                    }
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Ask AI for Specs
                  </button>
                  <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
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
                    <span>8xxx / 88xx / 89xx</span>
                    <span aria-hidden="true">·</span>
                    <span>Battery + Wi-Fi</span>
                  </div>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    Smart Card + Fingerprint
                  </h3>
                </header>
                <p className="font-body text-body-md text-on-surface-variant flex-1">
                  DPDP-compliant 1:1 Smart Card and 1:N live-finger verification featuring internal
                  battery backup, USB / GPRS / LAN / Wi-Fi, and Hardware Root of Trust.
                </p>
                <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'Tell me about 8xxx, 88xx, and 89xx DPDP fingerprint readers (LAN vs LAN + Wi-Fi)',
                        'recommend'
                      )
                    }
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Ask AI for Specs
                  </button>
                  <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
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
                    <span>Turnstile</span>
                  </div>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    Smart Card &amp; Turnstile
                  </h3>
                </header>
                <p className="font-body text-body-md text-on-surface-variant flex-1">
                  Non-duplicatable 13.56 MHz Mifare &amp; DESFire smart card readers engineered for
                  high-throughput turnstiles, doors, boom barriers, and canteen POS.
                </p>
                <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'Recommend 7xxx / 78xx / 79xx DPDP-compliant readers (LAN & LAN + Wi-Fi)',
                        'recommend'
                      )
                    }
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Ask AI for Specs
                  </button>
                  <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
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
                    <span>Industrial</span>
                  </div>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    SAVIOR Industrial Reader
                  </h3>
                </header>
                <p className="font-body text-body-md text-on-surface-variant flex-1">
                  Rugged IP65 metallic casing (500–10,000 users) for factories and mines with
                  battery backup, bilingual voice prompts, pendrive, GPRS, LAN &amp; Wi-Fi.
                </p>
                <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        'Tell me specs for SAVIOR Industrial Reader (MB / MX Series) with LAN / LAN + Wi-Fi and DPDP + ZTA support',
                        'recommend'
                      )
                    }
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Ask AI for Specs
                  </button>
                  <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </footer>
              </article>
            </div>
          )}

          {activeTab === 'software' && (
            <div role="tabpanel" className="flex flex-col gap-gutter-md">
              <div className="bg-surface-container-low border border-outline-variant rounded-xl px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-label-md text-primary">
                  NIST 805 Standard Qualified · Zero-Trust Architecture (ZTA)
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  All 8 Applications · DPDP + TLS 1.2/1.3 + PQC
                </span>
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
                {IAM_DIRECTORY_PROVIDERS.map((iam) => (
                  <article
                    key={iam.title}
                    className="h-full bg-surface-container-low border border-outline-variant rounded-xl p-gutter-md flex flex-col justify-between gap-2"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-mono-sm text-tertiary">{iam.code}</span>
                      <h4 className="font-headline text-title-md text-on-surface">{iam.title}</h4>
                      <p className="font-body text-body-md text-on-surface-variant">{iam.detail}</p>
                    </div>
                    <span className="font-mono text-mono-sm text-primary pt-2 border-t border-outline-variant">
                      {iam.protocol}
                    </span>
                  </article>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'verticals' && (
            <div
              role="tabpanel"
              className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch"
            >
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
          )}
        </div>
      </section>

      {/* Dark Obsidian Zero-Trust Showcase: SAVIOR Copilot for HRMS & Trusight BI */}
      <section
        id="copilot-trusight"
        className="bg-inverse-surface text-inverse-on-surface border-y border-white/10 py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="font-label text-label-md text-inverse-primary">
                02 · Mobile Workforce &amp; Zero-Trust Intelligence
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-balance">
                SAVIOR Copilot for HRMS &amp; Trusight BI
              </h2>
              <p className="font-body text-body-lg text-inverse-on-surface/75 text-pretty">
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
              className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors shrink-0 self-start md:self-auto"
            >
              Book Mobile &amp; BI Demo
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
            {/* Left Bento Card: SAVIOR Copilot for HRMS — Mobile App (iOS & Android) */}
            <article className="lg:col-span-6 bg-white/5 border border-white/15 rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    Mobile App · iOS &amp; Android
                  </span>
                  <h3 className="font-headline text-headline-sm">SAVIOR Copilot for HRMS</h3>
                </div>
                <span className="font-mono text-mono-sm text-inverse-on-surface/70">
                  DPDP Secured
                </span>
              </div>

              <div
                role="tablist"
                aria-label="SAVIOR Copilot Mobile Features"
                className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-black/30 border border-white/10 rounded-lg"
              >
                {[
                  { id: 'gps' as const, label: 'GPS Fencing' },
                  { id: 'leaves' as const, label: 'Leaves' },
                  { id: 'payslip' as const, label: 'Payslips' },
                  { id: 'attendance' as const, label: 'Attendance' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={mobileTab === tab.id}
                    onClick={() => setMobileTab(tab.id)}
                    className={`px-2 py-2 rounded-md font-label text-label-sm whitespace-nowrap transition-colors ${
                      mobileTab === tab.id
                        ? 'bg-primary text-on-primary'
                        : 'text-inverse-on-surface/75 hover:text-inverse-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 bg-black/30 border border-white/10 rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md">
                {mobileTab === 'gps' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-inverse-primary tabular-nums">
                          Geofence Radius: 50m Locked
                        </span>
                        <h4 className="font-headline text-title-lg">GPS Fencing Attendance</h4>
                        <p className="font-body text-body-md text-inverse-on-surface/75">
                          Verified coordinates at Okhla Works Gate 2 with device-bound cryptographic
                          attestation and mock-GPS rejection.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md"
                        aria-hidden="true"
                      >
                        my_location
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-white/10">
                      <span className="font-mono text-mono-sm text-inverse-on-surface/75 tabular-nums">
                        {gpsPunched
                          ? 'Punch Logged · UUID 9f41-8a2c'
                          : '28.5355° N, 77.2732° E · Ready'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setGpsPunched((p) => !p)}
                        className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                      >
                        {gpsPunched ? 'Reset Punch Preview' : 'Test GPS Punch-In'}
                      </button>
                    </div>
                  </>
                )}

                {mobileTab === 'leaves' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          Real-Time Workflow
                        </span>
                        <h4 className="font-headline text-title-lg">
                          Leave Requests &amp; Approvals
                        </h4>
                        <p className="font-body text-body-md text-inverse-on-surface/75">
                          Instant CL/PL/SL balance validation, multi-tier shift supervisor sign-off,
                          and automatic Time Office roster sync.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md"
                        aria-hidden="true"
                      >
                        event_available
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-white/10">
                      <span className="font-mono text-mono-sm text-inverse-on-surface/75">
                        {leaveApproved
                          ? 'Approved · Roster & Payroll Updated'
                          : 'Earned Leave (2 Days) · Pending Sign-Off'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLeaveApproved((v) => !v)}
                        className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors"
                      >
                        {leaveApproved ? 'Undo Approval' : 'Approve Request'}
                      </button>
                    </div>
                  </>
                )}

                {mobileTab === 'payslip' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          DPDP Encrypted PDF
                        </span>
                        <h4 className="font-headline text-title-lg">Instant Payslip Download</h4>
                        <p className="font-body text-body-md text-inverse-on-surface/75">
                          Employees view and download monthly salary slips with transparent PF, ESI,
                          TDS, and overtime calculations on iOS &amp; Android.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md"
                        aria-hidden="true"
                      >
                        receipt_long
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-gutter-sm border-t border-white/10 font-mono text-mono-sm text-inverse-on-surface/75 tabular-nums">
                      <span>Cycle: Nov 2026 · PF/ESI Verified</span>
                      <span className="text-inverse-primary">PDF · UUID Audited</span>
                    </div>
                  </>
                )}

                {mobileTab === 'attendance' && (
                  <>
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-inverse-primary">
                          Live Punch Timeline (iOS &amp; Android)
                        </span>
                        <h4 className="font-headline text-title-lg">Unified Attendance View</h4>
                        <p className="font-body text-body-md text-inverse-on-surface/75">
                          Track biometric reader punches alongside mobile geofenced check-ins,
                          shift rosters, and regularisation in one view.
                        </p>
                      </div>
                      <span
                        className="material-symbols-outlined text-inverse-primary text-headline-md"
                        aria-hidden="true"
                      >
                        fact_check
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-gutter-sm border-t border-white/10 font-mono text-mono-sm text-inverse-on-surface/75 tabular-nums">
                      <span>In: 08:57 AM (FT3xx) · Shift A</span>
                      <span className="text-inverse-primary">Synced &lt; 1s</span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-body-md text-inverse-on-surface/70">
                <span>Native iOS &amp; Android Self-Service</span>
                <span className="font-mono text-mono-sm text-inverse-primary">
                  GPS · Leaves · Payslips · Attendance
                </span>
              </div>
            </article>

            {/* Right Bento Card: Trusight BI & Defense-Grade Zero-Trust Architecture */}
            <article className="lg:col-span-6 bg-white/5 border border-white/15 rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    Zero-Trust Architecture · DPDP Compliant
                  </span>
                  <h3 className="font-headline text-headline-sm">
                    Trusight BI &amp; Defense-Grade Security
                  </h3>
                </div>
                <span className="font-mono text-mono-sm text-inverse-on-surface/70">
                  NIST 805 ZTA
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ZTA_SECURITY_PILLARS.map((pillar, idx) => {
                  const active = selectedPillar === idx;
                  return (
                    <button
                      key={pillar.code}
                      type="button"
                      onClick={() => setSelectedPillar(idx)}
                      className={`text-left p-3.5 rounded-lg border transition-colors flex flex-col gap-1 ${
                        active
                          ? 'bg-primary/35 border-inverse-primary'
                          : 'bg-black/25 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <span className="font-mono text-mono-sm text-inverse-primary">
                        {pillar.code}
                      </span>
                      <span className="font-headline text-title-md text-inverse-on-surface">
                        {pillar.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex-1 bg-black/30 border border-white/10 rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-sm">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    {ZTA_SECURITY_PILLARS[selectedPillar].code} Specification
                  </span>
                  <p className="font-body text-body-md text-inverse-on-surface/85">
                    {ZTA_SECURITY_PILLARS[selectedPillar].detail}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="font-mono text-mono-sm text-inverse-on-surface/65">
                    Time Office · AERM · CLMS · Payroll · Trusight BI · Canteen · Visitor
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      quickAskAi(
                        `Explain ${ZTA_SECURITY_PILLARS[selectedPillar].title} in Trusight BI and SAVIOR ZTA suite`,
                        'recommend'
                      )
                    }
                    className="font-label text-label-md text-inverse-primary hover:underline shrink-0"
                  >
                    Ask AI Details →
                  </button>
                </div>
              </div>
            </article>
          </div>

          {/* Enterprise Deployment (SaaS / On-Premises) & Identity Directory Federation */}
          <div className="bg-white/5 border border-white/15 rounded-xl p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-5 flex flex-col gap-2">
              <span className="font-mono text-mono-sm text-inverse-primary">
                SaaS &amp; On-Premises · Directory Federation
              </span>
              <h3 className="font-headline text-headline-sm text-balance">
                Deploy Your Way: Cloud SaaS or Sovereign On-Premises
              </h3>
              <p className="font-body text-body-md text-inverse-on-surface/75 text-pretty">
                100% developed by STJ Electronics (zero outsourcing). Both hardware firmware and all
                eight applications run identically on TLS 1.2 / 1.3 with Post-Quantum Cryptography
                and enterprise directory federation.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {IAM_DIRECTORY_PROVIDERS.map((iam) => (
                <div
                  key={iam.title}
                  className="bg-black/30 border border-white/10 rounded-lg p-gutter-md flex flex-col justify-between gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-md text-inverse-on-surface">
                      {iam.title}
                    </span>
                    <span className="font-mono text-mono-sm text-inverse-primary shrink-0">
                      {iam.protocol}
                    </span>
                  </div>
                  <span className="font-body text-body-md text-inverse-on-surface/70">
                    {iam.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Third-Party Integration: Finance-Grade API 3.0, TLS 1.2/1.3 & Post-Quantum Cryptography */}
          <div
            id="api-3-integration"
            className="bg-white/5 border border-white/15 rounded-xl p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch"
          >
            <div className="lg:col-span-5 flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-mono-sm text-inverse-primary">
                  Finance-Grade API 3.0 · SIEM Logging · TLS 1.3 + PQC
                </span>
                <h3 className="font-headline text-headline-sm text-balance">
                  Third-Party ERP &amp; SIEM Logging API Gateway
                </h3>
                <p className="font-body text-body-md text-inverse-on-surface/75 text-pretty">
                  Integrate SAP, Oracle, Workday, banking payroll, and enterprise SIEM tools (Splunk,
                  Microsoft Sentinel, IBM QRadar, Wazuh) via Finance-Grade API 3.0 endpoints over
                  TLS 1.2/1.3 with PQC cryptography.
                </p>
              </div>

              <div className="flex flex-col gap-2">
                {FINANCE_GRADE_APIS.map((api, idx) => {
                  const active = selectedApiIdx === idx;
                  return (
                    <button
                      key={api.id}
                      type="button"
                      onClick={() => setSelectedApiIdx(idx)}
                      className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-primary/35 border-inverse-primary text-inverse-on-surface'
                          : 'bg-black/25 border-white/10 text-inverse-on-surface/75 hover:border-white/30'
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

            <div className="lg:col-span-7 bg-black/35 border border-white/10 rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-inverse-primary">
                    {FINANCE_GRADE_APIS[selectedApiIdx].standard}
                  </span>
                  <span className="font-mono text-mono-sm text-inverse-on-surface/70">
                    {FINANCE_GRADE_APIS[selectedApiIdx].transport}
                  </span>
                </div>
                <h4 className="font-headline text-title-lg text-inverse-on-surface">
                  {FINANCE_GRADE_APIS[selectedApiIdx].title}
                </h4>
                <p className="font-body text-body-md text-inverse-on-surface/80">
                  {FINANCE_GRADE_APIS[selectedApiIdx].summary}
                </p>
              </div>

              <div className="bg-black/50 border border-white/10 rounded-md p-gutter-md font-mono text-mono-sm text-inverse-primary overflow-x-auto">
                <code>{FINANCE_GRADE_APIS[selectedApiIdx].samplePayload}</code>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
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
                  className="font-label text-label-md text-inverse-primary hover:underline shrink-0"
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
            <span className="font-label text-label-md text-primary">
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
              <p className="font-body text-body-md text-on-surface-variant">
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
              <p className="font-body text-body-md text-on-surface-variant">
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
              <span className="font-label text-label-md text-primary">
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

            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-start gap-gutter-md">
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
              <div className="flex items-start gap-gutter-md">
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
              <div className="flex items-start gap-gutter-md">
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

            <div className="bg-secondary-container text-on-secondary-container rounded-xl p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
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

          {/* Right Column: Full CRM Enquiry Form */}
          <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl">
            {submittedTicket ? (
              <div
                id="crm-success-banner"
                className="p-gutter-md rounded-lg bg-secondary-container text-on-secondary-container border border-primary flex items-start justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-sm">
                  <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
                    check_circle
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className="font-headline text-title-md">Enquiry Logged in SAVIOR CRM</span>
                    <span className="font-body text-body-md">{submittedTicket}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetCrmForm}
                  className="font-label text-label-md text-primary hover:underline shrink-0"
                >
                  New Enquiry
                </button>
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
                      value={crmEmail}
                      onChange={(e) => setCrmEmail(e.target.value)}
                      placeholder="hr.lead@enterprise.in"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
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
                      inputMode="numeric"
                      value={crmPhone}
                      onChange={(e) => setCrmPhone(e.target.value)}
                      placeholder="+91 98100 00000"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest pl-10 pr-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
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

                <div className="sm:col-span-2 flex flex-col gap-gutter-sm pt-1">
                  <span className="font-label text-label-md text-on-surface">
                    Modules &amp; Hardware Needed
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {CRM_MODULES.map((mod) => (
                      <label
                        key={mod.value}
                        className="flex items-center gap-2 p-2.5 rounded-lg border border-outline-variant bg-surface-container-low hover:border-primary/60 cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={selectedModules.includes(mod.value)}
                          onChange={() => toggleModule(mod.value)}
                          className="rounded border-outline text-primary focus:ring-primary"
                        />
                        <span className="font-body text-body-md text-on-surface">{mod.label}</span>
                      </label>
                    ))}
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
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    <span>{submitting ? 'Submitting...' : 'Submit CRM Enquiry'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Company Heritage, Governance & Enterprise Portals */}
      <section
        id="governance"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-label text-label-md text-primary">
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
            className="font-label text-label-lg text-primary hover:underline shrink-0"
          >
            About STJ Electronics →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          <article className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-primary">Office of the Directors</span>
              <h3 className="font-headline text-title-lg text-on-surface">
                Director&apos;s Message
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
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
              <span className="font-label text-label-md text-tertiary">Okhla HQ &amp; R&amp;D Tour</span>
              <h3 className="font-headline text-title-lg text-on-surface">
                Schedule a Company Visit
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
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
              <span className="font-label text-label-md text-primary">
                DPDP · ISO 27001 · Ethics
              </span>
              <h3 className="font-headline text-title-lg text-on-surface">Company Policies</h3>
              <p className="font-body text-body-md text-on-surface-variant">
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

        {/* Dedicated Portals Quick Access Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <Link
            to="/employee-zone"
            className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-gutter-md flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">Employee Zone</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Team media, demos &amp; site updates
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
              photo_library
            </span>
          </Link>

          <Link
            to="/visitor-pass"
            className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-gutter-md flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">Visitor Gate Pass</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Digital QR visitor onboarding
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
              qr_code_2
            </span>
          </Link>

          <Link
            to="/recruitment-portal"
            className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-gutter-md flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">Candidate Portal</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Onboarding &amp; careers at STJ
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
              badge
            </span>
          </Link>

          <Link
            to="/amc-support-portal"
            className="bg-surface-container-low border border-outline-variant hover:border-primary rounded-xl p-gutter-md flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">50+ AMC Service Hubs</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Pan-India hardware &amp; SLA desk
              </span>
            </div>
            <span className="material-symbols-outlined text-primary text-title-lg" aria-hidden="true">
              support_agent
            </span>
          </Link>
        </div>

        {/* Flagship Enterprise Clients Strip */}
        <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-on-surface-variant">
              Trusted by 15,000+ Enterprise Organizations &amp; Flagship Groups
            </span>
            <Link
              to="/clients-solutions"
              className="font-label text-label-md text-primary hover:underline"
            >
              View Full Client Directory →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {[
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
              '15,000+ & Many More',
            ].map((client) => (
              <span
                key={client}
                className="px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-center font-label text-label-sm text-on-surface"
              >
                {client}
              </span>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
