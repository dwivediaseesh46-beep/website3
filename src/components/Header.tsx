import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';
import type { AuthUser } from '../context/SaviorContext';

type MenuItem = { to: string; label: string; desc?: string };

function userRole(user: AuthUser | null): string {
  if (!user) return 'public';
  if (user.role === 'tenantadmin' || user.role === 'admin') return 'admin';
  if (user.profileType === 'visitor' || user.role === 'visitor') return 'visitor';
  if (user.profileType === 'recruitment') return 'recruitment';
  if (user.role === 'viewer') return 'customer';
  return 'public';
}

function adminMenu(): MenuItem[] {
  return [{ to: '/settings', label: 'Admin Console' }];
}

function visitorMenu(): MenuItem[] {
  return [{ to: '/visitor-pass', label: 'Visitor Pass' }];
}

function recruitmentMenu(): MenuItem[] {
  return [{ to: '/recruitment-portal', label: 'Recruitment Portal' }];
}

function customerMenu(): MenuItem[] {
  return [
    { to: '/crm', label: 'CRM' },
    { to: '/support-sales-desk', label: 'Support & Sales' },
    { to: '/amc-support-portal', label: 'AMC Portal' },
    { to: '/contact-us', label: 'Contact' },
  ];
}

const SOLUTIONS_MENU: MenuItem[] = [
  { to: '/ai-solutions-catalog', label: 'AI & ZTA Software Suite', desc: 'Time Office, Payroll, CLMS, AERM & Trusight BI' },
  { to: '/solutions-case-studies', label: 'Industry Case Studies', desc: 'Automotive, Mining, Pharma & Campus deployments' },
  { to: '/self-assessment', label: 'Self-Assessment Sizing', desc: 'Calculate reader counts, database & software stack' },
];

const COMPANY_MENU: MenuItem[] = [
  { to: '/about-us', label: 'About & Heritage', desc: 'STJ Electronics Pvt. Ltd. · Since 1984' },
  { to: '/leadership', label: 'Leadership', desc: 'Board of Directors & Executive Team' },
  { to: '/careers', label: 'Careers', desc: 'Open engineering, sales & field positions' },
  { to: '/employee-zone', label: 'Employee Zone', desc: 'Staff portal, media hub & HR workbench' },
  { to: '/visitor-pass', label: 'Visitor Pass Portal', desc: 'Pre-approved visitor registration & gate pass' },
];

const SUPPORT_MENU: MenuItem[] = [
  { to: '/amc-support-portal', label: 'AMC Support Portal', desc: 'Verify coverage & dispatch regional engineers' },
  { to: '/support-sales-desk', label: 'Sales & Registration Desk', desc: 'Hardware registration & enterprise quotes' },
  { to: '/contact-us', label: 'Contact & Regional Hubs', desc: 'Okhla HQ & 50+ Pan-India service locations' },
];

const MOBILE_PUBLIC_LINKS: MenuItem[] = [
  { to: '/readers-catalog', label: 'Hardware & Readers' },
  { to: '/ai-solutions-catalog', label: 'AI & ZTA Software Suite' },
  { to: '/solutions-case-studies', label: 'Case Studies' },
  { to: '/clients-solutions', label: 'Enterprise Clients' },
  { to: '/self-assessment', label: 'Self-Assessment Sizing' },
  { to: '/about-us', label: 'About & Heritage' },
  { to: '/leadership', label: 'Leadership' },
  { to: '/careers', label: 'Careers' },
  { to: '/employee-zone', label: 'Employee Zone' },
  { to: '/amc-support-portal', label: 'AMC Support Portal' },
  { to: '/support-sales-desk', label: 'Support & Sales Desk' },
  { to: '/contact-us', label: 'Contact Us' },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const { openAiDrawer, currentUser } = useSavior();
  const location = useLocation();

  const role = userRole(currentUser);
  const rolePages =
    role === 'admin'
      ? adminMenu()
      : role === 'visitor'
        ? visitorMenu()
        : role === 'recruitment'
          ? recruitmentMenu()
          : role === 'customer'
            ? customerMenu()
            : MOBILE_PUBLIC_LINKS;

  const isActive = (path: string) => location.pathname === path;

  const renderDropdown = (label: string, items: MenuItem[], key: string) => {
    const active = items.some((item) => isActive(item.to));
    const isOpen = openGroup === key;
    return (
      <div
        key={key}
        className="relative"
        onMouseEnter={() => setOpenGroup(key)}
        onMouseLeave={() => setOpenGroup(null)}
      >
        <button
          type="button"
          onClick={() => setOpenGroup(isOpen ? null : key)}
          className={`inline-flex items-center gap-1 py-1 font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change ${
            active || isOpen
              ? 'text-primary'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
          aria-expanded={isOpen}
          aria-haspopup="menu"
        >
          <span>{label}</span>
          <span className="material-symbols-outlined text-[16px] opacity-65" aria-hidden="true">
            {isOpen ? 'expand_less' : 'expand_more'}
          </span>
        </button>
        {isOpen && (
          <div
            onMouseEnter={() => setOpenGroup(key)}
            className="absolute top-full left-0 pt-2 w-72 z-50"
          >
            <div
              className="bg-surface border border-outline-variant rounded-xl shadow-lg p-1.5"
              role="menu"
            >
              {items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  role="menuitem"
                  onClick={() => setOpenGroup(null)}
                  className={`block rounded-lg px-3 py-2.5 transition-colors duration-state-change ${
                    isActive(item.to)
                      ? 'bg-secondary-container/70 text-primary'
                      : 'text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <div className="font-label text-label-md">{item.label}</div>
                  {item.desc && (
                    <div className="font-body text-xs text-on-surface-variant mt-0.5 line-clamp-1">
                      {item.desc}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-outline-variant/80">
      <div className="max-w-7xl mx-auto px-page-margin h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="font-headline text-xl font-semibold tracking-tight text-on-surface whitespace-nowrap shrink-0 hover:text-primary transition-colors"
        >
          SAVIOR
        </Link>

        {/* Zone 2: 5 concise single-line nav items */}
        {role === 'public' ? (
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            <Link
              to="/readers-catalog"
              className={`font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change py-1 ${
                isActive('/readers-catalog')
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Hardware
            </Link>
            {renderDropdown('Solutions', SOLUTIONS_MENU, 'solutions')}
            <Link
              to="/clients-solutions"
              className={`font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change py-1 ${
                isActive('/clients-solutions')
                  ? 'text-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Clients
            </Link>
            {renderDropdown('Company', COMPANY_MENU, 'company')}
            {renderDropdown('Support', SUPPORT_MENU, 'support')}
          </nav>
        ) : (
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {rolePages.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change py-1 ${
                  isActive(item.to)
                    ? 'text-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        {/* Zone 3: 1 primary action + mobile menu button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => openAiDrawer('all-in-one')}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-primary text-on-primary font-label text-label-md whitespace-nowrap shrink-0 hover:bg-primary-container transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Ask SAVIOR AI
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {mobileOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-outline-variant bg-surface px-page-margin py-4 grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-[75vh] overflow-y-auto"
        >
          {rolePages.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`block rounded-lg px-3 py-2.5 font-label text-label-md transition-colors duration-state-change ${
                isActive(item.to)
                  ? 'text-primary bg-secondary-container/60'
                  : 'text-on-surface-variant hover:text-primary hover:bg-surface-container-low'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
