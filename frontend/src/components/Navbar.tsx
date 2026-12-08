import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import {
  Shield, LogOut, Globe, Menu, X, Bot, Sparkles,
  LayoutDashboard, Sun, Moon
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langDropdown, setLangDropdown] = useState(false);

  // Make sure dropdowns/drawers do not stay open across navigation.
  useEffect(() => {
    setMobileMenuOpen(false);
    setLangDropdown(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="app-navbar w-full bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-50 shadow-sm transition-colors">
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 min-w-0">
          {/* Logo & Brand */}
          <div className="flex items-center space-x-3 min-w-0">
            <Link to="/" className="flex items-center space-x-2">
              <img
                src="/logo.jpg"
                alt="FASTPRAVA.UZ"
                className="h-10 w-auto rounded-xl object-contain bg-white p-0.5 shadow-sm"
              />
              <div className="hidden min-[380px]:block min-w-0">
                <span className="font-extrabold text-xl tracking-tight text-slate-900 dark:text-white">
                  FASTPRAVA<span className="text-brand-600">.UZ</span>
                </span>
                <span className="hidden sm:block text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Avto FastPrava LMS
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <div className="hidden md:flex items-center space-x-1 ml-6">
              {user ? (
                // When LOGGED IN: show links to learning modules
                <>
                  <Link to="/tests" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_tests}
                  </Link>
                  <Link to="/mixed-tests" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_mixed_tests}
                  </Link>
                  <Link to="/lessons" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_lessons}
                  </Link>
                  <Link to="/road-signs" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_signs}
                  </Link>
                  <Link to="/ai-assistant" className="px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg flex items-center space-x-1">
                    <Bot className="w-3.5 h-3.5" />
                    <span>{t.nav_ai_coach}</span>
                  </Link>
                  <Link to="/tariffs" className="px-3 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg flex items-center space-x-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t.nav_tariffs}</span>
                  </Link>
                </>
              ) : (
                // When NOT LOGGED IN: Only show public landing presentation sections
                <>
                  <Link to="/" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_home}
                  </Link>
                  <a href="/#about" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_about}
                  </a>
                  <a href="/#exams" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_exams}
                  </a>
                  <a href="/#categories" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_categories}
                  </a>
                  <a href="/#features" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_features}
                  </a>
                  <a href="/#faq" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_faq}
                  </a>
                  <a href="/#contact" className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-brand-600 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800">
                    {t.nav_contact}
                  </a>
                  <Link to="/tariffs" className="px-3 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg flex items-center space-x-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t.nav_tariffs}</span>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Right Controls: Theme Toggle, Language, Auth */}
          <div className="flex items-center space-x-1.5 sm:space-x-2.5 flex-shrink-0">
            {/* Tungi / Ertalabgi Rejim (Dark/Light toggle) */}
            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? t.theme_light : t.theme_dark}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* Language Switcher */}
            <div className="relative">
              <button
                onClick={() => setLangDropdown(!langDropdown)}
                className="flex items-center space-x-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition"
              >
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <span className="uppercase">{language}</span>
              </button>
              {langDropdown && (
                <div className="absolute right-0 mt-2 w-28 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1 z-50">
                  <button
                    onClick={() => { setLanguage('uz'); setLangDropdown(false); }}
                    className={`w-full text-left px-3 py-1.5 text-xs ${language === 'uz' ? 'font-bold text-brand-600 bg-brand-50 dark:bg-brand-950/40' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                  >
                    {t.lang_uz}
                  </button>
                  <button
                    onClick={() => { setLanguage('ru'); setLangDropdown(false); }}
                    className={`w-full text-left px-3 py-1.5 text-xs ${language === 'ru' ? 'font-bold text-brand-600 bg-brand-50 dark:bg-brand-950/40' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                  >
                    {t.lang_ru}
                  </button>
                  <button
                    onClick={() => { setLanguage('en'); setLangDropdown(false); }}
                    className={`w-full text-left px-3 py-1.5 text-xs ${language === 'en' ? 'font-bold text-brand-600 bg-brand-50 dark:bg-brand-950/40' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            {/* Auth Buttons / User Nav */}
            {user ? (
              <div className="flex items-center space-x-2">
                {user.role === 'SUPERADMIN' && (
                  <Link
                    to="/superadmin"
                    className="hidden sm:flex items-center space-x-1 px-3 py-1.5 bg-red-600 text-white text-xs font-bold rounded-xl hover:bg-red-700 shadow-sm transition"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Superadmin</span>
                  </Link>
                )}
                {user.role === 'ADMIN' && (
                  <Link
                    to="/admin"
                    className="hidden sm:flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 shadow-sm transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Admin</span>
                  </Link>
                )}

                <Link
                  to="/dashboard"
                  className="flex items-center space-x-2 p-1 sm:px-3 sm:py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                >
                  <div className="w-7 h-7 rounded-full bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-300 font-extrabold flex items-center justify-center text-xs">
                    {user.first_name ? user.first_name[0] : user.username[0].toUpperCase()}
                  </div>
                  <div className="hidden sm:block text-left text-xs">
                    <p className="font-bold text-slate-800 dark:text-slate-200 leading-tight">{user.username}</p>
                    <p className="text-[10px] text-brand-600 dark:text-brand-400 font-bold">{user.current_tariff?.code || 'FREE'}</p>
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  title={t.logout_btn}
                  className="hidden sm:block p-2 text-slate-400 hover:text-red-600 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="hidden sm:inline-flex px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                >
                  {t.login_btn}
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex px-4 py-1.5 text-xs font-extrabold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-md transition"
                >
                  {t.register_btn}
                </Link>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden flex-shrink-0 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-200 dark:border-slate-800 px-4 pt-3 pb-6 space-y-2 bg-white dark:bg-slate-900">
          {user ? (
            <>
              <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_dashboard}
              </Link>
              <Link to="/tests" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_tests}
              </Link>
              <Link to="/mixed-tests" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_mixed_tests}
              </Link>
              <Link to="/topic-tests" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_topic_tests}
              </Link>
              <Link to="/mistakes" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_mistakes}
              </Link>
              <Link to="/favorites" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_favorites}
              </Link>
              <Link to="/lessons" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_lessons}
              </Link>
              <Link to="/road-signs" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_signs}
              </Link>
              <Link to="/ai-assistant" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-xl">
                {t.nav_ai_coach}
              </Link>
              <Link to="/practical-videos" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_practical}
              </Link>
              <Link to="/attendance" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_attendance}
              </Link>
              <Link to="/support" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_support}
              </Link>
              <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_profile_settings}
              </Link>
              {user.role === 'SUPERADMIN' && (
                <Link to="/superadmin" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl">
                  {t.nav_superadmin}
                </Link>
              )}
              {(user.role === 'ADMIN' || user.role === 'SUPERADMIN') && (
                <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-xl">
                  {t.nav_admin}
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_home}
              </Link>
              <a href="/#about" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_about}
              </a>
              <a href="/#exams" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_exams}
              </a>
              <a href="/#categories" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_categories}
              </a>
              <a href="/#faq" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_faq}
              </a>
              <a href="/#contact" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl">
                {t.nav_contact}
              </a>
            </>
          )}
          <Link to="/tariffs" onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-xl">
            {t.nav_tariffs}
          </Link>
          {user && (
            <div className="sticky bottom-0 pt-3 pb-1 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <button onClick={() => { setMobileMenuOpen(false); handleLogout(); }} className="w-full text-left px-3 py-2.5 text-xs font-extrabold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 rounded-xl">
                {t.logout_btn}
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};
