import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  Award, BookOpen, ShieldCheck, Play, Clock, MessageSquare,
  Bot, User, Sparkles, LayoutDashboard, Shield, LogOut, Sun, Moon,
  Globe, ChevronLeft, ChevronRight, Menu, X, Layers, AlertCircle, Bookmark
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { siteSettings, settingsLoaded } = useSiteSettings();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the drawer after any navigation (back/forward, redirect, etc.).
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Prevent the page behind the mobile drawer from scrolling.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = [
    { to: '/dashboard', label: t.nav_dashboard, icon: LayoutDashboard },
    { to: '/tests', label: t.nav_tests, icon: Award },
    { to: '/mixed-tests', label: t.nav_mixed_tests, icon: Sparkles },
    { to: '/topic-tests', label: t.nav_topic_tests, icon: Layers },
    { to: '/mistakes', label: t.nav_mistakes, icon: AlertCircle },
    { to: '/favorites', label: t.nav_favorites, icon: Bookmark },
    { to: '/lessons', label: t.nav_lessons, icon: BookOpen },
    { to: '/road-signs', label: t.nav_signs, icon: ShieldCheck },
    { to: '/practical-videos', label: t.nav_practical, icon: Play },
    { to: '/attendance', label: t.nav_attendance, icon: Clock },
    { to: '/support', label: t.nav_support, icon: MessageSquare },
    { to: '/ai-assistant', label: t.nav_ai_coach, icon: Bot, highlight: true },
    { to: '/tariffs', label: t.nav_tariffs, icon: Sparkles },
    { to: '/profile', label: t.nav_profile_settings, icon: User },
  ].filter((link) =>
    (link.to !== '/ai-assistant' || (settingsLoaded && siteSettings.ai_enabled)) &&
    (link.to !== '/support' || user?.role === 'USER')
  );

  return (
    <>
      {/* Mobile floating menu button (no top navbar) */}
      <button
        onClick={() => setMobileOpen(true)}
        className="sidebar-menu-btn lg:hidden fixed top-3 left-3 z-50 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-md hover:bg-slate-50 dark:hover:bg-slate-800 transition"
        aria-label="Menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-slate-950/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`${
          mobileOpen ? 'fixed inset-y-0 left-0 flex z-50 w-64' : 'hidden lg:flex sticky top-0'
        } sidebar-shell bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col justify-between transition-all duration-300 z-40 h-[100dvh] ${
          !mobileOpen && collapsed ? 'w-20' : 'w-64'
        }`}
      >
      {/* Top Brand & Toggle */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2.5 overflow-hidden">
            <img
              src="/logo.jpg"
              alt="FASTPRAVA.UZ"
              className="w-10 h-10 rounded-xl object-contain bg-white p-0.5 flex-shrink-0 shadow-md"
            />
            {!collapsed && (
              <div>
                <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white block leading-tight">
                  FASTPRAVA<span className="text-brand-600">.UZ</span>
                </span>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                  LMS KABINET
                </span>
              </div>
            )}
          </Link>

          <button
            onClick={() => (mobileOpen ? setMobileOpen(false) : setCollapsed(!collapsed))}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* User Mini Card */}
        {user && !collapsed && (
          <div className="p-3 mx-3 my-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-600 text-white font-bold flex items-center justify-center text-xs shadow">
              {user.first_name ? user.first_name[0] : user.username[0].toUpperCase()}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="font-bold text-xs text-slate-900 dark:text-white truncate">
                {user.first_name ? `${user.first_name} ${user.last_name}` : user.username}
              </p>
              <div className="flex items-center space-x-1.5 text-[10px]">
                <span className="px-1.5 py-0.2 rounded bg-brand-100 dark:bg-brand-900 text-brand-700 dark:text-brand-300 font-extrabold">
                  {user.current_tariff?.code || 'FREE'}
                </span>
                <span className="text-slate-400">{user.profile?.driving_category || 'B'} toifa</span>
              </div>
            </div>
          </div>
        )}

        {/* Role Panels Shortcuts */}
        <div className="px-3 pt-2 space-y-1">
          {user?.role === 'SUPERADMIN' && (
            <Link
              to="/superadmin"
              className={`w-full p-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 transition ${
                location.pathname === '/superadmin'
                  ? 'bg-red-600 text-white shadow-md'
                  : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100'
              }`}
            >
              <Shield className="w-4 h-4 flex-shrink-0" />
                {!collapsed && <span>{t.nav_superadmin}</span>}
            </Link>
          )}

          {(user?.role === 'ADMIN' || user?.role === 'SUPERADMIN') && (
            <Link
              to="/admin"
              className={`w-full p-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 transition ${
                location.pathname === '/admin'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
                {!collapsed && <span>{t.nav_admin}</span>}
            </Link>
          )}
        </div>

        {/* Navigation List */}
        <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? link.label : undefined}
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-md shadow-brand-500/20'
                    : link.highlight
                    ? 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {!collapsed && <span className="truncate">{link.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Controls: Theme Toggle, Language, Logout */}
      <div
        className="flex-shrink-0 p-3 border-t border-slate-100 dark:border-slate-800 space-y-2 bg-white dark:bg-slate-900"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        {/* Dark/Light mode toggle */}
        <button
          onClick={toggleTheme}
          className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
        >
          <div className="flex items-center space-x-2">
            {theme === 'dark' ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
            {!collapsed && <span>{theme === 'dark' ? t.theme_dark : t.theme_light}</span>}
          </div>
          {!collapsed && (
            <span className="text-[10px] uppercase font-bold text-slate-400">
              {theme}
            </span>
          )}
        </button>

        {/* Language selector */}
        {!collapsed && (
          <div className="flex gap-1 text-[11px] font-bold">
            <button
              onClick={() => setLanguage('uz')}
              className={`flex-1 py-1 rounded-lg ${language === 'uz' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}
            >
              UZ
            </button>
            <button
              onClick={() => setLanguage('ru')}
              className={`flex-1 py-1 rounded-lg ${language === 'ru' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}
            >
              RU
            </button>
            <button
              onClick={() => setLanguage('en')}
              className={`flex-1 py-1 rounded-lg ${language === 'en' ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}
            >
              EN
            </button>
          </div>
        )}

        {/* Logout — always pinned and visible at the bottom of the drawer */}
        <button
          onClick={handleLogout}
          className={`w-full p-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/70 flex items-center text-xs font-extrabold transition ${collapsed && !mobileOpen ? 'justify-center' : 'space-x-2'}`}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>{t.logout_btn}</span>}
        </button>
      </div>
    </aside>
    </>
  );
};
