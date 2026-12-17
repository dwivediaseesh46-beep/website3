import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { COMPANY_POLICIES, COMPANY_VALUES, FUTURE_ROADMAP, IMAGES, DEFAULT_LEADERSHIP } from '../data/saviorData';
import { ResilientImage } from '../components/ResilientImage';

const MILESTONES = [
  {
    year: '1984',
    badge: 'Foundation',
    title: 'Electronics & Industrial Roots',
    desc: 'Established in New Delhi with a focus on rugged indigenous electronics and industrial automation hardware.',
  },
  {
    year: '1991 – 1994',
    badge: 'SAVIOR Brand',
    title: 'STJ Incorporation & SAVIOR Launch',
    desc: 'Incorporated as STJ Electronics Pvt. Ltd. (1991) and launched the SAVIOR Attendance & Access Control brand in 1994.',
  },
  {
    year: '2002 – 2006',
    badge: 'Biometrics & AFC',
    title: 'Smart Card & Railways AFC',
    desc: 'Pioneered contactless Smart Card, Fingerprint Readers, and Automatic Fare Collection (AFC) gates for Indian Railways; earned CRISIL rating in 2005.',
  },
  {
    year: '2012 – 2016',
    badge: 'Pan-India Scale',
    title: '50+ Service Hubs & Time Office',
    desc: 'Expanded in-house field engineering to 50+ cities across India and scaled Time Office, Payroll, and Contract Labour (CLMS) software.',
  },
  {
    year: '2017 – 2021',
    badge: 'ISO 9001 · 20000 · 27001',
    title: 'Triple ISO Certification & Touchless Vision',
    desc: 'Certified for ISO 9001:2015 Quality Management, ISO 20000:2011 ITSM, and ISO 27001:2013 Information Security while launching IoT touchless facial readers.',
  },
  {
    year: '2024 – 2026',
    badge: 'AI & Zero-Trust Era',
    tertiary: true,
    title: 'SAVIOR AI & DPDP Zero-Trust Architecture',
    desc: 'Surpassed 30,000+ installations with FT-1xxx/FT2xx/FT3xx AI terminals, Zero-Trust Architecture (ZTA), and DPDP-compliant workforce intelligence.',
  },
];

const TESTIMONIALS = [
  {
    tag: 'Manufacturing · 4,200 Staff',
    quote:
      '“SAVIOR industrial readers eliminated gate bottlenecks during our three-shift changeovers. Payroll reconciliation that used to take four days now closes in two hours.”',
    role: 'VP Human Resources',
    org: 'Automotive Tier-1 Plant, Manesar',
  },
  {
    tag: 'Multi-Site Retail & FMCG',
    quote:
      '“Having one vendor who manufactures the readers, writes the Time Office software, and maintains 28 regional depots under a single AMC makes all the difference.”',
    role: 'Head of IT Infrastructure',
    org: 'National Consumer Goods Enterprise',
  },
  {
    tag: 'Contract Labour & ZTA',
    quote:
      '“Deploying SAVIOR CLMS with face + smart card access gave us real-time contractor headcount visibility and audit-ready DPDP compliance across every zone.”',
    role: 'Chief Security Officer',
    org: 'Infrastructure & Energy Conglomerate',
  },
];

const CLIENTELE_STRIP = [
  'Tata Motors',
  'Samvardhana Motherson',
  'Hyundai Motor India',
  'Honda Group',
  'Mahindra Group',
  'Vedanta Group',
  'Hindustan Group',
  'Surya Roshni Group',
  'CRIS Indian Railways',
  'Imperial Auto',
  'Jubilant Life Sciences',
  "Dr Batra's",
  'Jaypee Univ. & Hospitals',
  'Dainik Jagran · Bhaskar',
  'Amar Ujala · Havells',
  '& Many More (15,000+)',
];

export function AboutUsPage() {
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>(COMPANY_POLICIES[0].id);
  const [leadership, setLeadership] = useState<{
    id: string;
    name: string;
    title: string;
    category: 'board' | 'executive' | 'management';
    categoryLabel: string;
    message: string;
    photoUrl?: string;
    videoUrl?: string;
    sortOrder: number;
    isActive: boolean;
  }[]>([]);

  useEffect(() => {
    const loadLeadership = async () => {
      try {
        const res = await fetch('/api/v3/settings/leadership');
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.leadership) {
            setLeadership(data.leadership.filter((m: any) => m.isActive));
            return;
          }
        }
      } catch {
        // Ignore network errors
      }
      setLeadership(DEFAULT_LEADERSHIP.filter((m) => m.isActive));
    };
    void loadLeadership();
  }, []);

  // Company Visit form state
  const [visitName, setVisitName] = useState('');
  const [visitOrg, setVisitOrg] = useState('');
  const [visitEmail, setVisitEmail] = useState('');
  const [visitPhone, setVisitPhone] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitGroupSize, setVisitGroupSize] = useState('2 – 5 Delegates');
  const [visitLocation, setVisitLocation] = useState('New Delhi HQ & Okhla R&D Plant');
  const [visitAgenda, setVisitAgenda] = useState(
    'Hardware Root of Trust Lab, ZTA/DPDP Software & IAM Demo'
  );
  const [visitNotes, setVisitNotes] = useState('');
  const [visitErrors, setVisitErrors] = useState<{ email?: string; phone?: string }>({});
  const [visitSubmitting, setVisitSubmitting] = useState(false);
  const [visitConfirmed, setVisitConfirmed] = useState<string | null>(null);

  const activePolicy =
    COMPANY_POLICIES.find((p) => p.id === selectedPolicyId) ?? COMPANY_POLICIES[0];

  const handleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { email?: string; phone?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(visitEmail.trim())) {
      errs.email = 'Enter a valid work email address.';
    }
    const phoneDigits = visitPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      errs.phone = 'Enter a valid 10–15 digit phone number.';
    }
    if (errs.email || errs.phone) {
      setVisitErrors(errs);
      return;
    }

    setVisitErrors({});
    setVisitSubmitting(true);
    let refId = `SAV-VST-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'company_visit',
          name: visitName.trim(),
          organization: visitOrg.trim(),
          email: visitEmail.trim(),
          phone: visitPhone.trim(),
          preferredDate: visitDate,
          groupSize: visitGroupSize,
          facility: visitLocation,
          agenda: visitAgenda,
          notes: visitNotes.trim(),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { referenceId?: string };
        if (data.referenceId) refId = data.referenceId;
      }
    } catch {
      // Retain generated reference ID offline
    } finally {
      setVisitSubmitting(false);
      setVisitConfirmed(
        `Visit pass #${refId} requested for ${visitName.trim()} (${visitOrg.trim()}) at ${visitLocation}. Our hospitality & engineering team will confirm your slot within 1 business day.`
      );
    }
  };

  const resetVisitForm = () => {
    setVisitName('');
    setVisitOrg('');
    setVisitEmail('');
    setVisitPhone('');
    setVisitDate('');
    setVisitNotes('');
    setVisitErrors({});
    setVisitConfirmed(null);
  };

  return (
    <>
      {/* About Company Hero */}
      <section id="about-company" className="max-w-7xl mx-auto px-page-margin py-section">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-primary">
                STJ Electronics Pvt. Ltd. · Est. 1984
              </span>
              <Link
                to="/careers"
                className="font-label text-label-md text-primary hover:underline"
              >
                Explore Open Careers →
              </Link>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface text-balance">
              Four Decades of Indigenous Biometric &amp; AI Engineering
            </h1>

            <p className="font-body text-body-lg text-on-surface-variant max-w-prose text-pretty">
              From hardware PCB schematics to enterprise software, 100% of SAVIOR is designed,
              manufactured, and maintained solely by STJ Electronics Pvt. Ltd. with zero
              outsourcing or third-party development—running DPDP, ZTA, TLS 1.2/1.3, and
              Post-Quantum Cryptography compliance.
            </p>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <a
                href="#director-message"
                className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors"
              >
                <span>Director&apos;s Message</span>
              </a>
              <a
                href="#company-visit"
                className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded-lg bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-lg hover:border-primary hover:text-primary transition-colors"
              >
                <span>Schedule Company Visit</span>
              </a>
              <a
                href="#company-policy"
                className="inline-flex items-center justify-center gap-gutter-sm px-5 py-2.5 rounded-lg bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-label-lg hover:border-primary hover:text-primary transition-colors"
              >
                <span>Company Policies</span>
              </a>
            </div>
          </div>

          {/* Corporate Credentials Card — Hairline Divided Single Elevation */}
          <div className="lg:col-span-5 bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between border-b border-outline-variant px-gutter-lg py-gutter-md bg-surface-container-low">
              <span className="font-headline text-title-md text-on-surface">
                Corporate Profile &amp; Accreditations
              </span>
              <span className="font-mono text-mono-sm text-primary">CRISIL SE1A</span>
            </div>

            <div className="grid grid-cols-2 divide-x divide-y divide-outline-variant">
              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-headline text-headline-md text-primary tabular-nums">
                  15,000+
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  Active AMC &amp; Enterprise Clients
                </span>
              </div>
              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-headline text-headline-md text-primary tabular-nums">
                  30,000+
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  Pan-India Site Installations
                </span>
              </div>
              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-headline text-headline-md text-primary tabular-nums">
                  50+
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  Regional Service Hubs
                </span>
              </div>
              <div className="p-gutter-lg flex flex-col gap-1">
                <span className="font-headline text-headline-md text-tertiary tabular-nums">
                  Triple ISO
                </span>
                <span className="font-body text-body-md text-on-surface-variant">
                  9001 · 20000 · 27001
                </span>
              </div>
            </div>

            <div className="p-gutter-lg border-t border-outline-variant bg-secondary-container/40 text-on-surface flex flex-col gap-1">
              <span className="font-label text-label-md text-primary">
                Registered Headquarters &amp; R&amp;D Works
              </span>
              <span className="font-body text-body-md">
                X-51, Okhla Industrial Area Phase-2, New Delhi – 110020
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                CIN: U74899DL1991PTC046597
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Our Values */}
      <section
        id="our-values"
        className="bg-surface-container-low border-y border-outline-variant py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-xl">
          <div className="flex flex-col items-center gap-gutter-sm text-center max-w-2xl mx-auto">
            <span className="font-label text-label-md text-primary">Corporate Values</span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Our Values Guide Everything We Build
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Five operating principles that shape how STJ Electronics designs, manufactures,
              and serves 15,000+ enterprise customers across India.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-lg items-stretch">
            {COMPANY_VALUES.map((value) => (
              <article
                key={value.id}
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md h-full"
              >
                <div
                  className={`flex items-center justify-center w-11 h-11 rounded-lg shrink-0 ${
                    value.accent === 'primary'
                      ? 'bg-primary text-on-primary'
                      : value.accent === 'secondary'
                        ? 'bg-secondary-container text-on-secondary-container'
                        : 'bg-tertiary text-on-tertiary'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {value.icon}
                  </span>
                </div>
                <h3 className="font-headline text-title-md text-on-surface">{value.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                  {value.desc}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* History & Milestones */}
      <section
        id="history-milestones"
        className="bg-surface-container-low border-b border-outline-variant py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-xl">
          <div className="flex flex-col items-center gap-gutter-sm text-center max-w-2xl mx-auto">
            <span className="font-label text-label-md text-primary">
              Heritage &amp; Milestones (1984 – 2026)
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Built in India, Proven Across Four Decades
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Every generation of SAVIOR hardware and software is developed in-house—from embedded
              firmware with hardware root of trust and mTLS security to DPDP-compliant enterprise
              workforce intelligence.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {MILESTONES.map((m) => (
              <article
                key={m.year}
                className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-sm h-full"
              >
                <div className="flex items-center justify-between gap-2 font-mono text-mono-sm tabular-nums">
                  <span className={m.tertiary ? 'text-tertiary' : 'text-primary'}>{m.year}</span>
                  <span className="text-on-surface-variant">{m.badge}</span>
                </div>
                <h3 className="font-headline text-title-lg text-on-surface">{m.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                  {m.desc}
                </p>
              </article>
            ))}
          </div>

          {/* Heritage Lab Feature Banner */}
          <div className="relative rounded-xl border border-outline-variant overflow-hidden aspect-[16/9] max-h-[460px]">
            <ResilientImage
              src={IMAGES.historyBanner}
              alt="STJ Electronics engineering and hardware testing facility in New Delhi"
              fallbackTitle="STJ Heritage 1984"
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-gutter-xl text-inverse-on-surface">
              <span className="font-label text-label-md text-inverse-primary">
                Four Decades of Indigenous Engineering
              </span>
              <h3 className="font-headline text-headline-md text-white mt-1 tabular-nums">
                1984 – 2026 · Okhla Industrial Area Phase-2
              </h3>
              <p className="font-body text-body-md text-inverse-on-surface/90 mt-1">
                From New Delhi R&amp;D works to 30,000+ active enterprise deployments nationwide.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Technology & Product Roadmap */}
      <section
        id="roadmap"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm max-w-2xl">
            <span className="font-label text-label-md text-tertiary">
              Future Technology Roadmap (2026 – 2028+)
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Where SAVIOR Engineering Is Heading Next
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Our upcoming R&amp;D milestones advance Post-Quantum Zero-Trust cryptography, Cloud
              IAM SCIM federation, edge PPE safety AI, and autonomous industrial diagnostics across
              both SaaS and On-Premises deployments.
            </p>
          </div>
          <Link
            to="/ai-solutions-catalog"
            className="font-label text-label-lg text-primary hover:underline shrink-0"
          >
            Explore Current AI Catalog →
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          {FUTURE_ROADMAP.map((item) => (
            <article
              key={item.horizon}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span
                    className={`font-mono text-mono-md tabular-nums ${
                      item.tertiary ? 'text-tertiary' : 'text-primary'
                    }`}
                  >
                    {item.horizon}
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
                <span className="font-mono text-mono-sm text-on-surface-variant">{item.code}</span>
                <h3 className="font-headline text-headline-sm text-on-surface">{item.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  {item.desc}
                </p>
              </div>
              <ul className="flex flex-col gap-1.5 pt-gutter-xs border-t border-outline-variant font-mono text-mono-sm text-on-surface">
                {item.deliverables.map((d) => (
                  <li key={d}>· {d}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Director's & Chairman's Message */}
      <section
        id="director-message"
        className="bg-surface-container-low border-y border-outline-variant"
      >
        <div id="chairman-message" className="max-w-7xl mx-auto px-page-margin py-section">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-4 bg-inverse-surface text-inverse-on-surface p-gutter-xl flex flex-col justify-between min-h-80">
              <div className="flex items-center justify-between">
                <span className="font-mono text-mono-sm text-inverse-primary">
                  STJ ELECTRONICS · 1984
                </span>
                <span className="material-symbols-outlined text-headline-md text-inverse-primary" aria-hidden="true">
                  workspace_premium
                </span>
              </div>

              <div className="my-auto py-gutter-lg flex flex-col items-start gap-gutter-md">
                <div className="w-16 h-16 rounded-md bg-white/10 border border-white/20 flex items-center justify-center">
                  <span className="font-headline text-headline-md tracking-tight">STJ</span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-headline-sm">
                    Board of Directors &amp; Managing Director
                  </span>
                  <span className="font-body text-body-md text-inverse-on-surface/75">
                    Okhla Industrial Area Phase-2, New Delhi
                  </span>
                </div>
              </div>

              <div className="pt-gutter-md border-t border-white/15 flex items-center justify-between font-mono text-mono-sm text-inverse-primary">
                <span>ISO 9001 · 20000 · 27001</span>
                <span>CRISIL SE1A</span>
              </div>
            </div>

            <div className="lg:col-span-8 p-gutter-xl flex flex-col justify-center gap-gutter-md">
              <span className="font-label text-label-md text-primary">
                Director&apos;s Message · STJ Electronics
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                &ldquo;Trust Is Engineered in Every Circuit, Every ZTA Packet, and Every Service Call.&rdquo;
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                When we founded STJ Electronics in 1984, our conviction was clear: Indian
                enterprises deserve attendance and security systems engineered for real operating
                conditions—backed by teams who write every line of firmware and software in-house.
              </p>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Today, as 15,000+ organizations rely on SAVIOR across 30,000+ sites, our engineering
                mandate centers on Dual-Layer DPDP &amp; Zero-Trust Architecture across both
                FT-1xxx/FT2xx/FT3xx, 8xxx/88xx/89xx, and 7xxx/78xx/79xx readers and our full
                8-application software suite. Whether deployed as Enterprise SaaS or sovereign
                On-Premises with Active Directory, OpenLDAP, Local IAM, or Cloud Directory
                federation, SAVIOR stands ready for the next decade of enterprise accountability.
              </p>
              <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col">
                  <span className="font-headline text-title-md text-on-surface">
                    Office of the Directors &amp; Chairman
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    STJ Electronics Pvt. Ltd. (SAVIOR) · New Delhi
                  </span>
                </div>
                <span className="font-label text-label-md text-primary">
                  Zero Third-Party Outsourcing
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Leadership Team */}
      <section
        id="leadership-team"
        className="border-y border-outline-variant py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg mb-gutter-xl">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-primary">Leadership</span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                Board of Directors &amp; Management Team
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty leading-relaxed">
                Guided by experienced leadership driving SAVIOR&rsquo;s indigenous biometric,
                AI, and Zero-Trust engineering across India.
              </p>
            </div>
            <Link
              to="/leadership"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors whitespace-nowrap"
            >
              <span>View Full Leadership Team</span>
              <span className="material-symbols-outlined text-title-md">arrow_forward</span>
            </Link>
          </div>

          {/* Board of Directors */}
          <div className="mb-gutter-xl">
            <div className="flex items-center justify-between gap-gutter-md mb-gutter-lg">
              <div>
                <span className="font-label text-label-md text-primary">Board of Directors</span>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Strategic Oversight
                </h3>
              </div>
              <Link
                to="/leadership?category=board"
                className="font-label text-label-md text-primary hover:underline"
              >
                See all <span className="material-symbols-outlined text-xs">arrow_forward</span>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
              {leadership
                .filter((m) => m.category === 'board')
                .map((member) => (
                  <article
                    key={member.id}
                    className="flex flex-col items-center gap-gutter-sm"
                  >
                    {member.photoUrl ? (
                      <img
                        src={member.photoUrl}
                        alt={member.name}
                        className="w-24 h-24 rounded-full object-cover border border-outline-variant"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center">
                        <span className="material-symbols-outlined text-title-lg text-on-surface-variant/40">
                          person
                        </span>
                      </div>
                    )}
                    <span className="font-headline text-title-sm text-on-surface text-center">
                      {member.name}
                    </span>
                    <span className="font-mono text-mono-xs text-primary text-center">
                      {member.title}
                    </span>
                  </article>
                ))}
              {leadership.filter((m) => m.category === 'board').length === 0 && (
                <div className="col-span-full py-gutter-lg text-center text-on-surface-variant">
                  No board members configured.
                </div>
              )}
            </div>
          </div>

          {/* Management Team */}
          <div>
            <div className="flex items-center justify-between gap-gutter-md mb-gutter-lg">
              <div>
                <span className="font-label text-label-md text-primary">Management Team</span>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Day-to-Day Operations
                </h3>
              </div>
              <Link
                to="/leadership?category=executive"
                className="font-label text-label-md text-primary hover:underline"
              >
                See all <span className="material-symbols-outlined text-xs">arrow_forward</span>
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg">
              {leadership
                .filter((m) => m.category === 'executive' || m.category === 'management')
                .map((member) => (
                  <article
                    key={member.id}
                    className="flex flex-col items-center gap-gutter-sm"
                  >
                    {member.photoUrl ? (
                      <img
                        src={member.photoUrl}
                        alt={member.name}
                        className="w-24 h-24 rounded-full object-cover border border-outline-variant"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center">
                        <span className="material-symbols-outlined text-title-lg text-on-surface-variant/40">
                          person
                        </span>
                      </div>
                    )}
                    <span className="font-headline text-title-sm text-on-surface text-center">
                      {member.name}
                    </span>
                    <span className="font-mono text-mono-xs text-primary text-center">
                      {member.title}
                    </span>
                  </article>
                ))}
              {leadership.filter((m) => m.category === 'executive' || m.category === 'management').length === 0 && (
                <div className="col-span-full py-gutter-lg text-center text-on-surface-variant">
                  No management members configured.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Company Policies & Corporate Governance */}
      <section
        id="company-policy"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col gap-gutter-sm max-w-2xl">
          <span className="font-label text-label-md text-primary">
            Corporate Governance &amp; Company Policies
          </span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Security, Privacy, Quality &amp; Ethics Policies
          </h2>
          <p className="font-body text-body-lg text-on-surface-variant text-pretty">
            Select a charter below to inspect STJ Electronics&apos; operational commitments across
            DPDP privacy, Zero-Trust cybersecurity, indigenous manufacturing quality, and ethics.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <div
            className="lg:col-span-4 flex flex-col gap-2"
            role="tablist"
            aria-label="Company Policy Charters"
          >
            {COMPANY_POLICIES.map((pol) => {
              const active = pol.id === activePolicy.id;
              return (
                <button
                  key={pol.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedPolicyId(pol.id)}
                  className={`text-left p-gutter-md rounded-lg border transition-colors flex flex-col gap-0.5 ${
                    active
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-container-lowest border-outline-variant text-on-surface hover:border-primary/60'
                  }`}
                >
                  <span
                    className={`font-mono text-mono-sm ${
                      active ? 'text-on-primary/80' : 'text-primary'
                    }`}
                  >
                    {pol.code}
                  </span>
                  <span className="font-headline text-title-md">{pol.title}</span>
                </button>
              );
            })}
          </div>

          <article
            role="tabpanel"
            className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col gap-gutter-md"
          >
            <span className="font-mono text-mono-sm text-primary">{activePolicy.code}</span>
            <h3 className="font-headline text-headline-sm text-on-surface">{activePolicy.title}</h3>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              {activePolicy.summary}
            </p>
            <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface">
                Key Policy Commitments
              </span>
              <ul className="flex flex-col gap-2.5">
                {activePolicy.clauses.map((clause) => (
                  <li
                    key={clause}
                    className="flex items-start gap-2.5 font-body text-body-md text-on-surface-variant"
                  >
                    <span
                      className="material-symbols-outlined text-primary text-title-md shrink-0 mt-0.5"
                      aria-hidden="true"
                    >
                      verified
                    </span>
                    <span>{clause}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      </section>

      {/* Schedule a Company Visit */}
      <section
        id="company-visit"
        className="bg-surface-container-low border-y border-outline-variant py-section"
      >
        <div className="max-w-7xl mx-auto px-page-margin grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-5 flex flex-col gap-gutter-md">
            <span className="font-label text-label-md text-tertiary">
              Company Visit · Okhla HQ &amp; Regional Hubs
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
              Visit Our R&amp;D Lab &amp; Biometric Manufacturing Plant
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant text-pretty">
              Enterprise CISOs, HR heads, and plant engineering teams are invited to tour STJ
              Electronics Pvt. Ltd. in New Delhi to inspect hardware root provisioning, mTLS
              testing, and live SaaS / On-Premises IAM demos.
            </p>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm">
              <span className="font-headline text-title-md text-on-surface">
                Standard Guided Visit Tracks
              </span>
              <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface-variant">
                <li>· Embedded R&amp;D &amp; Hardware Root of Trust Provisioning Line</li>
                <li>· FT2xx/FT3xx, 88xx/89xx &amp; 78xx/79xx IP65 Testing Lab</li>
                <li>· Trusight BI, AD/OpenLDAP/Cloud SSO &amp; SAVIOR Copilot Demo</li>
                <li>· Executive Briefing with STJ Leadership &amp; Solution Architects</li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl">
            {visitConfirmed ? (
              <div className="p-gutter-md rounded-lg bg-secondary-container text-on-secondary-container border border-primary flex items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-title-md">Company Visit Scheduled</span>
                  <span className="font-body text-body-md">{visitConfirmed}</span>
                </div>
                <button
                  type="button"
                  onClick={resetVisitForm}
                  className="font-label text-label-md text-primary hover:underline shrink-0"
                >
                  Schedule Another
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleVisitSubmit}
                className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md"
              >
                <div className="sm:col-span-2">
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Book a Company / Factory Visit
                  </h3>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Lead Visitor Name *</span>
                  <input
                    required
                    type="text"
                    value={visitName}
                    onChange={(e) => setVisitName(e.target.value)}
                    placeholder="e.g., Vikram Malhotra"
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Organization *</span>
                  <input
                    required
                    type="text"
                    value={visitOrg}
                    onChange={(e) => setVisitOrg(e.target.value)}
                    placeholder="e.g., Bharat Forge / Tech Plant"
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Work Email *</span>
                  <input
                    required
                    type="email"
                    aria-invalid={Boolean(visitErrors.email)}
                    value={visitEmail}
                    onChange={(e) => {
                      setVisitEmail(e.target.value);
                      if (visitErrors.email) setVisitErrors((p) => ({ ...p, email: undefined }));
                    }}
                    placeholder="vikram@enterprise.in"
                    className={`w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-1 ${
                      visitErrors.email
                        ? 'border-error focus:border-error focus:ring-error'
                        : 'border-outline-variant focus:border-primary focus:ring-primary'
                    }`}
                  />
                  {visitErrors.email && (
                    <span role="alert" className="font-body text-label-sm text-error">
                      {visitErrors.email}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Phone Number *</span>
                  <input
                    required
                    type="tel"
                    inputMode="tel"
                    aria-invalid={Boolean(visitErrors.phone)}
                    value={visitPhone}
                    onChange={(e) => {
                      setVisitPhone(e.target.value);
                      if (visitErrors.phone) setVisitErrors((p) => ({ ...p, phone: undefined }));
                    }}
                    placeholder="+91 98100 00000"
                    className={`w-full rounded-lg border bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:ring-1 ${
                      visitErrors.phone
                        ? 'border-error focus:border-error focus:ring-error'
                        : 'border-outline-variant focus:border-primary focus:ring-primary'
                    }`}
                  />
                  {visitErrors.phone && (
                    <span role="alert" className="font-body text-label-sm text-error">
                      {visitErrors.phone}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Preferred Date *</span>
                  <input
                    required
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Delegation Size</span>
                  <select
                    value={visitGroupSize}
                    onChange={(e) => setVisitGroupSize(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option>1 Delegate</option>
                    <option>2 – 5 Delegates</option>
                    <option>6 – 12 Delegates</option>
                    <option>12+ Enterprise Audit Team</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Facility Location</span>
                  <select
                    value={visitLocation}
                    onChange={(e) => setVisitLocation(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option>New Delhi HQ &amp; Okhla R&amp;D Plant</option>
                    <option>Mumbai / Pune Regional Demo Center</option>
                    <option>Bengaluru / Chennai Experience Hub</option>
                    <option>Bhopal Central Engineering Hub</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">Primary Visit Focus</span>
                  <select
                    value={visitAgenda}
                    onChange={(e) => setVisitAgenda(e.target.value)}
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  >
                    <option>Hardware Root of Trust Lab, ZTA/DPDP Software &amp; IAM Demo</option>
                    <option>Manufacturing Plant &amp; IP65 Reader Quality Audit</option>
                    <option>Executive Briefing &amp; Director Meeting</option>
                    <option>Trusight BI &amp; SAVIOR Copilot HRMS Deep-Dive</option>
                  </select>
                </label>

                <label className="sm:col-span-2 flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-on-surface">
                    Visitor Notes or Security Requirements (Optional)
                  </span>
                  <textarea
                    rows={2}
                    value={visitNotes}
                    onChange={(e) => setVisitNotes(e.target.value)}
                    placeholder="Mention attendee roles, compliance audit topics, or demo preferences..."
                    className="w-full rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </label>

                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={visitSubmitting}
                    className="px-6 py-3 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors disabled:opacity-60"
                  >
                    {visitSubmitting ? 'Submitting...' : 'Request Company Visit Pass'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Customer Testimonials & Clientele */}
      <section
        id="testimonials"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="flex flex-col gap-gutter-sm max-w-2xl">
          <span className="font-label text-label-md text-primary">Customer Testimonials</span>
          <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
            Trusted by India&apos;s Leading Industrial &amp; Enterprise Teams
          </h2>
          <p className="font-body text-body-lg text-on-surface-variant text-pretty">
            Hear how HR directors, plant heads, and IT security leaders run mission-critical
            workforce operations on SAVIOR.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          {TESTIMONIALS.map((t) => (
            <article
              key={t.tag}
              className="bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-mono-sm text-primary">{t.tag}</span>
                  <span className="material-symbols-outlined text-title-lg text-tertiary" aria-hidden="true">
                    format_quote
                  </span>
                </div>
                <p className="font-body text-body-lg text-on-surface text-pretty">{t.quote}</p>
              </div>
              <div className="pt-gutter-sm border-t border-outline-variant flex flex-col">
                <span className="font-label text-label-lg text-on-surface">{t.role}</span>
                <span className="font-body text-body-md text-on-surface-variant">{t.org}</span>
              </div>
            </article>
          ))}
        </div>

        {/* Unboxed Architectural Clientele Strip */}
        <div className="pt-gutter-md flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-sm text-on-surface-variant">
              Selected Enterprise Clientele
            </span>
            <Link
              to="/clients-solutions"
              className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
            >
              View Full Client Directory →
            </Link>
          </div>
          <div className="border border-outline-variant rounded-xl overflow-hidden bg-outline-variant/60 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-[1px]">
            {CLIENTELE_STRIP.map((client) => (
              <div
                key={client}
                className="bg-surface-container-lowest px-3 py-3.5 flex items-center justify-center text-center"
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
