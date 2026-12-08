import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import {
  Shield, LogOut, Globe, Menu, X, Bot, Sparkles,
  LayoutDashboard, Sun, Moon, ArrowRight,
} from 'lucide-react';

// Festive string lights rendered along the top edge of the floating navbar.
const BULB_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#06b6d4', '#a855f7', '#ec4899'];

const GarlandLights: React.FC = () => {
  const bulbs: { x: number; y: number; color: string; delay: number }[] = [];
  const segmentWidth = 300;
  const segments = 4;
  let colorIndex = 0;
  for (let s = 0; s < segments; s++) {
    for (let i = 1; i <= 6; i++) {
      const frac = i / 7;
      const x = s * segmentWidth + frac * segmentWidth;
      const y = 5 + Math.sin(Math.PI * frac) * 13;
      bulbs.push({
        x,
        y,
        color: BULB_COLORS[colorIndex % BULB_COLORS.length],
        delay: (colorIndex % 5) * 0.45,
      });
      colorIndex++;
    }
  }

  const wire = Array.from({ length: segments }, (_, s) => {
    const x0 = s * segmentWidth;
    return `M${x0},5 Q${x0 + segmentWidth / 2},27 ${x0 + segmentWidth},5`;
  }).join(' ');

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none relative z-10 mx-auto h-7 w-full max-w-[1400px]"
      viewBox="0 0 1200 32"
      preserveAspectRatio="xMidYMin slice"
    >
      <path d={wire} fill="none" stroke="#1e293b" strokeWidth="1.6" />
      {bulbs.map((bulb, i) => (
        <g key={i} className="garland-bulb" style={{ animationDelay: `${bulb.delay}s` }}>
          <line x1={bulb.x} y1={bulb.y} x2={bulb.x} y2={bulb.y + 4} stroke="#334155" strokeWidth="1.6" />
          <circle
            cx={bulb.x}
            cy={bulb.y + 9}
            r="4.6"
            fill={bulb.color}
            style={{ filter: `drop-shadow(0 0 6px ${bulb.color})` }}
          />
        </g>
      ))}
    </svg>
  );
};

const pillClass =
  'flex items-center rounded-full border border-white/10 bg-slate-950/85 shadow-xl shadow-slate-950/25 backdrop-blur-md';

const centerLinkClass =
  'whitespace-nowrap rounded-full px-4 py-2 text-[13px] font-semibold text-slate-300 transition hover:bg-white/10 hover:text-white';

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
    <nav className="app-navbar sticky top-0 z-50 px-3 pt-0.5 sm:px-5">
      <GarlandLights />

      <div className="relative mx-auto flex max-w-[1400px] items-center justify-between gap-2.5 sm:gap-3">
        {/* Logo pill */}
        <Link
          to="/"
          className={`${pillClass} gap-2.5 py-2 pl-2.5 pr-4 transition hover:border-cyan-400/40`}
        >
          <img
            src="/logo.jpg"
            alt="FASTPRAVA.UZ"
            className="h-8 w-8 shrink-0 rounded-full bg-white object-contain p-0.5 shadow"
          />
          <span className="hidden min-[480px]:block text-[15px] font-extrabold italic tracking-tight text-white">
            FASTPRAVA<span className="text-cyan-400">.UZ</span>
          </span>
        </Link>

        {/* Center links pill */}
        <div className={`${pillClass} hidden p-1.5 lg:flex`}>
          {user ? (
            <>
              <Link to="/tests" className={centerLinkClass}>{t.nav_tests}</Link>
              <Link to="/mixed-tests" className={centerLinkClass}>{t.nav_mixed_tests}</Link>
              <Link to="/lessons" className={centerLinkClass}>{t.nav_lessons}</Link>
              <Link to="/road-signs" className={centerLinkClass}>{t.nav_signs}</Link>
              <Link to="/ai-assistant" className={`${centerLinkClass} flex items-center gap-1 text-indigo-300 hover:text-indigo-200`}>
                <Bot className="h-3.5 w-3.5" />
                <span>{t.nav_ai_coach}</span>
              </Link>
              <Link to="/tariffs" className={`${centerLinkClass} flex items-center gap-1 text-amber-300 hover:text-amber-200`}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.nav_tariffs}</span>
              </Link>
            </>
          ) : (
            <>
              <Link to="/" className={centerLinkClass}>{t.nav_home}</Link>
              <a href="/#about" className={centerLinkClass}>{t.nav_about}</a>
              <a href="/#exams" className={centerLinkClass}>{t.nav_exams}</a>
              <a href="/#features" className={centerLinkClass}>{t.nav_features}</a>
              <a href="/#contact" className={centerLinkClass}>{t.nav_contact}</a>
              <Link to="/tariffs" className={`${centerLinkClass} flex items-center gap-1 text-amber-300 hover:text-amber-200`}>
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.nav_tariffs}</span>
              </Link>
            </>
          )}
        </div>

        {/* Right controls pill */}
        <div className={`${pillClass} gap-1 p-1.5 sm:gap-1.5`}>
          <button
            onClick={toggleTheme}
            title={theme === 'dark' ? t.theme_light : t.theme_dark}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px] text-amber-300" />
            ) : (
              <Moon className="h-[18px] w-[18px]" />
            )}
          </button>

          <div className="relative">
            <button
              onClick={() => setLangDropdown(!langDropdown)}
              className="flex items-center gap-1 rounded-full px-2.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/10 hover:text-white"
            >
              <Globe className="h-4 w-4" />
              <span className="uppercase">{language}</span>
            </button>
            {langDropdown && (
              <div className="absolute right-0 z-50 mt-2 w-28 overflow-hidden rounded-2xl border border-white/10 bg-slate-900 py-1 shadow-2xl shadow-black/50">
                <button
                  onClick={() => { setLanguage('uz'); setLangDropdown(false); }}
                  className={`w-full px-3 py-1.5 text-left text-xs ${language === 'uz' ? 'font-bold text-cyan-300' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
                >
                  {t.lang_uz}
                </button>
                <button
                  onClick={() => { setLanguage('ru'); setLangDropdown(false); }}
                  className={`w-full px-3 py-1.5 text-left text-xs ${language === 'ru' ? 'font-bold text-cyan-300' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
                >
                  {t.lang_ru}
                </button>
                <button
                  onClick={() => { setLanguage('en'); setLangDropdown(false); }}
                  className={`w-full px-3 py-1.5 text-left text-xs ${language === 'en' ? 'font-bold text-cyan-300' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`}
                >
                  English
                </button>
              </div>
            )}
          </div>

          {user ? (
            <div className="flex items-center gap-1.5">
              {user.role === 'SUPERADMIN' && (
                <Link
                  to="/superadmin"
                  className="hidden items-center gap-1 rounded-full bg-red-600 px-3 py-2 text-xs font-bold text-white shadow transition hover:bg-red-500 sm:flex"
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Superadmin</span>
                </Link>
              )}
              {user.role === 'ADMIN' && (
                <Link
                  to="/admin"
                  className="hidden items-center gap-1 rounded-full bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow transition hover:bg-indigo-500 sm:flex"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>Admin</span>
                </Link>
              )}

              <Link
                to="/dashboard"
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 py-1 pl-1 pr-2 transition hover:bg-white/15 sm:pr-3"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400 text-xs font-extrabold text-slate-950">
                  {user.first_name ? user.first_name[0] : user.username[0].toUpperCase()}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-bold leading-tight text-white">{user.username}</span>
                  <span className="block text-[10px] font-bold leading-tight text-cyan-300">{user.current_tariff?.code || 'FREE'}</span>
                </span>
              </Link>

              <button
                onClick={handleLogout}
                title={t.logout_btn}
                className="hidden h-9 w-9 items-center justify-center rounded-full text-slate-300 transition hover:bg-red-500/20 hover:text-red-300 sm:flex"
              >
                <LogOut className="h-[18px] w-[18px]" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <Link
                to="/login"
                className="hidden px-3 py-2 text-xs font-bold text-slate-200 transition hover:text-white sm:inline-flex"
              >
                {t.login_btn}
              </Link>
              <Link
                to="/register"
                className="hidden min-[480px]:inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-cyan-500/30 transition hover:bg-cyan-300"
              >
                <span>{t.register_btn}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-200 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="mx-auto mt-3 max-h-[calc(100vh-9rem)] max-w-[1400px] overflow-y-auto rounded-[2rem] border border-white/10 bg-slate-950/95 p-3 shadow-2xl shadow-black/40 backdrop-blur-md lg:hidden">
          <div className="space-y-1">
            {user ? (
              <>
                <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_dashboard}</Link>
                <Link to="/tests" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_tests}</Link>
                <Link to="/mixed-tests" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_mixed_tests}</Link>
                <Link to="/topic-tests" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_topic_tests}</Link>
                <Link to="/mistakes" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_mistakes}</Link>
                <Link to="/favorites" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_favorites}</Link>
                <Link to="/lessons" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_lessons}</Link>
                <Link to="/road-signs" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_signs}</Link>
                <Link to="/ai-assistant" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold text-indigo-300 transition hover:bg-white/10">{t.nav_ai_coach}</Link>
                <Link to="/practical-videos" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_practical}</Link>
                <Link to="/attendance" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_attendance}</Link>
                <Link to="/support" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_support}</Link>
                <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_profile_settings}</Link>
                {user.role === 'SUPERADMIN' && (
                  <Link to="/superadmin" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-bold text-red-300 transition hover:bg-red-500/15">{t.nav_superadmin}</Link>
                )}
                {(user.role === 'ADMIN' || user.role === 'SUPERADMIN') && (
                  <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-bold text-indigo-300 transition hover:bg-white/10">{t.nav_admin}</Link>
                )}
              </>
            ) : (
              <>
                <Link to="/" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_home}</Link>
                <a href="/#about" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_about}</a>
                <a href="/#exams" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_exams}</a>
                <a href="/#categories" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_categories}</a>
                <a href="/#faq" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_faq}</a>
                <a href="/#contact" onClick={() => setMobileMenuOpen(false)} className="block rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white">{t.nav_contact}</a>
              </>
            )}
            <Link to="/tariffs" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold text-amber-300 transition hover:bg-white/10">
              <Sparkles className="h-4 w-4" />
              {t.nav_tariffs}
            </Link>
            {!user && (
              <div className="mt-2 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-full border border-white/20 px-4 py-3 text-center text-sm font-extrabold text-white transition hover:bg-white/10"
                >
                  {t.login_btn}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-full bg-cyan-400 px-4 py-3 text-center text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:bg-cyan-300"
                >
                  {t.register_btn}
                </Link>
              </div>
            )}
            {user && (
              <div className="sticky bottom-0 border-t border-white/10 bg-slate-950/95 pb-1 pt-3">
                <button onClick={() => { setMobileMenuOpen(false); handleLogout(); }} className="w-full rounded-full bg-red-500/15 px-4 py-2.5 text-left text-sm font-extrabold text-red-300 transition hover:bg-red-500/25">
                  {t.logout_btn}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};
