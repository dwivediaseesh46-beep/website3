import { EmployeeZoneSection } from '../components/EmployeeZoneSection';

export function EmployeeZonePage() {
  return (
    <>
      <section className="bg-inverse-surface text-inverse-on-surface border-b border-white/10 py-gutter-xl">
        <div className="max-w-7xl mx-auto px-page-margin flex flex-col gap-gutter-md">
          <span className="font-mono text-mono-sm text-inverse-primary uppercase tracking-wider">
            STJ ELECTRONICS · EMPLOYEE ZONE · MEDIA PORTAL
          </span>
          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-balance max-w-4xl">
            Employee Zone: Team Photos, Videos &amp; Field Media
          </h1>
          <p className="font-body text-body-lg text-inverse-on-surface/75 max-w-prose text-pretty">
            Upload and showcase plant commissioning photos, training videos, technical walk-throughs,
            and departmental files across STJ Electronics&apos; 50+ regional hubs.
          </p>
        </div>
      </section>

      <EmployeeZoneSection />
    </>
  );
}
