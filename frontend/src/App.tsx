import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { useSiteSettings } from './context/SiteSettingsContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { Footer } from './components/Footer';
import { PageNavigationLoader } from './components/PageNavigationLoader';
import { MaintenanceBanner } from './components/MaintenanceBanner';
import { SiteNotifications } from './components/SiteNotifications';
import { UpdateChecker } from './components/UpdateChecker';
import { PageLoader } from './components/PageLoader';
import { ToastHost } from './components/Toast';
import { ArrowLeft } from 'lucide-react';

// Pages. The home and login pages are in the main bundle (first paint); every
// other page is loaded on demand so visitors do not download the admin panels.
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';

const lazyPage = <K extends string>(
  load: () => Promise<Record<K, React.ComponentType>>,
  name: K,
) => lazy(() => load().then((module) => ({ default: module[name] })));

const RegisterPage = lazyPage(() => import('./pages/RegisterPage'), 'RegisterPage');
const UserDashboardPage = lazyPage(() => import('./pages/UserDashboardPage'), 'UserDashboardPage');
const TestsListPage = lazyPage(() => import('./pages/TestsListPage'), 'TestsListPage');
const MixedTestsPage = lazyPage(() => import('./pages/MixedTestsPage'), 'MixedTestsPage');
const TopicTestsPage = lazyPage(() => import('./pages/TopicTestsPage'), 'TopicTestsPage');
const MistakesPage = lazyPage(() => import('./pages/MistakesPage'), 'MistakesPage');
const FavoritesPage = lazyPage(() => import('./pages/FavoritesPage'), 'FavoritesPage');
const ExamSessionPage = lazyPage(() => import('./pages/ExamSessionPage'), 'ExamSessionPage');
const LessonsPage = lazyPage(() => import('./pages/LessonsPage'), 'LessonsPage');
const RoadSignsPage = lazyPage(() => import('./pages/RoadSignsPage'), 'RoadSignsPage');
const PracticalVideosPage = lazyPage(() => import('./pages/PracticalVideosPage'), 'PracticalVideosPage');
const AttendancePage = lazyPage(() => import('./pages/AttendancePage'), 'AttendancePage');
const SupportPage = lazyPage(() => import('./pages/SupportPage'), 'SupportPage');
const AIAssistantPage = lazyPage(() => import('./pages/AIAssistantPage'), 'AIAssistantPage');
const TariffsPage = lazyPage(() => import('./pages/TariffsPage'), 'TariffsPage');
const ProfilePage = lazyPage(() => import('./pages/ProfilePage'), 'ProfilePage');
const AdminDashboardPage = lazyPage(() => import('./pages/AdminDashboardPage'), 'AdminDashboardPage');
const SuperadminDashboardPage = lazyPage(() => import('./pages/SuperadminDashboardPage'), 'SuperadminDashboardPage');

// Return to the top of the new page on every navigation (or jump to the
// in-page anchor when the URL has a hash, e.g. /#about from another page).
const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const timer = window.setTimeout(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'auto' as ScrollBehavior });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo(0, 0);
    document.querySelectorAll('.main-scroll').forEach((el) => {
      el.scrollTop = 0;
    });
  }, [pathname, hash]);

  return null;
};

const MobileBackButton: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  if (location.pathname === '/' || location.pathname === '/login') return null;

  return (
    <div className="lg:hidden px-4 pt-3">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-600 dark:text-slate-300 shadow-sm hover:text-brand-600 dark:hover:text-brand-400 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Orqaga</span>
      </button>
    </div>
  );
};

// Layout with Left Sidebar for Logged-in Users & Dark Theme Support
const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const isExamSession = location.pathname.startsWith('/exam/');
  // The public homepage always uses the top navbar layout (even when logged
  // in) so it looks the same for everyone; cabinet pages use the sidebar.
  const isHomePage = location.pathname === '/';

  if (user && !isHomePage) {
    return (
      <div className={`min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors ${isExamSession ? 'exam-shell' : ''}`}>
        {!isExamSession && <Sidebar />}
        <div className="main-scroll flex-1 flex flex-col min-w-0 overflow-y-auto">
          <main className="flex-1">
            {/* Keep the mobile back button clear of the floating sidebar menu. */}
            <div className="pl-14 lg:pl-0">
              <MobileBackButton />
            </div>
            {children}
          </main>
          {!isExamSession && <Footer />}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <Navbar />
      <main className="flex-1"><MobileBackButton />{children}</main>
      <Footer />
    </div>
  );
};

// Protected Guards
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user || (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN')) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

const SuperadminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user || user.role !== 'SUPERADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
};

const AIAvailableRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { siteSettings, settingsLoaded } = useSiteSettings();
  if (!settingsLoaded) return <PageLoader />;
  if (!siteSettings.ai_enabled) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const UserSupportRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user?.role !== 'USER') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider>
          <SiteSettingsProvider>
            <Router>
            <MaintenanceBanner />
            <SiteNotifications />
            <ScrollToTop />
            <UpdateChecker />
            <PageNavigationLoader />
            <ToastHost />
            <Layout>
              <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                
                {/* Learning & Exam Routes (Protected: Requires Login) */}
                <Route path="/tests" element={<ProtectedRoute><TestsListPage /></ProtectedRoute>} />
                <Route path="/mixed-tests" element={<ProtectedRoute><MixedTestsPage /></ProtectedRoute>} />
                <Route path="/topic-tests" element={<ProtectedRoute><TopicTestsPage /></ProtectedRoute>} />
                <Route path="/mistakes" element={<ProtectedRoute><MistakesPage /></ProtectedRoute>} />
                <Route path="/favorites" element={<ProtectedRoute><FavoritesPage /></ProtectedRoute>} />
                <Route path="/exam/:testId" element={<ProtectedRoute><ExamSessionPage /></ProtectedRoute>} />
                <Route path="/lessons" element={<ProtectedRoute><LessonsPage /></ProtectedRoute>} />
                <Route path="/road-signs" element={<ProtectedRoute><RoadSignsPage /></ProtectedRoute>} />
                <Route path="/practical-videos" element={<ProtectedRoute><PracticalVideosPage /></ProtectedRoute>} />
                <Route path="/tariffs" element={<TariffsPage />} />

                {/* User Cabinet Protected */}
                <Route path="/dashboard" element={<ProtectedRoute><UserDashboardPage /></ProtectedRoute>} />
                <Route path="/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />
                <Route path="/support" element={<ProtectedRoute><UserSupportRoute><SupportPage /></UserSupportRoute></ProtectedRoute>} />
                <Route path="/ai-assistant" element={<ProtectedRoute><AIAvailableRoute><AIAssistantPage /></AIAvailableRoute></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

                {/* Administrative Portals */}
                <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
                <Route path="/superadmin" element={<SuperadminRoute><SuperadminDashboardPage /></SuperadminRoute>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </Suspense>
            </Layout>
          </Router>
          </SiteSettingsProvider>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
