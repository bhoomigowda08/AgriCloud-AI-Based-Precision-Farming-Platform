import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Leaf,
  LayoutDashboard,
  TrendingUp,
  ScanLine,
  FlaskConical,
  FileText,
  Search,
  Bell,
  Globe,
  Menu,
  X,
  Check,
  MapPin,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useFarm, INDIAN_STATES_LIST } from '../context/FarmContext';
import { LANGUAGE_OPTIONS } from '../translations';

interface WorkspaceLayoutProps {
  title: string;
  children: React.ReactNode;
}

const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({ title, children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const { alerts, treatmentPlans, searchQuery, setSearchQuery, farmerState, setFarmerState } = useFarm();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);

  const langMenuRef = useRef<HTMLDivElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (langMenuRef.current && !langMenuRef.current.contains(target)) {
        setLangOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const pendingTreatments = treatmentPlans.filter((tPlan) => tPlan.status !== 'Sprayed').length;
  const activeLangObj = LANGUAGE_OPTIONS.find((l) => l.code === language) || LANGUAGE_OPTIONS[0];

  const navItems = [
    { path: '/', label: t('navDashboard'), mobileLabel: 'Home', icon: LayoutDashboard },
    { path: '/home', label: t('navScanCrop'), mobileLabel: 'Scan', icon: ScanLine },
    { path: '/treatments', label: t('navTreatmentSpray'), mobileLabel: 'Spray', icon: FlaskConical },
    { path: '/market-prices', label: t('navMarketPrices'), mobileLabel: 'Mandi', icon: TrendingUp },
    { path: '/reports', label: t('navReports'), mobileLabel: 'Reports', icon: FileText },
  ];

  const isActive = (path: string) => {
    if (path === '/' && (location.pathname === '/' || location.pathname === '/dashboard')) {
      return true;
    }
    if (path === '/home' && (location.pathname === '/home' || location.pathname === '/result' || location.pathname === '/scan')) {
      return true;
    }
    if (path === '/treatments' && (location.pathname === '/treatments' || location.pathname === '/drone-missions')) {
      return true;
    }
    if (path === '/market-prices' && (location.pathname === '/market-prices' || location.pathname === '/field-map')) {
      return true;
    }
    return location.pathname === path;
  };

  return (
    <div className="min-h-screen flex bg-[#f6f8f6] text-slate-900">
      {/* Left Sidebar (Desktop static, Mobile slide-over) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-[#0f2d1d] text-white flex flex-col border-r border-emerald-950/60 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/10">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-[#1ea858] flex items-center justify-center shadow-sm group-hover:bg-[#22b862] transition-colors">
              <Leaf size={17} className="text-white" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-white block leading-none">
                AgriCloud
              </span>
              <span className="text-[10px] text-emerald-300/75 font-medium tracking-wide">
                PRECISION FARMING
              </span>
            </div>
          </Link>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-3.5 pt-5 pb-4 flex-1 overflow-y-auto">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-widest text-emerald-200/45 mb-2.5">
            {t('farmerWorkspace')}
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = isActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all ${
                    active
                      ? 'bg-white/12 text-white shadow-xs ring-1 ring-white/10'
                      : 'text-emerald-100/75 hover:bg-white/6 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <item.icon size={17} className={active ? 'text-emerald-300' : 'text-emerald-200/60'} />
                    <span>{item.label}</span>
                  </span>
                  {item.path === '/treatments' && pendingTreatments > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 tabular-nums">
                      {pendingTreatments}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header with ONE consolidated Language & Region button */}
        <header className="h-14 sm:h-16 bg-white/95 backdrop-blur-xs border-b border-[#e3e8e4] px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sticky top-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>
            <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = searchQuery.trim();
                navigate('/market-prices', { state: { crop: q || 'All Crops', q } });
              }}
              className="hidden md:flex items-center gap-1.5 bg-[#f6f8f6] border border-slate-200 rounded-lg pl-2.5 pr-1 h-9 w-56 lg:w-72 focus-within:border-[#15803d] focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/10 transition-all"
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchMandiPlaceholder')}
                className="bg-transparent text-xs text-slate-800 placeholder:text-slate-400 outline-none w-full min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
              <button
                type="submit"
                className="h-7 px-2 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-[#15803d] flex items-center justify-center cursor-pointer"
                aria-label="Search crops and mandis"
              >
                <Search size={13} />
              </button>
            </form>

            {/* Single Consolidated Language & State Control */}
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setLangOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-2xs cursor-pointer transition-colors"
                title={t('defaultLanguageSettings')}
              >
                <Globe size={14} className="text-[#15803d]" />
                <span>{activeLangObj.nativeName}</span>
              </button>

              {langOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 p-2 z-50 space-y-2">
                  <div className="px-2 pt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {t('chooseAppLanguage')}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {LANGUAGE_OPTIONS.map((opt) => {
                      const selected = language === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setLanguage(opt.code)}
                          className={`px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            selected
                              ? 'bg-emerald-50 text-[#14532d] font-semibold border border-emerald-200'
                              : 'text-slate-700 hover:bg-slate-50 border border-transparent'
                          }`}
                        >
                          <span>{opt.nativeName}</span>
                          {selected && <Check size={13} className="text-[#15803d]" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-slate-100 pt-2 px-1 space-y-1.5">
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {t('chooseDefaultState')}
                    </label>
                    <div className="flex items-center gap-1.5 bg-[#f6f8f6] border border-slate-200 rounded-lg px-2.5 h-8">
                      <MapPin size={13} className="text-[#15803d] flex-shrink-0" />
                      <select
                        value={farmerState}
                        onChange={(e) => setFarmerState(e.target.value)}
                        className="bg-transparent w-full text-xs font-medium text-slate-800 outline-none cursor-pointer"
                      >
                        {INDIAN_STATES_LIST.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={notifMenuRef}>
              <button
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setLangOpen(false);
                }}
                className="relative w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors"
                aria-label="Notifications"
              >
                <Bell size={15} />
                {alerts.length > 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-3.5 z-50">
                  <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">{t('farmUpdates')}</span>
                    <button
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      {t('viewAll')}
                    </button>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {alerts.slice(0, 5).map((a) => (
                      <div key={a.id} className="flex items-start gap-2 text-xs p-1.5 rounded-lg hover:bg-slate-50">
                        <span
                          className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${
                            a.type === 'danger'
                              ? 'bg-red-500'
                              : a.type === 'warning'
                              ? 'bg-amber-500'
                              : a.type === 'success'
                              ? 'bg-emerald-500'
                              : 'bg-blue-500'
                          }`}
                        />
                        <div>
                          <p className="font-semibold text-slate-800">{a.title}</p>
                          <p className="text-[11px] text-slate-500">{a.detail}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div
              className="w-9 h-9 rounded-lg bg-[#0f2d1d] text-white text-xs font-semibold flex items-center justify-center shadow-2xs"
              title="Gokul · Farmer"
            >
              GK
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-7 pb-24 lg:pb-7 overflow-x-hidden">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Easy thumb navigation on phones) */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 grid grid-cols-5 h-16 px-1"
      >
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#15803d] font-semibold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className="relative">
                <item.icon size={18} />
                {item.path === '/treatments' && pendingTreatments > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-bold flex items-center justify-center">
                    {pendingTreatments}
                  </span>
                )}
              </div>
              <span className="truncate max-w-[64px]">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};

export default WorkspaceLayout;
