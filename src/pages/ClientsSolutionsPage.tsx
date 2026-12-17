import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ENTERPRISE_CLIENTS, EnterpriseClient } from '../data/saviorData';
import { useSavior } from '../context/SaviorContext';

type SectorFilter = 'all' | EnterpriseClient['sector'];

const SECTOR_TABS: { id: SectorFilter; label: string }[] = [
  { id: 'all', label: 'All Sectors' },
  { id: 'manufacturing', label: 'Auto OEM & Manufacturing' },
  { id: 'infra', label: 'Railways, Mining & Infra' },
  { id: 'fmcg', label: 'Pharma, FMCG & Electronics' },
  { id: 'enterprise', label: 'Media, Hospitals & Clinics' },
];

const TURNKEY_SOLUTIONS = [
  {
    icon: 'schedule',
    tag: 'Workforce Core',
    title: 'Attendance, HRMS & Payroll',
    desc: 'Automated shift rostering, overtime rules, leave workflows, and statutory PF/ESI payroll from biometric punches.',
    prompt: 'Recommend Attendance + HRMS + Payroll setup for 1,000 employees',
  },
  {
    icon: 'engineering',
    tag: 'Contractors',
    title: 'Contract Labour (CLMS) & Hire-to-Retire',
    desc: 'Contractor onboarding, blacklisted worker detection, safety gating, wage compliance, and automated exit access revocation.',
    prompt: 'How does SAVIOR CLMS prevent ghost contractor billing?',
  },
  {
    icon: 'door_front',
    tag: 'Physical Security',
    title: 'Access Control, Turnstiles & Visitor Desk',
    desc: 'Zone-based door permissions, tripod turnstiles, boom barriers, anti-passback rules, and QR/ID-verified visitor gate passes.',
    prompt: 'Design a plant gate access control + visitor desk solution',
  },
  {
    icon: 'directions_bus',
    tag: 'Transit & Campus',
    tertiary: true,
    title: 'Bus Fleet, Student & Canteen Management',
    desc: 'In-bus GPS + RFID boarding logs, Student Attendance Monitoring, cashless canteen POS tokens, and campus parking.',
    prompt: 'Explain SAVIOR Bus Fleet, Student Attendance, and Canteen management integration',
  },
  {
    icon: 'shield_lock',
    tag: 'ZTA & DPDP',
    tertiary: true,
    title: 'Zero-Trust Architecture & DPDP Compliance',
    desc: 'Encrypted biometric templates, consent audit ledgers, and continuous identity verification for regulated enterprises.',
    prompt: 'How does SAVIOR meet India DPDP Act and ZTA requirements?',
  },
  {
    icon: 'sensors',
    tag: 'IoT · NIST 805 (ZTA)',
    title: 'IoT-Enabled Readers (NIST 805 ZTA) & AMC',
    desc: 'All STJ readers and software are IoT-compliant and NIST 805 Standard Qualified using Zero-Trust Architecture (ZTA) with LAN / Wi-Fi / GPRS telemetry.',
    prompt: 'Tell me about SAVIOR IoT-compliant NIST 805 (ZTA) qualified readers and Pan-India AMC coverage',
  },
];

export function ClientsSolutionsPage() {
  const [sector, setSector] = useState<SectorFilter>('all');
  const { quickAskAi } = useSavior();

  const filteredClients = useMemo(
    () =>
      sector === 'all'
        ? ENTERPRISE_CLIENTS
        : ENTERPRISE_CLIENTS.filter((c) => c.sector === sector),
    [sector]
  );

  return (
    <>
      {/* Hero Header */}
      <section className="bg-inverse-surface text-inverse-on-surface border-b border-outline-variant/25 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-inverse-primary">
              15,000+ Active Clients · 30,000+ Installations
            </span>
            <Link
              to="/solutions-case-studies"
              className="font-label text-label-md text-inverse-on-surface/80 hover:text-inverse-on-surface hover:underline"
            >
              View Case Studies &amp; Metrics →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-inverse-on-surface text-balance max-w-4xl">
            Enterprise Clients &amp; Turnkey Workforce Solutions
          </h1>
          <p className="font-body text-body-lg text-inverse-on-surface/75 max-w-prose text-pretty">
            Trusted by Tata Motors, Samvardhana Motherson Group, Hyundai Motor India, Honda Group,
            Mahindra, Vedanta, Surya Roshni Group, CRIS Indian Railways Ticketing, Jubilant Life
            Sciences, Dr Batra&apos;s, Jaypee Universities &amp; Hospitals, and 15,000+
            organizations nationwide.
          </p>
        </div>
      </section>

      {/* Filterable Enterprise Clients Directory */}
      <section
        id="clients-directory"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs max-w-2xl">
            <span className="font-label text-label-md text-primary">Pan-India Clientele</span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Organizations Powered by SAVIOR
            </h2>
          </div>

          {/* Sector Filter Tabs */}
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant self-start md:self-auto"
            role="tablist"
            aria-label="Filter clients by industry sector"
          >
            {SECTOR_TABS.map((tab) => {
              const active = sector === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSector(tab.id)}
                  className={`px-3.5 py-1.5 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {filteredClients.map((client) => (
            <article
              key={client.name}
              className="bg-surface-container-lowest border border-outline-variant hover:border-primary/50 transition-colors rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full"
            >
              <div className="flex flex-col gap-gutter-xs">
                <span
                  className={`font-mono text-mono-sm ${
                    client.tertiaryAccent ? 'text-tertiary' : 'text-primary'
                  }`}
                >
                  {client.sectorLabel}
                </span>
                <h3 className="font-headline text-title-lg text-on-surface">{client.name}</h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  {client.description}
                </p>
              </div>
              <span className="font-mono text-mono-sm text-on-surface-variant pt-gutter-xs border-t border-outline-variant">
                {client.stack}
              </span>
            </article>
          ))}
        </div>

        <div className="bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5">
            <span className="font-headline text-title-md text-on-surface">
              And 15,000+ More Enterprise, PSU, Factory &amp; Institutional Sites
            </span>
            <span className="font-body text-body-md text-on-surface-variant">
              Request sector-specific deployment references from our regional engineering hubs.
            </span>
          </div>
          <Link
            to="/support-sales-desk"
            className="px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors shrink-0 whitespace-nowrap"
          >
            Request Client References →
          </Link>
        </div>
      </section>

      {/* Turnkey SAVIOR Solutions Matrix */}
      <section
        id="turnkey-solutions"
        className="bg-surface-container-low border-y border-outline-variant"
      >
        <div className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm max-w-2xl">
              <span className="font-mono text-mono-sm text-tertiary">End-to-End Solutions</span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                Zero Third-Party Interfaces. Complete Turnkey Architecture.
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                Every SAVIOR solution combines our indigenous readers, in-house software, and
                Pan-India AMC support under one accountable SLA.
              </p>
            </div>
            <Link
              to="/ai-solutions-catalog"
              className="font-label text-label-lg text-primary hover:underline shrink-0 whitespace-nowrap"
            >
              Open Full AI Solutions Catalog →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {TURNKEY_SOLUTIONS.map((sol) => (
              <article
                key={sol.title}
                className="bg-surface-container-lowest border border-outline-variant hover:border-primary/50 transition-colors rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between">
                    <span
                      className={`material-symbols-outlined text-title-lg ${
                        sol.tertiary ? 'text-tertiary' : 'text-primary'
                      }`}
                      aria-hidden="true"
                    >
                      {sol.icon}
                    </span>
                    <span
                      className={`font-mono text-mono-sm ${
                        sol.tertiary ? 'text-tertiary' : 'text-primary'
                      }`}
                    >
                      {sol.tag}
                    </span>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">{sol.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty">
                    {sol.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void quickAskAi(sol.prompt, 'recommend')}
                  className="self-start font-label text-label-md text-primary hover:underline pt-gutter-sm border-t border-outline-variant w-full text-left"
                >
                  Ask AI for Architecture →
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
