import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IMAGES, ZTA_SECURITY_PILLARS } from '../data/saviorData';
import { useSavior } from '../context/SaviorContext';
import { ResilientImage } from '../components/ResilientImage';

type ReaderCategory = 'all' | 'face' | 'fingerprint' | 'smartcard' | 'industrial' | 'vision-mobile';

interface ReaderCatalogItem {
  id: Exclude<ReaderCategory, 'all' | 'vision-mobile'>;
  series: string;
  title: string;
  basketName: string;
  image: string;
  alt: string;
  description: string;
  userCapacity: string;
  recordCapacity: string;
  compliance: string;
  network: string;
  verificationMode: string;
  matrixConnectivity: string;
  matrixCompliance: string;
  askPrompt: string;
  accent?: 'primary' | 'tertiary';
}

const READERS: ReaderCatalogItem[] = [
  {
    id: 'face',
    series: 'FT-1xxx / FT2xx / FT3xx',
    title: 'Face + Smart Card Reader',
    basketName: 'Face + Smart Card Readers',
    image: IMAGES.readerFaceSmartcard,
    alt: 'SAVIOR FT-1xxx, FT2xx, and FT3xx Face Recognition and Smart Card Reader',
    description:
      'Dual-camera AI anti-spoofing facial detection supporting 500 to 1,00,000 (1 Lakh) faces and 1,30,000 offline records—accurate in low light, masks, and spectacles.',
    userCapacity: '500 / 1K / 3K / 5K / 10K / 30K / 50K / 1L',
    recordCapacity: '1,30,000 (1.3 Lakh) Records',
    compliance: 'IoT · NIST 805 · DPDP · TEC · BIS',
    network: 'LAN / LAN + Wi-Fi · HW Root + PQC',
    verificationMode: 'Face 1:N (Up to 1L Faces) + Smart Card',
    matrixConnectivity: 'LAN / LAN + Wi-Fi · TLS 1.2/1.3 mTLS · HW Root',
    matrixCompliance: '1.3L Records · NIST 805 · DPDP · TEC · BIS · PQC',
    askPrompt:
      'Explain FT-1xxx / FT2xx / FT3xx Face Reader capacity tiers (500 to 1 Lakh faces) and 1.3 Lakh records storage',
    accent: 'primary',
  },
  {
    id: 'fingerprint',
    series: '8xxx / 88xx / 89xx',
    title: 'Smart Card + Fingerprint',
    basketName: 'Fingerprint / Smart Card Readers',
    image: IMAGES.readerFingerprint,
    alt: 'SAVIOR 8xxx, 88xx, and 89xx Fingerprint and Smart Card Reader',
    description:
      'DPDP-compliant 1:1 Smart Card & 1:N live-finger terminals engineered in 500, 3,000, 5,000, and 10,000 user capacities with battery backup and USB / Wi-Fi / GPRS / LAN.',
    userCapacity: '500 / 3,000 / 5,000 / 10,000 Users',
    recordCapacity: 'High-Retention Encrypted Logs',
    compliance: 'IoT · NIST 805 · DPDP · TEC · BIS',
    network: 'LAN / Wi-Fi / GPRS · Battery Backup',
    verificationMode: '1:1 Card + 1:N Finger (500–10K Users)',
    matrixConnectivity: 'LAN / Wi-Fi / GPRS / USB · mTLS · Battery',
    matrixCompliance: 'IoT · NIST 805 · DPDP · TEC · BIS · PQC',
    askPrompt: 'Compare 8xxx, 88xx, and 89xx Fingerprint readers across 500, 3000, 5000, and 10000 user capacities',
    accent: 'primary',
  },
  {
    id: 'smartcard',
    series: '7xxx / 78xx / 79xx',
    title: 'DPDP Smart Card Series',
    basketName: '7xxx / 78xx / 79xx Smart Card Series',
    image: IMAGES.readerSmartCard7xxx,
    alt: 'SAVIOR 7xxx, 78xx, and 79xx Smart Card Access and Attendance Reader',
    description:
      'Non-duplicatable 13.56 MHz Mifare & DESFire readers with 1,30,000 (1.3 Lakh) offline transaction capacity for campus doors, speed gates, turnstiles, and canteen POS.',
    userCapacity: 'Multi-Site Enterprise Roster',
    recordCapacity: '1,30,000 (1.3 Lakh) Transactions',
    compliance: 'IoT · NIST 805 · DPDP · TEC · BIS',
    network: 'LAN / LAN + Wi-Fi · DESFire EV2/EV3',
    verificationMode: '13.56 MHz Mifare / DESFire Card',
    matrixConnectivity: 'LAN / LAN + Wi-Fi · Wiegand / OSDP · mTLS',
    matrixCompliance: '1.3L Txns · NIST 805 · DPDP · TEC · BIS · PQC',
    askPrompt:
      'Share specs for 7xxx / 78xx / 79xx Smart Card Readers with 1.3 Lakh transaction capacity',
    accent: 'tertiary',
  },
  {
    id: 'industrial',
    series: 'MB / MX Industrial · IP65',
    title: 'SAVIOR Industrial Reader',
    basketName: 'SAVIOR Industrial Reader (MB / MX)',
    image: IMAGES.readerIndustrialGate,
    alt: 'SAVIOR Industrial Reader (MB / MX Series)',
    description:
      'Rugged metallic IP65 enclosure (500–10,000 users) built for harsh factories & mines with internal battery backup, bilingual voice prompts, pendrive, GPRS, LAN & Wi-Fi.',
    userCapacity: '500 – 10,000 Industrial Users',
    recordCapacity: 'Non-Volatile Offline Buffer',
    compliance: 'IP65 · NIST 805 · DPDP · TEC · BIS',
    network: 'LAN / Wi-Fi / GPRS · HW Root + PQC',
    verificationMode: 'Card + Biometric + Battery + Voice Prompts',
    matrixConnectivity: 'LAN / Wi-Fi / GPRS / Pendrive · TLS 1.3 mTLS',
    matrixCompliance: 'IP65 · NIST 805 · DPDP · TEC · BIS · PQC',
    askPrompt:
      'Tell me specs for SAVIOR Industrial Reader (MB / MX Series) supporting 500–10,000 users and IP65',
    accent: 'tertiary',
  },
];

interface VisionMobileSystem {
  id: string;
  code: string;
  title: string;
  basketName: string;
  icon: string;
  description: string;
  highlights: { label: string; value: string }[];
  askPrompt: string;
}

const VISION_MOBILE_SYSTEMS: VisionMobileSystem[] = [
  {
    id: 'cctv-attendance',
    code: 'AI Vision · Existing IP Cameras',
    title: 'CCTV-Based Attendance Monitoring System',
    basketName: 'CCTV-Based Attendance Monitoring System',
    icon: 'videocam',
    description:
      'Converts standard RTSP/ONVIF IP CCTV camera feeds at entry corridors, shop floors, and gates into automated facial attendance logs, tailgating alerts, and live zone occupancy tracking without forcing queue stops.',
    highlights: [
      { label: 'Capture Mode', value: 'Passive Multi-Face Recognition on Live CCTV Streams' },
      { label: 'Alerts & Audit', value: 'Tailgating Detection · Zone Occupancy · Time Office Sync' },
      { label: 'Deployment', value: 'Works with Existing IP Cameras · Edge NPU / On-Premises' },
    ],
    askPrompt: 'Explain SAVIOR CCTV-Based Attendance Monitoring System architecture and camera requirements',
  },
  {
    id: 'mobile-tablet-face',
    code: 'iOS · Android · Kiosk Tablets',
    title: 'Mobile-Based & Tablet-Based Face Attendance System',
    basketName: 'Mobile & Tablet Face Attendance System',
    icon: 'tablet_android',
    description:
      'Dual-mode AI facial attendance built for distributed workforces: native SAVIOR Copilot mobile app (with polygon GPS geo-fencing and liveness detection) plus stationary Tablet Kiosk mode for lobbies, school buses, depots, and pop-up project sites.',
    highlights: [
      { label: 'Mobile Mode', value: 'GPS Geo-Fenced Selfie Liveness · Mock-GPS Rejection' },
      { label: 'Tablet Kiosk Mode', value: 'Wall / Desk Stand 1:N Rapid Face Punch for Sites & Branches' },
      { label: 'Sync & Security', value: 'Offline Encrypted Queue · Instant Time Office & Payroll Sync' },
    ],
    askPrompt: 'Compare SAVIOR Mobile-Based vs Tablet-Based Face Attendance System deployment options',
  },
];

const FILTER_OPTIONS: { id: ReaderCategory; label: string }[] = [
  { id: 'all', label: 'All Systems (6)' },
  { id: 'face', label: 'Face (500–1L)' },
  { id: 'fingerprint', label: 'Fingerprint (500–10K)' },
  { id: 'smartcard', label: 'Smart Card (1.3L Txns)' },
  { id: 'industrial', label: 'Industrial IP65' },
  { id: 'vision-mobile', label: 'CCTV, Mobile & Tablet' },
];

export function ReadersCatalogPage() {
  const { quickAskAi, quoteBasket, toggleBasketItem } = useSavior();
  const [selectedCategory, setSelectedCategory] = useState<ReaderCategory>('all');

  const showHardwareGrid = selectedCategory !== 'vision-mobile';
  const showVisionMobile = selectedCategory === 'all' || selectedCategory === 'vision-mobile';

  const visibleReaders =
    selectedCategory === 'all' || selectedCategory === 'vision-mobile'
      ? READERS
      : READERS.filter((reader) => reader.id === selectedCategory);

  return (
    <>
      {/* Hardware Hero Header */}
      <section className="bg-inverse-surface text-inverse-on-surface border-b border-outline-variant/25 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <span className="font-mono text-mono-sm text-inverse-primary">
            100% STJ In-House · Face (500–1L / 1.3L Records) · Fingerprint (500–10K) · Smart Card (1.3L Txns) · CCTV &amp; Mobile/Tablet Face
          </span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-inverse-on-surface text-balance max-w-4xl">
            IoT Biometric Readers, CCTV &amp; Mobile/Tablet Face Attendance
          </h1>
          <p className="font-body text-body-lg text-inverse-on-surface/80 max-w-prose text-pretty">
            Engineered in-house by STJ Electronics (zero third-party OEMs): FT-1xxx/FT2xx/FT3xx
            Face readers scaling from 500 to 1,00,000 (1 Lakh) faces with 1,30,000 (1.3 Lakh)
            records, 8xxx/88xx/89xx Fingerprint readers (500–10,000 users), 7xxx/78xx Smart Card
            readers (1.3 Lakh transactions), plus AI CCTV &amp; Mobile/Tablet Face Attendance.
          </p>
        </div>
      </section>

      {/* Readers & Vision Attendance Catalog */}
      <section
        id="readers-grid"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        {/* Filter + Quote Selection Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline-variant pb-gutter-md">
          <div
            role="tablist"
            aria-label="Filter biometric reader and vision series"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface-container border border-outline-variant"
          >
            {FILTER_OPTIONS.map((opt) => {
              const active = selectedCategory === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(opt.id)}
                  className={`px-3.5 py-1.5 rounded-md font-label text-label-md whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {quoteBasket.length > 0 && (
            <div className="flex items-center gap-3">
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {quoteBasket.length} {quoteBasket.length === 1 ? 'system' : 'systems'} selected for quote
              </span>
              <Link
                to="/#crm-enquiry"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap"
              >
                <span>Proceed to Quote</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
          )}
        </div>

        {/* Dedicated Hardware Terminals Grid */}
        {showHardwareGrid && (
          <div
            className={`grid gap-gutter-lg items-stretch ${
              visibleReaders.length === 1
                ? 'grid-cols-1 max-w-xl'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {visibleReaders.map((reader) => {
              const inBasket = quoteBasket.includes(reader.basketName);
              return (
                <article
                  key={reader.id}
                  className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md hover:border-primary/50 transition-colors"
                >
                  <ResilientImage
                    src={reader.image}
                    alt={reader.alt}
                    fallbackTitle={reader.series}
                    className="w-full aspect-[4/3] object-cover object-center rounded-lg border border-outline-variant"
                  />
                  <header className="flex flex-col gap-1">
                    <span
                      className={`font-mono text-mono-sm ${
                        reader.accent === 'tertiary' ? 'text-tertiary' : 'text-primary'
                      }`}
                    >
                      {reader.series}
                    </span>
                    <h2 className="font-headline text-title-lg text-on-surface">{reader.title}</h2>
                  </header>
                  <div className="flex-1 flex flex-col gap-gutter-sm">
                    <p className="font-body text-body-md text-on-surface-variant">
                      {reader.description}
                    </p>
                    <dl className="flex flex-col gap-1 font-mono text-mono-sm text-on-surface-variant tabular-nums pt-gutter-xs border-t border-outline-variant">
                      <div className="flex justify-between gap-2">
                        <dt>Capacity</dt>
                        <dd className="text-on-surface text-right">{reader.userCapacity}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Log Store</dt>
                        <dd className="text-on-surface text-right">{reader.recordCapacity}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt>Network</dt>
                        <dd className="text-on-surface text-right">{reader.network}</dd>
                      </div>
                    </dl>
                  </div>
                  <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleBasketItem(reader.basketName)}
                      className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                        inBasket ? 'text-success' : 'text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {inBasket ? 'check_circle' : 'add_circle_outline'}
                      </span>
                      <span>{inBasket ? 'In Quote' : 'Add to Quote'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void quickAskAi(reader.askPrompt, 'recommend')}
                      className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline whitespace-nowrap"
                    >
                      <span>Datasheet</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        )}

        {/* CCTV-Based & Mobile / Tablet-Based Face Attendance Systems */}
        {showVisionMobile && (
          <div className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary">
                Camera-Based &amp; Distributed Endpoint Attendance
              </span>
              <h2 className="font-headline text-headline-sm text-on-surface">
                CCTV Attendance Monitoring &amp; Mobile / Tablet Face Attendance Systems
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
              {VISION_MOBILE_SYSTEMS.map((sys) => {
                const inBasket = quoteBasket.includes(sys.basketName);
                return (
                  <article
                    key={sys.id}
                    className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-xl flex flex-col justify-between gap-gutter-md hover:border-primary/50 transition-colors"
                  >
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-mono-sm text-primary">{sys.code}</span>
                        <span
                          className="material-symbols-outlined text-primary text-title-lg"
                          aria-hidden="true"
                        >
                          {sys.icon}
                        </span>
                      </div>
                      <h3 className="font-headline text-headline-sm text-on-surface">{sys.title}</h3>
                      <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                        {sys.description}
                      </p>
                      <dl className="flex flex-col gap-1.5 pt-gutter-sm border-t border-outline-variant font-mono text-mono-sm">
                        {sys.highlights.map((h) => (
                          <div key={h.label} className="flex flex-wrap justify-between gap-2">
                            <dt className="text-on-surface-variant">{h.label}</dt>
                            <dd className="text-on-surface text-right">{h.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleBasketItem(sys.basketName)}
                        className={`inline-flex items-center gap-1 font-label text-label-md whitespace-nowrap transition-colors ${
                          inBasket ? 'text-success' : 'text-on-surface-variant hover:text-primary'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          {inBasket ? 'check_circle' : 'add_circle_outline'}
                        </span>
                        <span>{inBasket ? 'In Quote' : 'Add to Quote'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void quickAskAi(sys.askPrompt, 'demo')}
                        className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline whitespace-nowrap"
                      >
                        <span>Explore Architecture</span>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          arrow_forward
                        </span>
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Industrial Turnstile & Access Gate Deployment Visual */}
        <div className="bg-surface-container-low border border-outline-variant rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 relative min-h-56 lg:min-h-72 overflow-hidden">
            <ResilientImage
              src={IMAGES.factoryTurnstile}
              alt="High-throughput industrial lobby equipped with SAVIOR stainless tripod turnstiles and biometric terminals"
              fallbackTitle="Industrial Turnstile Integration"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="lg:col-span-5 p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-2">
              <span className="font-mono text-mono-sm text-primary">
                Turnkey Gate &amp; Relay Engineering
              </span>
              <h2 className="font-headline text-headline-sm text-on-surface text-balance">
                Direct Turnstile, Flap Barrier &amp; Boom Gate Integration
              </h2>
              <p className="font-body text-body-md text-on-surface-variant leading-relaxed">
                Every SAVIOR reader provides dry-contact relay triggers, Wiegand/OSDP lines, and
                1.3 Lakh+ non-volatile record buffers for zero-downtime plant shift handovers
                across 30,000+ active deployments.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-gutter-sm border-t border-outline-variant">
              <Link
                to="/self-assessment"
                className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
              >
                Calculate Terminal Count →
              </Link>
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Size biometric readers and tripod turnstiles for a 3-shift manufacturing plant gate',
                    'recommend'
                  )
                }
                className="px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md hover:bg-primary-container transition-colors whitespace-nowrap"
              >
                Consult Gate Engineer
              </button>
            </div>
          </div>
        </div>

        {/* Defense-Grade Zero-Trust Hardware Security Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {ZTA_SECURITY_PILLARS.map((pillar) => (
            <article
              key={pillar.title}
              className="h-full bg-surface-container-low border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-mono-sm text-primary">{pillar.code}</span>
                <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                  {pillar.icon}
                </span>
              </div>
              <h3 className="font-headline text-title-md text-on-surface">{pillar.title}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{pillar.detail}</p>
            </article>
          ))}
        </div>

        {/* Technical Comparison Table */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Hardware Capacity &amp; Zero-Trust Specification Matrix
            </h2>
            <span className="font-mono text-mono-sm text-primary">
              100% STJ In-House · IoT · NIST 805 (ZTA) · DPDP + PQC
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low">
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">
                    Series / System
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">
                    User / Transaction Capacity
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">
                    Connectivity &amp; Security
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">
                    IoT &amp; Compliance
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {READERS.map((reader) => {
                  const highlighted =
                    selectedCategory !== 'all' && selectedCategory === reader.id;
                  return (
                    <tr
                      key={reader.id}
                      className={
                        highlighted
                          ? 'bg-secondary-container/35'
                          : 'hover:bg-surface-container-low/60 transition-colors'
                      }
                    >
                      <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary whitespace-nowrap">
                        {reader.series}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface tabular-nums">
                        {reader.userCapacity} · {reader.recordCapacity}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                        {reader.matrixConnectivity}
                      </td>
                      <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {reader.matrixCompliance}
                      </td>
                    </tr>
                  );
                })}
                <tr
                  className={
                    selectedCategory === 'vision-mobile'
                      ? 'bg-secondary-container/35'
                      : 'hover:bg-surface-container-low/60 transition-colors'
                  }
                >
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary whitespace-nowrap">
                    CCTV Attendance AI
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    Existing IP CCTV Cameras · Continuous Multi-Face Detection
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    RTSP / ONVIF · Edge NPU / Time Office Live Stream
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant">
                    DPDP · Anti-Tailgating · ZTA Ready
                  </td>
                </tr>
                <tr
                  className={
                    selectedCategory === 'vision-mobile'
                      ? 'bg-secondary-container/35'
                      : 'hover:bg-surface-container-low/60 transition-colors'
                  }
                >
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary whitespace-nowrap">
                    Mobile &amp; Tablet Face
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    Field Mobile (GPS Geo-Fence) &amp; Lobby Tablet Kiosk (1:N Face)
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    4G/5G / Wi-Fi · Offline Buffer · TLS 1.3 + Liveness AI
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant">
                    iOS / Android · Mock-GPS Guard · DPDP
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
