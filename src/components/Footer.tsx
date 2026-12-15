import { Link } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';
import { IMAGES } from '../data/saviorData';

export function Footer() {
  const { openAiDrawer } = useSavior();

  return (
    <footer className="bg-inverse-surface text-inverse-on-surface border-t border-white/10">
      <div className="max-w-7xl mx-auto px-page-margin py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-4 flex flex-col gap-4">
          <div className="inline-flex items-center self-start bg-white rounded-lg px-3 py-1.5">
            <img
              src={IMAGES.logo}
              alt="SAVIOR Access and Attendance official logo by STJ Electronics"
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain"
            />
          </div>
          <p className="font-body text-body-md text-inverse-on-surface/75 max-w-sm leading-relaxed">
            Indigenous biometric hardware, Zero-Trust Time Office, Payroll, CLMS, and Trusight BI
            engineered in-house by STJ Electronics Pvt. Ltd. across 30,000+ Indian sites.
          </p>
          <div className="flex flex-col gap-1 font-body text-body-md text-inverse-on-surface/75">
            <span>X-51, Okhla Industrial Area Phase-2, New Delhi - 110020</span>
            <span className="font-mono text-mono-sm text-inverse-primary tabular-nums">
              +91 11 4981 6000 · +91 11 6564 6000
            </span>
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col gap-2.5">
          <span className="font-label text-label-lg text-inverse-on-surface pb-1">Hardware</span>
          <Link to="/readers-catalog" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            FT-1xxx / FT2xx Face
          </Link>
          <Link to="/readers-catalog" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            8xxx / 88xx Fingerprint
          </Link>
          <Link to="/readers-catalog" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            7xxx / 78xx Smart Card
          </Link>
          <Link to="/readers-catalog" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Industrial MB / MX
          </Link>
        </div>

        <div className="md:col-span-3 flex flex-col gap-2.5">
          <span className="font-label text-label-lg text-inverse-on-surface pb-1">Software &amp; Tools</span>
          <Link to="/ai-solutions-catalog" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Time Office (TOS) &amp; Payroll
          </Link>
          <Link to="/ai-solutions-catalog" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            AERM &amp; Contract Labour (CLMS)
          </Link>
          <Link to="/self-assessment" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Architecture Self-Assessment
          </Link>
          <Link to="/solutions-case-studies" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Industry Case Studies
          </Link>
          <Link to="/clients-solutions" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Enterprise Clients
          </Link>
        </div>

        <div className="md:col-span-3 flex flex-col gap-2.5">
          <span className="font-label text-label-lg text-inverse-on-surface pb-1">Company &amp; Support</span>
          <Link to="/about-us" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            About STJ &amp; Policies
          </Link>
          <Link to="/about-us#company-visit" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Schedule Factory Visit
          </Link>
          <Link to="/employee-zone" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            Employee Zone &amp; Portals
          </Link>
          <Link to="/amc-support-portal" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
            AMC &amp; Field Engineer Support
          </Link>
          <Link to="/contact-us" className="font-body text-body-md text-inverse-on-surface/70 hover:text-inverse-on-surface transition-colors">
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
            <span>sales@saviorstj.com</span>
            <span>support@saviorstj.com</span>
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
