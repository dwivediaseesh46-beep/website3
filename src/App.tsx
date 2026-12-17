import { useEffect, useState, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { SaviorProvider } from './context/SaviorContext';
import { useSavior } from './context/SaviorContext';
import { Layout } from './components/Layout';
import { motion, AnimatePresence } from 'motion/react';

// ========================================================================
// Page Transition Skeleton Loader
// ========================================================================

function PageSkeleton() {
  return (
    <div className="fixed inset-0 z-50 bg-surface flex flex-col">
      <header className="h-16 border-b border-outline-variant flex items-center justify-between px-6">
        <div className="h-8 w-32 rounded bg-surface-container-low animate-pulse" />
        <div className="h-8 w-20 rounded bg-surface-container-low animate-pulse" />
      </header>
      <main className="flex-1 p-6 space-y-6">
        <div className="h-4 w-3/4 rounded bg-surface-container-low animate-pulse" />
        <div className="h-4 w-1/2 rounded bg-surface-container-low animate-pulse" />
        <div className="h-32 w-full rounded-xl bg-surface-container-low animate-pulse" />
        <div className="h-32 w-full rounded-xl bg-surface-container-low animate-pulse mt-4" />
        <div className="h-4 w-1/3 rounded bg-surface-container-low animate-pulse" />
      </main>
    </div>
  );
}
import { enabledModules, candidatePaths } from './modules/registry';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace('#', '');
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

function RoleRedirect() {
  const { currentUser } = useSavior();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!currentUser || location.pathname === '/login') return;
    const role = currentUser.role;
    const profile = currentUser.profileType;
    // TenantAdmin / Admin / Approver stay on the current page after Employee
    // Zone login; the header ops menus (Administration, Recruitment
    // Operations, Visitor, CRM, Operation, Chatbot) drive navigation.
    if (profile === 'visitor' || role === 'visitor') {
      if (location.pathname !== '/visitor-pass') navigate('/visitor-pass', { replace: true });
    } else if (profile === 'recruitment') {
      if (!candidatePaths().includes(location.pathname)) {
        navigate('/recruitment-portal', { replace: true });
      }
    } else if (role === 'customer' || role === 'viewer') {
      if (location.pathname !== '/crm') navigate('/crm', { replace: true });
    } else if (role === 'vendor') {
      if (location.pathname !== '/vendor') navigate('/vendor', { replace: true });
    }
  }, [currentUser, location.pathname, navigate]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <SaviorProvider>
        <ScrollToTop />
        <RoleRedirect />
        <AppRoutes />
      </SaviorProvider>
    </BrowserRouter>
  );
}

function AppRoutes() {
  const location = useLocation();
  const [isNavigating, setIsNavigating] = useState(false);

  // Brief skeleton show on route change
  useEffect(() => {
    setIsNavigating(true);
    const timer = setTimeout(() => setIsNavigating(false), 300);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <Layout>
      {isNavigating && <PageSkeleton />}
      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          <Suspense fallback={null}>
            <Routes>
              {enabledModules()
                .filter((m) => m.component)
                .map((m) => {
                  const Page = m.component!;
                  return <Route key={m.id} path={m.path} element={<Page />} />;
                })}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </Layout>
  );
}
