import { Link } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';

const USE_CASES = [
  {
    icon: 'schedule',
    tag: 'ZTA Time Office (TOS)',
    title: 'Time & Attendance + Workforce',
    desc: 'Hardware-attested punches, Contract Labour (CLMS) blacklisted worker detection, and soft-delete UUID audit trails.',
    prompt: 'Explain SAVIOR ZTA Time & Attendance and Workforce Management use case',
  },
  {
    icon: 'smartphone',
    tag: 'Mobile HRMS (iOS & Android)',
    tertiary: true,
    title: 'SAVIOR Copilot for HRMS',
    desc: 'GPS fencing attendance, leave requests & approvals, encrypted payslip download, and live attendance view.',
    prompt: 'Explain SAVIOR Copilot for HRMS Mobile App (GPS fencing, leaves, payslips, attendance view)',
  },
  {
    icon: 'insights',
    tag: 'Zero-Trust BI',
    tertiary: true,
    title: 'Trusight BI (DPDP Compliant)',
    desc: 'DPDP-compliant executive BI on Zero-Trust Architecture with hardware root of trust per device and mTLS.',
    prompt: 'Explain Trusight BI on Zero-Trust Architecture with hardware root of trust and mTLS',
  },
  {
    icon: 'payments',
    tag: 'Payroll & AERM',
    title: 'Payroll & Enrollment Management',
    desc: 'AERM quality-checked onboarding, statutory PF/ESI/PT/TDS computation, arrears, and DPDP consent governance.',
    prompt: 'Explain SAVIOR ZTA Payroll and AERM enrollment',
  },
  {
    icon: 'directions_bus',
    tag: 'Campus & Fleet',
    title: 'Fleet & Student Attendance',
    desc: 'In-bus RFID/biometric boarding readers, Student Attendance Monitoring, GPS route fencing, and mTLS telemetry.',
    prompt: 'Explain SAVIOR ZTA Fleet and Student Attendance Management use case',
  },
  {
    icon: 'restaurant',
    tag: 'Canteen & Visitor',
    title: 'Canteen & Visitor Desk',
    desc: 'Subsidized thermal POS meal tracking paired with Visitor Identification Desk passes and anti-passback access.',
    prompt: 'Explain SAVIOR Canteen and Visitor Management ZTA modules',
  },
  {
    icon: 'memory',
    tag: 'Defense-Grade Root',
    tertiary: true,
    title: 'Hardware Root of Trust + mTLS',
    desc: 'Every SAVIOR reader enforces hardware-rooted cryptographic identity and X.509 mTLS certificates.',
    prompt: 'Explain SAVIOR Defense-Grade Hardware Root of Trust and mTLS authentication for readers',
  },
  {
    icon: 'policy',
    tag: 'Forensic Audit',
    title: 'DPDP + Soft-Delete UUID Ledger',
    desc: 'Full DPDP compliance across all 8 applications backed by UUID keys and soft-delete forensic auditability.',
    prompt: 'Explain DPDP compliance and soft-delete UUID forensic records across SAVIOR ZTA apps',
  },
  {
    icon: 'door_front',
    tag: 'Access Control',
    title: 'Zone Access Control',
    desc: 'Door, turnstile, and boom-barrier access control with face readers, smart card, anti-passback, and visitor host sign-off across all units.',
    prompt: 'Explain SAVIOR Access Control zone door turnstile and boom barrier management',
  },
  {
    icon: 'apartment',
    tag: 'Building Management (BMS)',
    tertiary: true,
    title: 'Building Management System',
    desc: 'Centralized building oversight integrating access, attendance, canteen, and visitor telemetry under one Zero-Trust dashboard for multi-site campuses.',
    prompt: 'Explain SAVIOR Building Management BMS integrated dashboard for multi-site campuses',
  },
  {
    icon: 'restaurant',
    tag: 'Canteen Management',
    tertiary: true,
    title: 'Canteen & Meal Management',
    desc: 'Cashless subsidized meal entitlements, shift-wise menu quotas, biometric/face canteen POS verification, and contractor dining reconciliation tied to smart cards.',
    prompt: 'Explain SAVIOR Canteen Management cashless meal POS and shift quota tracking',
  },
  {
    icon: 'school',
    tag: 'School Management',
    tertiary: true,
    title: 'School & Campus Management',
    desc: 'Student, faculty, and staff attendance with face readers, visitor management, campus access zones, and automated timetable/roster sync across school campuses.',
    prompt: 'Explain SAVIOR School Management student faculty attendance and campus access zones',
  },
  {
    icon: 'work',
    tag: 'HRMS · SAVOR ONE',
    tertiary: true,
    title: 'Employee Hire-to-Retire Lifecycle',
    desc: 'SAVOR ONE — A Unified Platform of People, Process & Performance. Complete employee lifecycle from onboarding, confirmation, appraisal, promotion, transfer, retirement, and exit offboarding—fully responsive on mobile, desktop, and tablet.',
    prompt: 'Explain SAVOR ONE HRMS Hire-to-Retire employee lifecycle onboarding to offboarding, a unified platform of people process and performance',
  },
  {
    icon: 'people',
    tag: 'FAME · Ghost Employee ID',
    tertiary: true,
    title: 'FAME Ghost Employee Identification',
    desc: 'Face-based 1:N ghost employee detection cross-matching facial templates across all units and locations to expose false names, ghost identities, and duplicate re-enrollments under different employee codes.',
    prompt: 'Explain SAVIOR FAME ghost employee identification face-based 1:N cross-unit matching',
  },
  {
    icon: 'person',
    tag: 'Orbit · Employee Unit Mobility',
    tertiary: true,
    title: 'Orbit Employee Unit Mobility',
    desc: 'Pan-organization employee work-history tracker mapping every unit, location, and re-enrollment an employee has served across the enterprise, surfacing cross-unit tenure and transfer patterns.',
    prompt: 'Explain SAVIOR Orbit employee unit mobility pan-organization work history tracker',
  },
  {
    icon: 'my_location',
    tag: 'Field Attendance (GPS Fencing)',
    tertiary: true,
    title: 'Field Employee Attendance',
    desc: 'Zero-fence GPS geofenced attendance for employees moving in the field—cryptographic GPS attestation, mock-GPS rejection, live timelines, and auto punch-in/out via SAVIOR Copilot mobile.',
    prompt: 'Explain SAVIOR Field Employee Attendance zero fence GPS geofencing with mock GPS rejection',
  },
];

const CATALOG_LINKS: Record<string, string> = {
  'Time & Attendance + Workforce': '/ai-solutions-catalog?category=software&search=Time+Office',
  'SAVIOR Copilot for HRMS': '/ai-solutions-catalog?category=ai&search=Copilot',
  'Trusight BI (DPDP Compliant)': '/ai-solutions-catalog?category=ai&search=Trusight',
  'Payroll & Enrollment Management': '/ai-solutions-catalog?category=software&search=Payroll',
  'Fleet & Student Attendance': '/ai-solutions-catalog?category=software&search=Student',
  'Canteen & Visitor Desk': '/ai-solutions-catalog?category=software&search=Canteen',
  'Hardware Root of Trust + mTLS': '/ai-solutions-catalog?category=readers&search=FT-1xxx',
  'DPDP + Soft-Delete UUID Ledger': '/ai-solutions-catalog?category=software&search=DPDP',
  'Zone Access Control': '/ai-solutions-catalog?category=software&search=Access+Control',
  'Building Management System': '/ai-solutions-catalog?category=software&search=Building+Management',
  'Canteen & Meal Management': '/ai-solutions-catalog?category=software&search=Canteen',
  'School & Campus Management': '/ai-solutions-catalog?category=software&search=School',
  'Employee Hire-to-Retire Lifecycle': '/ai-solutions-catalog?category=software&search=SAVOR+ONE',
  'FAME Ghost Employee Identification': '/ai-solutions-catalog?category=ai&search=FAME',
  'Orbit Employee Unit Mobility': '/ai-solutions-catalog?category=software&search=Orbit',
  'Field Employee Attendance': '/ai-solutions-catalog?category=ai&search=Field',
};

export function SolutionsCaseStudiesPage() {
  const { quickAskAi } = useSavior();

  return (
    <>
      {/* Solutions & Case Studies Header */}
      <section className="bg-surface-container-low border-b border-outline-variant py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-primary">
              30,000+ Installations · Kashmir to Kanyakumari
            </span>
            <Link
              to="/clients-solutions"
              className="font-label text-label-md text-primary hover:underline"
            >
              Browse Enterprise Clients Directory →
            </Link>
          </div>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance max-w-3xl">
            Industry Solutions &amp; Enterprise Case Studies
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
            See how leading automotive plants, mines, cement producers, and corporate campuses
            enforce accuracy, safety, and compliance with SAVIOR.
          </p>
        </div>
      </section>

      {/* Featured Deployment Case Studies */}
      <section
        id="case-studies"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <header className="flex items-center gap-2 font-mono text-mono-sm">
              <span className="text-primary">Automotive Manufacturing</span>
              <span className="text-on-surface-variant" aria-hidden="true">·</span>
              <span className="text-on-surface-variant tabular-nums">12,500+ Workers</span>
            </header>
            <h2 className="font-headline text-headline-md text-on-surface">
              Multi-Plant Shift &amp; Contract Labour Control
            </h2>
            <p className="font-body text-body-md text-on-surface-variant flex-1">
              Eliminated buddy-punching and ghost contractor billing across 6 assembly plants using
              FT-1xxx / FT2xx / FT3xx Face + Smart Card readers synced to SAVIOR CLMS and Payroll.
            </p>
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary tabular-nums">99.8%</span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Punch Accuracy
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary tabular-nums">42 Sec</span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Gate Clearance
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary tabular-nums">Zero</span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Ghost Workers
                </span>
              </div>
            </div>
            <footer className="pt-gutter-sm">
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Share automotive plant architecture with FT-1xxx/FT2xx/FT3xx and CLMS',
                    'recommend'
                  )
                }
                className="font-label text-label-md text-primary hover:underline"
              >
                Ask AI to Replicate This Stack →
              </button>
            </footer>
          </article>

          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <header className="flex items-center gap-2 font-mono text-mono-sm">
              <span className="text-tertiary">Mines, Ores &amp; Cement</span>
              <span className="text-on-surface-variant" aria-hidden="true">·</span>
              <span className="text-on-surface-variant tabular-nums">38 Remote Sites</span>
            </header>
            <h2 className="font-headline text-headline-md text-on-surface">
              DPDP-Compliant Attendance for Harsh Quarry Gates
            </h2>
            <p className="font-body text-body-md text-on-surface-variant flex-1">
              Deployed ruggedized IP65 MB / MX enclosures and 7xxx / 78xx / 79xx smart card
              readers to stream mTLS-encrypted attendance to corporate headquarters.
            </p>
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary tabular-nums">
                  38 Sites
                </span>
                <span className="font-label text-label-sm text-on-surface-variant">Live Synced</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary tabular-nums">IP65</span>
                <span className="font-label text-label-sm text-on-surface-variant">Dust Sealed</span>
              </div>
              <div className="flex flex-col">
                <span className="font-headline text-title-lg text-primary tabular-nums">100%</span>
                <span className="font-label text-label-sm text-on-surface-variant">
                  Safety Gate Audit
                </span>
              </div>
            </div>
            <footer className="pt-gutter-sm">
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Ask AI about 78xx / 79xx and IP65 readers for remote mining sites',
                    'recommend'
                  )
                }
                className="font-label text-label-md text-primary hover:underline"
              >
                Ask AI to Replicate This Stack →
              </button>
            </footer>
          </article>
        </div>

        {/* Enterprise Use Cases Grid */}
        <div id="use-cases" className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs max-w-2xl">
            <span className="font-label text-label-md text-primary">Core Enterprise Use Cases</span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              End-to-End Use Cases Across Workforce, Security &amp; IoT
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
            {USE_CASES.map((uc) => (
              <article
                key={uc.title}
                className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`material-symbols-outlined text-title-lg ${
                      uc.tertiary ? 'text-tertiary' : 'text-primary'
                    }`}
                    aria-hidden="true"
                  >
                    {uc.icon}
                  </span>
                  <span
                    className={`font-mono text-mono-sm ${
                      uc.tertiary ? 'text-tertiary' : 'text-primary'
                    }`}
                  >
                    {uc.tag}
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-on-surface">{uc.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant flex-1">{uc.desc}</p>
                <footer className="pt-gutter-xs border-t border-outline-variant flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void quickAskAi(uc.prompt, 'all-in-one')}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Ask AI →
                  </button>
                  {CATALOG_LINKS[uc.title] && (
                    <Link
                      to={CATALOG_LINKS[uc.title]}
                      className="font-label text-label-sm text-on-surface-variant hover:text-primary transition-colors"
                    >
                      Catalog →
                    </Link>
                  )}
                </footer>
              </article>
            ))}
          </div>
        </div>

        {/* Verticals Coverage Strip */}
        <div className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">
            Tailor-Made Across Every Indian Industry Vertical
          </h2>
          <div className="border border-outline-variant rounded-xl bg-surface-container-lowest overflow-hidden grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant">
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="material-symbols-outlined text-primary text-title-lg mb-1" aria-hidden="true">
                precision_manufacturing
              </span>
              <span className="font-label text-label-lg text-on-surface">Automobiles</span>
              <span className="font-body text-body-md text-on-surface-variant">
                Shift &amp; canteen control
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="material-symbols-outlined text-primary text-title-lg mb-1" aria-hidden="true">
                factory
              </span>
              <span className="font-label text-label-lg text-on-surface">
                Textiles &amp; Chemicals
              </span>
              <span className="font-body text-body-md text-on-surface-variant">
                Contactless zone access
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="material-symbols-outlined text-primary text-title-lg mb-1" aria-hidden="true">
                school
              </span>
              <span className="font-label text-label-lg text-on-surface">Institutions</span>
              <span className="font-body text-body-md text-on-surface-variant">
                Student &amp; faculty tracking
              </span>
            </div>
            <div className="p-gutter-lg flex flex-col gap-1">
              <span className="material-symbols-outlined text-primary text-title-lg mb-1" aria-hidden="true">
                apartment
              </span>
              <span className="font-label text-label-lg text-on-surface">Hotels &amp; Retail</span>
              <span className="font-body text-body-md text-on-surface-variant">
                Unified multi-branch HR
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
