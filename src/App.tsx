import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { SaviorProvider } from './context/SaviorContext';
import { useSavior } from './context/SaviorContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { AiSolutionsCatalogPage } from './pages/AiSolutionsCatalogPage';
import { ReadersCatalogPage } from './pages/ReadersCatalogPage';
import { SolutionsCaseStudiesPage } from './pages/SolutionsCaseStudiesPage';
import { ClientsSolutionsPage } from './pages/ClientsSolutionsPage';
import { AboutUsPage } from './pages/AboutUsPage';
import { AmcSupportPortalPage } from './pages/AmcSupportPortalPage';
import { CareersPage } from './pages/CareersPage';
import { SupportSalesDeskPage } from './pages/SupportSalesDeskPage';
import { ContactUsPage } from './pages/ContactUsPage';
import { EmployeeZonePage } from './pages/EmployeeZonePage';
import { SettingsPage } from './pages/SettingsPage';
import { SelfAssessmentPage } from './pages/SelfAssessmentPage';
import { LeadershipProfilePage } from './pages/LeadershipProfilePage';
import { LeadershipPage } from './pages/LeadershipPage';
import { RecruitmentPortalPage } from './pages/RecruitmentPortalPage';
import { VisitorPassPortalPage } from './pages/VisitorPassPortalPage';
import { CRMPage } from './pages/CRMPage';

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
    if (role === 'tenantadmin' || role === 'admin') {
      if (location.pathname !== '/settings') navigate('/settings', { replace: true });
    } else if (profile === 'visitor' || role === 'visitor') {
      if (location.pathname !== '/visitor-pass') navigate('/visitor-pass', { replace: true });
    } else if (profile === 'recruitment') {
      if (location.pathname !== '/recruitment-portal') navigate('/recruitment-portal', { replace: true });
    } else if (role === 'viewer') {
      if (location.pathname !== '/crm') navigate('/crm', { replace: true });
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
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/ai-solutions-catalog" element={<AiSolutionsCatalogPage />} />
            <Route path="/readers-catalog" element={<ReadersCatalogPage />} />
            <Route path="/solutions-case-studies" element={<SolutionsCaseStudiesPage />} />
            <Route path="/clients-solutions" element={<ClientsSolutionsPage />} />
            <Route path="/about-us" element={<AboutUsPage />} />
            <Route path="/amc-support-portal" element={<AmcSupportPortalPage />} />
            <Route path="/careers" element={<CareersPage />} />
            <Route path="/support-sales-desk" element={<SupportSalesDeskPage />} />
            <Route path="/contact-us" element={<ContactUsPage />} />
            <Route path="/employee-zone" element={<EmployeeZonePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/self-assessment" element={<SelfAssessmentPage />} />
            <Route path="/leadership/:id" element={<LeadershipProfilePage />} />
            <Route path="/leadership" element={<LeadershipPage />} />
            <Route path="/recruitment-portal" element={<RecruitmentPortalPage />} />
            <Route path="/visitor-pass" element={<VisitorPassPortalPage />} />
            <Route path="/crm" element={<CRMPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </SaviorProvider>
    </BrowserRouter>
  );
}
