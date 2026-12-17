import { Link } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';

export function Footer() {
  const { openAiDrawer } = useSavior();

  return (
    <footer className="bg-inverse-surface text-inverse-on-surface border-t border-white/10">
      <div className="max-w-7xl mx-auto px-page-margin py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Link
              to="/"
              className="font-headline text-2xl font-semibold tracking-tight text-white hover:text-inverse-primary transition-colors self-start"
            >
              SAVIOR
            </Link>
            <span className="font-mono text-mono-sm text-inverse-primary">
              STJ Electronics Pvt. Ltd. · Since 1984
            </span>
          </div>
          <p className="font-body text-body-md text-inverse-on-surface/75 max-w-sm leading-relaxed">
            Indigenous biometric hardware, Zero-Trust Time Office, Payroll, CLMS, and Trusight BI
            engineered in-house across 30,000+ active Indian deployments.
          </p>
          <div className="flex flex-col gap-1.5 pt-1 font-body text-body-md text-inverse-on-surface/75">
            <span>X-51, Okhla Industrial Area Phase-2, New Delhi - 110020</span>
            <div className="flex flex-wrap items-center gap-x-2 font-mono text-mono-sm text-inverse-primary tabular-nums">
              <a href="tel:+911149816000" className="hover:underline">
                +91 11 4981 6000
              </a>
              <span aria-hidden="true">·</span>
              <a href="tel:+911165646000" className="hover:underline">
                +91 11 6564 6000
              </a>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col gap-2.5">
          <span className="font-label text-label-lg text-white pb-1 border-b border-white/10">
            Hardware
          </span>
          <Link
            to="/readers-catalog"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            FT-1xxx / FT2xx Face
          </Link>
          <Link
            to="/readers-catalog"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            8xxx / 88xx Fingerprint
          </Link>
          <Link
            to="/readers-catalog"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            7xxx / 78xx Smart Card
          </Link>
          <Link
            to="/readers-catalog"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Industrial MB / MX
          </Link>
        </div>

        <div className="md:col-span-3 flex flex-col gap-2.5">
          <span className="font-label text-label-lg text-white pb-1 border-b border-white/10">
            Software &amp; Tools
          </span>
          <Link
            to="/ai-solutions-catalog"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Time Office (TOS) &amp; Payroll
          </Link>
          <Link
            to="/ai-solutions-catalog"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            AERM &amp; Contract Labour (CLMS)
          </Link>
          <Link
            to="/self-assessment"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Architecture Self-Assessment
          </Link>
          <Link
            to="/solutions-case-studies"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Industry Case Studies
          </Link>
          <Link
            to="/clients-solutions"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Enterprise Clients
          </Link>
        </div>

        <div className="md:col-span-3 flex flex-col gap-2.5">
          <span className="font-label text-label-lg text-white pb-1 border-b border-white/10">
            Company &amp; Support
          </span>
          <Link
            to="/about-us"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            About STJ &amp; Policies
          </Link>
          <Link
            to="/about-us#company-visit"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Schedule Factory Visit
          </Link>
          <Link
            to="/employee-zone"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Employee Zone &amp; Portals
          </Link>
          <Link
            to="/amc-support-portal"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            AMC &amp; Field Engineer Support
          </Link>
          <Link
            to="/contact-us"
            className="font-body text-body-md text-inverse-on-surface/75 hover:text-white transition-colors"
          >
            Contact Us &amp; Regional Hubs
          </Link>
          <button
            type="button"
            onClick={() => openAiDrawer('amc')}
            className="text-left font-body text-body-md text-inverse-primary hover:underline transition-colors"
          >
            Ask SAVIOR AI Desk
          </button>
          <div className="pt-2 flex flex-col gap-0.5 font-mono text-mono-sm text-inverse-on-surface/75">
            <a href="mailto:sales@saviorstj.com" className="hover:text-white transition-colors">
              sales@saviorstj.com
            </a>
            <a href="mailto:support@saviorstj.com" className="hover:text-white transition-colors">
              support@saviorstj.com
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-page-margin py-5 flex flex-wrap items-center justify-between gap-4 font-body text-body-md text-inverse-on-surface/65">
          <span>STJ Electronics Pvt. Ltd. · Established 1984 · saviorstj.com</span>
          <span>ISO 9001:2015 · ISO 20000:2011 · ISO 27001:2013 · CRISIL SE1A</span>
        </div>
      </div>
    </footer>
  );
}
