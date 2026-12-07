import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Leaf,
  Play,
  FlaskConical,
  TrendingUp,
  Mic,
  CircleDot,
  ArrowRight,
  X,
  CheckCircle2,
  CloudSun,
  Sprout,
  Globe,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { LANGUAGE_OPTIONS } from '../translations';

const Splash = () => {
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const [showDemoModal, setShowDemoModal] = useState(false);

  const features = [
    {
      title: t('featScanTitle'),
      desc: t('featScanDesc'),
      icon: CircleDot,
      iconBg: 'bg-amber-50 text-amber-600',
      route: '/home',
    },
    {
      title: t('featTankTitle'),
      desc: t('featTankDesc'),
      icon: FlaskConical,
      iconBg: 'bg-emerald-50 text-emerald-700',
      route: '/treatments',
    },
    {
      title: t('featMandiTitle'),
      desc: t('featMandiDesc'),
      icon: TrendingUp,
      iconBg: 'bg-lime-50 text-lime-700',
      route: '/market-prices',
    },
    {
      title: t('featVoiceTitle'),
      desc: t('featVoiceDesc'),
      icon: Mic,
      iconBg: 'bg-sky-50 text-sky-700',
      route: '/ai-chat',
    },
  ];

  const stats = [
    { value: t('statCropsValue'), label: t('statCropsLabel') },
    { value: t('statTankValue'), label: t('statTankLabel') },
    { value: t('statMandiValue'), label: t('statMandiLabel') },
    { value: t('statLangValue'), label: t('statLangLabel') },
  ];

  return (
    <div className="min-h-screen bg-[#f6f9f7] flex flex-col">
      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1c7c44] flex items-center justify-center shadow-sm">
              <Leaf size={18} className="text-white" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">{t('appName')}</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-[#1c7c44] transition-colors">
              {t('featuresLink')}
            </a>
            <button
              type="button"
              onClick={() => setShowDemoModal(true)}
              className="hover:text-[#1c7c44] transition-colors cursor-pointer"
            >
              {t('howItWorks')}
            </button>
            <Link to="/home" className="hover:text-[#1c7c44] transition-colors">
              {t('scanCropNav')}
            </Link>
            <Link to="/market-prices" className="hover:text-[#1c7c44] transition-colors">
              {t('liveMandiPrices')}
            </Link>
            <Link to="/treatments" className="hover:text-[#1c7c44] transition-colors">
              {t('sprayCalculatorNav')}
            </Link>
            <Link to="/dashboard" className="hover:text-[#1c7c44] transition-colors">
              {t('navDashboard')}
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1.5 text-xs">
              <Globe size={14} className="text-[#1c7c44]" />
              <select
                aria-label={t('selectLanguage')}
                value={language}
                onChange={(e) => setLanguage(e.target.value as typeof language)}
                className="bg-transparent font-bold text-[#14532d] outline-none cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeName} ({opt.englishName})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => navigate('/market-prices')}
              className="hidden sm:inline-flex text-sm font-semibold text-slate-700 hover:text-[#1c7c44] px-2.5 py-1.5 cursor-pointer"
            >
              {t('liveMandiPrices')}
            </button>
            <button
              onClick={() => navigate('/home')}
              className="bg-[#1c7c44] hover:bg-[#166534] text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              {t('scanCropNav')}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Quick One-Tap Farmer Language Bar */}
        <div className="bg-white rounded-xl border border-emerald-200/80 px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Globe size={14} className="text-[#1c7c44]" />
            {t('chooseAppLanguage')}:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGE_OPTIONS.map((opt) => {
              const active = language === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setLanguage(opt.code)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1c7c44] border-[#1c7c44] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300'
                  }`}
                >
                  {opt.nativeName}
                </button>
              );
            })}
          </div>
        </div>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="relative rounded-2xl overflow-hidden shadow-lg border border-emerald-950/20 min-h-[340px] flex items-center"
          style={{
            background:
              'linear-gradient(105deg, rgba(13, 38, 22, 0.94) 0%, rgba(20, 62, 34, 0.88) 48%, rgba(36, 98, 50, 0.75) 100%)',
          }}
        >
          <div className="relative z-10 w-full px-6 sm:px-10 py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-900/80 border border-emerald-400/30 text-emerald-200 text-xs font-medium mb-4">
                {t('splashBadge')}
              </span>

              <h1 className="text-3xl sm:text-4xl md:text-[42px] font-extrabold text-white leading-[1.12] tracking-tight mb-4">
                {t('splashHeroTitle')}
              </h1>

              <p className="text-emerald-50/90 text-sm sm:text-base leading-relaxed mb-7 max-w-lg">
                {t('splashHeroDesc')}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => navigate('/dashboard')}
                  className="bg-[#239653] hover:bg-[#1e8348] text-white font-semibold text-sm px-5 py-2.5 rounded-lg shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  {t('openFarmerDashboard')}
                </button>
                <button
                  onClick={() => navigate('/market-prices')}
                  className="bg-white text-[#14532d] hover:bg-emerald-50 font-semibold text-sm px-5 py-2.5 rounded-lg shadow-md transition-all flex items-center gap-2 cursor-pointer"
                >
                  {t('liveMandiPrices')}
                  <ArrowRight size={15} />
                </button>
                <button
                  onClick={() => setShowDemoModal(true)}
                  className="bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm px-4 py-2.5 rounded-lg backdrop-blur-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Play size={14} className="fill-white" />
                  {t('howItWorks')}
                </button>
              </div>
            </div>

            <div
              onClick={() => navigate('/market-prices')}
              className="bg-white rounded-xl p-3.5 shadow-2xl border border-emerald-100 flex items-center gap-3.5 max-w-xs cursor-pointer hover:scale-[1.02] transition-transform self-start lg:self-end"
            >
              <div className="w-12 h-12 rounded-lg bg-[#e8f5e9] border border-emerald-200 flex items-center justify-center flex-shrink-0 text-[#1c7c44]">
                <TrendingUp size={22} />
              </div>
              <div>
                <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold mb-1">
                  {t('agmarknetLive')}
                </span>
                <p className="text-sm font-bold text-slate-900 leading-snug">{t('dailyApmcRates')}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t('compareMandisProfit')}</p>
              </div>
            </div>
          </div>
        </motion.section>

        <section id="features" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((feat, idx) => (
            <motion.button
              key={feat.route}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * idx }}
              onClick={() => navigate(feat.route)}
              className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-emerald-300 transition-all text-left cursor-pointer group"
            >
              <div className={`w-9 h-9 rounded-lg ${feat.iconBg} flex items-center justify-center mb-3.5`}>
                <feat.icon size={18} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#1c7c44] transition-colors">
                {feat.title}
              </h3>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{feat.desc}</p>
            </motion.button>
          ))}
        </section>

        <section className="bg-[#eaf6ee] border border-emerald-200/70 rounded-xl px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {stats.map((item) => (
            <div key={item.value}>
              <p className="text-2xl sm:text-3xl font-extrabold text-[#166534]">{item.value}</p>
              <p className="text-xs font-medium text-emerald-900/70 mt-1">{item.label}</p>
            </div>
          ))}
        </section>
      </main>

      {showDemoModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Sprout size={20} className="text-[#1c7c44]" />
                {t('modalTitle')}
              </h2>
              <button
                onClick={() => setShowDemoModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-700">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <CheckCircle2 size={18} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900">{t('modalStep1Title')}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{t('modalStep1Desc')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <CloudSun size={18} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900">{t('modalStep2Title')}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{t('modalStep2Desc')}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <TrendingUp size={18} className="text-emerald-700 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-slate-900">{t('modalStep3Title')}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{t('modalStep3Desc')}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowDemoModal(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                {t('close')}
              </button>
              <button
                onClick={() => {
                  setShowDemoModal(false);
                  navigate('/market-prices');
                }}
                className="bg-[#1c7c44] hover:bg-[#166534] text-white text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer"
              >
                {t('liveMandiPrices')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Splash;
