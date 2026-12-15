import { IMAGES, ZTA_SECURITY_PILLARS } from '../data/saviorData';
import { useSavior } from '../context/SaviorContext';
import { ResilientImage } from '../components/ResilientImage';

export function ReadersCatalogPage() {
  const { quickAskAi } = useSavior();

  return (
    <>
      {/* Hardware Hero Header */}
      <section className="bg-inverse-surface text-inverse-on-surface border-b border-outline-variant/25 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <span className="font-label text-label-md text-inverse-primary">
            100% STJ In-House Engineering · IoT-Enabled · NIST 805 (ZTA) · TLS 1.3 + PQC
          </span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-inverse-on-surface text-balance max-w-4xl">
            IoT-Enabled, DPDP &amp; NIST 805 (ZTA) Biometric Readers
          </h1>
          <p className="font-body text-body-lg text-inverse-on-surface/75 max-w-prose text-pretty">
            Engineered and manufactured solely by STJ Electronics (no third-party OEMs). All STJ
            readers—FT-1xxx/FT2xx/FT3xx Face, 8xxx/88xx/89xx Fingerprint, 7xxx/78xx/79xx Smart
            Card, and SAVIOR Industrial (MB/MX)—are IoT-compliant and NIST 805 Standard Qualified in
            LAN and LAN + Wi-Fi variants.
          </p>
        </div>
      </section>

      {/* Readers Showcase Grid */}
      <section
        id="readers-grid"
        className="max-w-7xl mx-auto px-page-margin py-section flex flex-col gap-gutter-xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md hover:border-primary/50 transition-colors">
            <ResilientImage
              src={IMAGES.readerFaceSmartcard}
              alt="SAVIOR FT-1xxx, FT2xx, and FT3xx Face Recognition and Smart Card Reader"
              fallbackTitle="FT-1xxx / FT2xx / FT3xx"
              className="w-full aspect-[4/3] object-cover object-center rounded-lg border border-outline-variant"
            />
            <header className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary">FT-1xxx / FT2xx / FT3xx</span>
              <h2 className="font-headline text-title-lg text-on-surface">
                Face + Smart Card Reader
              </h2>
            </header>
            <div className="flex-1 flex flex-col gap-gutter-sm">
              <p className="font-body text-body-md text-on-surface-variant">
                Dual-camera AI anti-spoofing facial detection accurate in low or bright light,
                working reliably with respirator masks and spectacles.
              </p>
              <dl className="flex flex-col gap-1 font-mono text-mono-sm text-on-surface-variant tabular-nums pt-gutter-xs border-t border-outline-variant">
                <div className="flex justify-between">
                  <dt>Compliance</dt>
                  <dd className="text-on-surface">IoT · NIST 805 · DPDP</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Security</dt>
                  <dd className="text-on-surface">HW Root + mTLS + PQC</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Network</dt>
                  <dd className="text-on-surface">LAN / LAN + Wi-Fi</dd>
                </div>
              </dl>
            </div>
            <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Request datasheet and LAN vs LAN + Wi-Fi specs for FT-1xxx / FT2xx / FT3xx Face + Smart Card Readers',
                    'recommend'
                  )
                }
                className="font-label text-label-md text-primary hover:underline"
              >
                Ask AI for Datasheet
              </button>
              <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </footer>
          </article>

          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md hover:border-primary/50 transition-colors">
            <ResilientImage
              src={IMAGES.readerFingerprint}
              alt="SAVIOR 8xxx, 88xx, and 89xx Fingerprint and Smart Card Reader"
              fallbackTitle="8xxx / 88xx / 89xx"
              className="w-full aspect-[4/3] object-cover object-center rounded-lg border border-outline-variant"
            />
            <header className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary">8xxx / 88xx / 89xx</span>
              <h2 className="font-headline text-title-lg text-on-surface">
                Smart Card + Fingerprint
              </h2>
            </header>
            <div className="flex-1 flex flex-col gap-gutter-sm">
              <p className="font-body text-body-md text-on-surface-variant">
                DPDP-compliant 1:1 Smart Card &amp; 1:N fingerprint terminals with internal battery
                backup and USB / Wi-Fi / GPRS / LAN connectivity.
              </p>
              <dl className="flex flex-col gap-1 font-mono text-mono-sm text-on-surface-variant tabular-nums pt-gutter-xs border-t border-outline-variant">
                <div className="flex justify-between">
                  <dt>Compliance</dt>
                  <dd className="text-on-surface">IoT · NIST 805 · DPDP</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Backup</dt>
                  <dd className="text-on-surface">Internal Battery + mTLS</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Network</dt>
                  <dd className="text-on-surface">LAN / Wi-Fi / GPRS</dd>
                </div>
              </dl>
            </div>
            <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Compare 8xxx, 88xx, and 89xx Series DPDP-compliant Fingerprint hardware specs',
                    'recommend'
                  )
                }
                className="font-label text-label-md text-primary hover:underline"
              >
                Ask AI for Datasheet
              </button>
              <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </footer>
          </article>

          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md hover:border-primary/50 transition-colors">
            <ResilientImage
              src={IMAGES.readerSmartCard7xxx}
              alt="SAVIOR 7xxx, 78xx, and 79xx Smart Card Access and Attendance Reader"
              fallbackTitle="7xxx / 78xx / 79xx"
              className="w-full aspect-[4/3] object-cover object-center rounded-lg border border-outline-variant"
            />
            <header className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-tertiary">7xxx / 78xx / 79xx</span>
              <h2 className="font-headline text-title-lg text-on-surface">
                DPDP Smart Card Series
              </h2>
            </header>
            <div className="flex-1 flex flex-col gap-gutter-sm">
              <p className="font-body text-body-md text-on-surface-variant">
                Non-duplicatable 13.56 MHz Mifare &amp; DESFire smart card readers for campus doors,
                speed gates, tripod turnstiles, and canteen POS fleets.
              </p>
              <dl className="flex flex-col gap-1 font-mono text-mono-sm text-on-surface-variant tabular-nums pt-gutter-xs border-t border-outline-variant">
                <div className="flex justify-between">
                  <dt>Compliance</dt>
                  <dd className="text-on-surface">IoT · NIST 805 · DPDP</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Security</dt>
                  <dd className="text-on-surface">DESFire EV2/EV3 + mTLS</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Network</dt>
                  <dd className="text-on-surface">LAN / LAN + Wi-Fi</dd>
                </div>
              </dl>
            </div>
            <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Tell me specs for 7xxx / 78xx / 79xx DPDP-compliant Smart Card Readers (LAN & Wi-Fi)',
                    'recommend'
                  )
                }
                className="font-label text-label-md text-primary hover:underline"
              >
                Ask AI for Datasheet
              </button>
              <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </footer>
          </article>

          <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-xl p-gutter-lg flex flex-col gap-gutter-md hover:border-primary/50 transition-colors">
            <ResilientImage
              src={IMAGES.readerIndustrialGate}
              alt="SAVIOR Industrial Reader (MB / MX Series)"
              fallbackTitle="MB / MX Industrial IP65"
              className="w-full aspect-[4/3] object-cover object-center rounded-lg border border-outline-variant"
            />
            <header className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-tertiary">MB / MX Industrial · IP65</span>
              <h2 className="font-headline text-title-lg text-on-surface">
                SAVIOR Industrial Reader
              </h2>
            </header>
            <div className="flex-1 flex flex-col gap-gutter-sm">
              <p className="font-body text-body-md text-on-surface-variant">
                Rugged metallic IP65 enclosure (500–10,000 users) with internal battery backup,
                bilingual audio voice prompts, pendrive, GPRS, LAN &amp; Wi-Fi.
              </p>
              <dl className="flex flex-col gap-1 font-mono text-mono-sm text-on-surface-variant tabular-nums pt-gutter-xs border-t border-outline-variant">
                <div className="flex justify-between">
                  <dt>Compliance</dt>
                  <dd className="text-on-surface">IP65 · NIST 805 · DPDP</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Security</dt>
                  <dd className="text-on-surface">HW Root + mTLS + PQC</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Network</dt>
                  <dd className="text-on-surface">LAN / Wi-Fi / GPRS</dd>
                </div>
              </dl>
            </div>
            <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  void quickAskAi(
                    'Tell me specs for SAVIOR Industrial Reader (MB / MX Series) supporting LAN / LAN + Wi-Fi, DPDP, and ZTA',
                    'recommend'
                  )
                }
                className="font-label text-label-md text-primary hover:underline"
              >
                Ask AI for Datasheet
              </button>
              <span className="material-symbols-outlined text-primary text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </footer>
          </article>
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
              Hardware Specification &amp; Zero-Trust Matrix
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
                    Series / Model
                  </th>
                  <th className="px-gutter-lg py-gutter-md font-label text-label-md text-on-surface">
                    Verification Mode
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
                <tr>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary">
                    FT-1xxx / FT2xx / FT3xx
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    Face 1:N (Mask/Low-Light) + Smart Card
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    LAN / LAN + Wi-Fi · TLS 1.2/1.3 mTLS · HW Root
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    IoT · NIST 805 (ZTA) · DPDP · PQC
                  </td>
                </tr>
                <tr>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary">
                    8xxx / 88xx / 89xx
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    1:1 Card + 1:N Finger + Battery Backup
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    LAN / Wi-Fi / GPRS / USB · mTLS · HW Root
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    IoT · NIST 805 (ZTA) · DPDP · PQC
                  </td>
                </tr>
                <tr>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary">
                    7xxx / 78xx / 79xx
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    13.56 MHz Mifare / DESFire Card
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    LAN / LAN + Wi-Fi · Wiegand / OSDP · mTLS
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    IoT · NIST 805 (ZTA) · DPDP · PQC
                  </td>
                </tr>
                <tr>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-md text-primary">
                    Industrial Reader (MB / MX)
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
                    Card + Biometric + Battery + Voice Prompts
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-body text-body-md text-on-surface-variant">
                    LAN / Wi-Fi / GPRS / Pendrive · TLS 1.3 mTLS
                  </td>
                  <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    IP65 · NIST 805 (ZTA) · DPDP · PQC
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
