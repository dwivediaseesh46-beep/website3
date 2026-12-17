import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSavior } from '../context/SaviorContext';
import type { AuthUser } from '../context/SaviorContext';
import { MODULES, OPS_GROUPS, isModuleEnabled } from '../modules/registry';
import { motion, AnimatePresence } from 'motion/react';

type MenuItem = { to: string; label: string; desc?: string };

// ========================================================================
// Theme (Dark Mode)
// ========================================================================

type Theme = 'light' | 'dark' | 'system';

function getStoredTheme(): Theme {
  if (typeof localStorage === 'undefined') return 'system';
  const stored = localStorage.getItem('savior-theme');
  return (stored as Theme) ?? 'system';
}

function resolveTheme(stored: Theme): 'light' | 'dark' {
  if (stored === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
  return stored;
}

function applyTheme(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

// ========================================================================

function userRole(user: AuthUser | null): string {
  if (!user) return 'public';
  if (user.role === 'tenantadmin' || user.role === 'admin' || user.role === 'approver') return 'admin';
  if (user.profileType === 'visitor' || user.role === 'visitor') return 'visitor';
  if (user.profileType === 'recruitment') return 'recruitment';
  if (user.role === 'customer' || user.role === 'viewer') return 'customer';
  if (user.role === 'vendor') return 'vendor';
  return 'public';
}

function isOpsRole(user: AuthUser | null): boolean {
  return Boolean(
    user &&
      (user.role === 'tenantadmin' || user.role === 'admin' || user.role === 'approver')
  );
}

// Ops + candidate menus derive from the central module registry
// (src/modules/registry.tsx) — plug/unplug modules there only.
function moduleMenuItems(group: string): MenuItem[] {
  return MODULES.filter((m) => m.opsGroup === group && isModuleEnabled(m))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((m) => ({ to: m.path, label: m.label ?? m.id, desc: m.desc }));
}

const OPS_MENUS: Array<{ label: string; key: string; items: MenuItem[] }> = OPS_GROUPS.map((g) => ({
  label: g.label,
  key: g.key,
  items: moduleMenuItems(g.key),
})).filter((g) => g.items.length > 0);

function adminMenu(): MenuItem[] {
  return [...OPS_MENUS.flatMap((g) => g.items), { to: '/contact-us', label: 'Contact Us' }];
}

function visitorMenu(): MenuItem[] {
  return [{ to: '/visitor-pass', label: 'Visitor Pass' }];
}

function recruitmentMenu(): MenuItem[] {
  return MODULES.filter((m) => m.access === 'candidate' && m.candidateMenu && isModuleEnabled(m))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((m) => ({ to: m.path, label: m.label ?? m.id }));
}

function vendorMenu(): MenuItem[] {
  return [
    { to: '/vendor', label: 'Vendor Portal' },
    { to: '/vendor/register', label: 'Vendor Registration' },
    { to: '/vendor/login', label: 'Vendor Login' },
    { to: '/support-sales-desk', label: 'Support & Sales' },
    { to: '/contact-us', label: 'Contact' },
  ];
}

function customerMenu(): MenuItem[] {
  return [
    { to: '/crm', label: 'CRM' },
    { to: '/support-sales-desk', label: 'Support & Sales' },
    { to: '/amc-support-portal', label: 'AMC Portal' },
    { to: '/contact-us', label: 'Contact' },
    { to: '/vendor/register', label: 'Vendor Registration' },
    { to: '/vendor/login', label: 'Vendor Login' },
  ];
}

// Public marketing menus derive from the module registry — disabling a
// module removes it from routes AND every menu in one switch.
function marketingItems(group: string): MenuItem[] {
  return MODULES.filter((m) => m.marketingMenus?.includes(group) && isModuleEnabled(m))
    .sort((a, b) => (a.menuOrders?.[group] ?? 99) - (b.menuOrders?.[group] ?? 99))
    .map((m) => ({ to: m.path, label: m.label ?? m.id, desc: m.desc }));
}

function dedupeMenuItems(items: MenuItem[]): MenuItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.to)) return false;
    seen.add(item.to);
    return true;
  });
}

const SOLUTIONS_MENU: MenuItem[] = marketingItems('solutions');
const COMPANY_MENU: MenuItem[] = dedupeMenuItems([
  ...marketingItems('company'),
  { to: '/contact-us', label: 'Contact & Regional Hubs', desc: 'Okhla HQ & 50+ Pan-India service locations' },
  { to: '/all-modules', label: 'All Modules Directory', desc: 'Complete module & forms registry' },
]);
const RECRUITMENT_MENU: MenuItem[] = marketingItems('recruitment');
const SUPPORT_PORTALS_MENU: MenuItem[] = dedupeMenuItems([
  ...marketingItems('support'),
  ...marketingItems('contact').filter((item) => item.to !== '/contact-us'),
]);

const MOBILE_PUBLIC_LINKS: MenuItem[] = MODULES.filter((m) => m.mobileMenu && isModuleEnabled(m))
  .sort((a, b) => (a.mobileOrder ?? 99) - (b.mobileOrder ?? 99))
  .map((m) => ({ to: m.path, label: m.mobileLabel ?? m.label ?? m.id, desc: m.desc }));

const dropdownVariants: any = {
  hidden: { opacity: 0, y: -8, pointerEvents: 'none' },
  visible: { opacity: 1, y: 0, pointerEvents: 'auto', transition: { duration: 0.18 } },
};

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(getStoredTheme);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const { openAiDrawer, currentUser } = useSavior();
  const location = useLocation();

  // Initialize theme on mount
  useEffect(() => {
    const resolved = resolveTheme(theme);
    setResolvedTheme(resolved);
    applyTheme(resolved);
  }, [theme]);

  // Listen to system preference changes if theme is 'system'
  useEffect(() => {
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const resolved = resolveTheme('system');
      setResolvedTheme(resolved);
      applyTheme(resolved);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  // Close open menus on route change or Escape key
  useEffect(() => {
    setOpenGroup(null);
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme =
      theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light';
    localStorage.setItem('savior-theme', next);
    setTheme(next);
  }, [theme]);

  // Mobile swipe-to-close gesture
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX === null || !mobileOpen) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;
    // Swipe right (positive diff means finger moved left-to-right) closes the drawer
    if (diff < -50) {
      setMobileOpen(false);
    }
    setTouchStartX(null);
  }, [touchStartX, mobileOpen]);

  const role = userRole(currentUser);
  const rolePages =
    role === 'admin'
      ? adminMenu()
      : role === 'visitor'
        ? visitorMenu()
        : role === 'recruitment'
          ? recruitmentMenu()
          : role === 'vendor'
            ? vendorMenu()
            : role === 'customer'
              ? customerMenu()
              : MOBILE_PUBLIC_LINKS;

  const isActive = (path: string) => {
    const hashIdx = path.indexOf('#');
    const pathname = hashIdx >= 0 ? path.slice(0, hashIdx) : path;
    if (location.pathname !== pathname) return false;
    if (hashIdx >= 0) return location.hash === path.slice(hashIdx);
    return true;
  };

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
          <AnimatePresence mode="wait">
            <motion.div
              key="dropdown"
              initial={{ opacity: 0, y: -8 }}
              animate="visible"
              exit="hidden"
              variants={dropdownVariants}
              onMouseEnter={() => setOpenGroup(key)}
              className="absolute top-full left-0 pt-2 w-72 z-50"
            >
            <div
              className="bg-surface border border-outline-variant rounded-xl shadow-lg p-1.5"
              role="menu"
            >
              {items.map((item) => (
                <Link
                  key={`${item.to}::${item.label}`}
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
          </motion.div>
        </AnimatePresence>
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

        {/* Zone 2: role-aware nav. Ops roles (tenantadmin/admin/approver after
            Employee Zone login) see Administration, Recruitment Operations,
            Visitor, CRM, Operation & Chatbot menus. */}
        {isOpsRole(currentUser) ? (
          <nav aria-label="Admin operations navigation" className="hidden lg:flex items-center gap-5">
            {OPS_MENUS.map((menu) => renderDropdown(menu.label, menu.items, menu.key))}
          </nav>
        ) : role === 'public' ? (
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {renderDropdown('Solutions', SOLUTIONS_MENU, 'solutions')}
            <Link
              to="/clients-solutions"
              className={`font-label text-label-md whitespace-nowrap shrink-0 transition-colors duration-state-change py-1 border-b-2 ${
                isActive('/clients-solutions')
                  ? 'text-primary border-primary'
                  : 'text-on-surface-variant border-transparent hover:text-on-surface'
              }`}
            >
              Clients
            </Link>
            {renderDropdown('Support & Portals', SUPPORT_PORTALS_MENU, 'support')}
            {renderDropdown('Careers', RECRUITMENT_MENU, 'recruitment')}
            {renderDropdown('Company', COMPANY_MENU, 'company')}
          </nav>
        ) : (
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {rolePages.map((item) => (
              <Link
                key={`${item.to}::${item.label}`}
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
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {resolvedTheme === 'dark' ? 'brightness_7' : 'brightness_4'}
            </span>
          </button>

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
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="lg:hidden border-t border-outline-variant bg-surface px-page-margin py-4 grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-[75vh] overflow-y-auto"
        >
          {rolePages.map((item) => (
            <Link
              key={`${item.to}::${item.label}`}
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
