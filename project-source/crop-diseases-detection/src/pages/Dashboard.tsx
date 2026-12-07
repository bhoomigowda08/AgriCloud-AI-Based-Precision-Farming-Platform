import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Leaf,
  FlaskConical,
  TrendingUp,
  CloudSun,
  ScanLine,
  MapPin,
  Wind,
  Droplets,
  CheckCircle2,
  Mic,
  ArrowRight,
  IndianRupee,
  Upload,
  Loader2,
} from 'lucide-react';
import WorkspaceLayout from '../components/WorkspaceLayout';
import { useFarm, type MarketPriceSummary } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import { getCurrentWeather, getUserLocation } from '../services/weatherService';
import type { WeatherData } from '../services/weatherService';
import { detectDisease } from '../services/diseaseApi';

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const quickUploadRef = useRef<HTMLInputElement>(null);
  const {
    farmerState,
    alerts,
    scanHistory,
    recordScan,
    treatmentPlans,
    updateTreatmentPlan,
    setActivePlanId,
    marketSnapshot,
    setMarketSnapshot,
    openChatbot,
  } = useFarm();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [liveRates, setLiveRates] = useState<MarketPriceSummary[]>(marketSnapshot);
  const [quickScanning, setQuickScanning] = useState(false);

  const handleQuickUpload = (file: File) => {
    if (!file || quickScanning) return;
    setQuickScanning(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      try {
        const res = await detectDisease(file);
        const saved = recordScan(res, dataUrl, farmerState);
        navigate('/result', {
          state: {
            result: res,
            image: dataUrl,
            scanNumber: saved.scanNumber,
            fieldSector: saved.fieldSector,
            timestamp: saved.timestamp,
          },
        });
      } catch {
        navigate('/home');
      } finally {
        setQuickScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const coords = await getUserLocation();
        const data = await getCurrentWeather(coords);
        if (mounted) setWeather(data);
      } catch {
        // weather optional
      }
    })();

    (async () => {
      try {
        const res = await fetch(
          `http://localhost:5000/api/market-prices?state=${encodeURIComponent(farmerState)}&limit=12`
        );
        const data = await res.json();
        if (mounted && data.success && Array.isArray(data.records)) {
          const top = data.records.slice(0, 6);
          setLiveRates(top);
          setMarketSnapshot(top);
        }
      } catch {
        // ignore if backend offline
      }
    })();

    return () => {
      mounted = false;
    };
  }, [farmerState]);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const pendingPlans = treatmentPlans.filter((t) => t.status !== 'Sprayed');
  const completedPlans = treatmentPlans.filter((t) => t.status === 'Sprayed');

  const windHigh = weather ? weather.windSpeed > 15 : false;
  const rainRisk = weather
    ? weather.rainfall > 0.2 || weather.condition === 'Rain' || weather.condition === 'Thunderstorm'
    : false;
  const sprayWindowLabel = rainRisk
    ? t('holdRain')
    : windHigh
    ? t('windyLabel')
    : t('safeToSpray');

  const topMandiRate = liveRates[0];

  return (
    <WorkspaceLayout title={t('pageTitleDashboard')}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Greeting & Quick Utility Strip */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">{t('goodDayFarmer')}</h2>
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 mt-1">
              <span>{todayFormatted} · {farmerState}</span>
              {weather && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white text-slate-700 border border-[#e3e8e4] font-medium tabular-nums shadow-2xs">
                  <CloudSun size={13} className="text-[#15803d]" />
                  {weather.temp}°C · {weather.humidity}% RH · <MapPin size={11} className="text-slate-400" /> {weather.location}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              onClick={() => navigate('/market-prices')}
              className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold h-9 px-3 rounded-lg shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <TrendingUp size={14} className="text-[#15803d] flex-shrink-0" />
              <span className="truncate">{t('liveMandiPrices')}</span>
            </button>
            <button
              onClick={() => openChatbot()}
              className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold h-9 px-3 rounded-lg shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Mic size={14} className="text-[#15803d] flex-shrink-0" />
              <span className="truncate">{t('voiceAdvisorBtn')}</span>
            </button>
            <button
              onClick={() => navigate('/home')}
              className="col-span-2 sm:col-span-1 bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold h-9 px-4 rounded-lg shadow-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ScanLine size={14} />
              <span>{t('scanCropFruitBtn')}</span>
            </button>
          </div>
        </div>

        {/* Aesthetic Botanical Hero Workspace Card */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f && f.type.startsWith('image/')) handleQuickUpload(f);
          }}
          className="relative overflow-hidden rounded-xl bg-[#0f2d1d] text-white p-6 sm:p-7 shadow-sm border border-emerald-950 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        >
          {/* Subtle botanical leaf-contour SVG accent */}
          <svg
            aria-hidden="true"
            viewBox="0 0 320 220"
            className="pointer-events-none absolute -right-8 -bottom-10 w-72 h-52 text-emerald-300 opacity-[0.08]"
            fill="none"
          >
            <path
              d="M30 200C60 110 140 45 270 25C255 135 190 195 75 205C58 206 43 204 30 200Z"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path d="M35 195C105 140 185 85 268 27" stroke="currentColor" strokeWidth="2" />
            <path d="M110 140L155 162M150 110L205 128M185 82L232 95" stroke="currentColor" strokeWidth="1.5" />
          </svg>

          <input
            ref={quickUploadRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) handleQuickUpload(f);
            }}
            className="hidden"
          />

          <div className="relative z-10 space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-emerald-200">
              {t('multiCropLiveMandi')}
            </span>
            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight leading-snug">
              {t('splashHeroTitle')}
            </h3>
            <p className="text-[13px] text-emerald-100/80 leading-relaxed">
              {t('dropOrUploadSub')}
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5 flex-shrink-0">
            <button
              type="button"
              disabled={quickScanning}
              onClick={() => quickUploadRef.current?.click()}
              className="h-10 px-4 rounded-lg bg-white text-[#0f2d1d] hover:bg-emerald-50 text-xs font-semibold shadow-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              {quickScanning ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              {quickScanning ? t('analyzingCropMsg') : t('uploadPhotoBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/home')}
              className="h-10 px-4 rounded-lg bg-white/10 hover:bg-white/18 border border-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ScanLine size={14} />
              {t('openCameraBtn')}
            </button>
            <button
              type="button"
              onClick={() => openChatbot()}
              className="h-10 px-4 rounded-lg bg-[#1ea858]/20 hover:bg-[#1ea858]/30 border border-emerald-400/30 text-emerald-100 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Mic size={14} />
              {t('navAiAdvisor')}
            </button>
          </div>
        </div>

        {/* 4 Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div
            onClick={() => navigate('/reports')}
            className="saas-card p-3.5 sm:p-5 flex items-center gap-3 sm:gap-4 hover:border-emerald-300/80 hover:shadow-md transition-all cursor-pointer"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-[#15803d] flex items-center justify-center flex-shrink-0">
              <Leaf size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{t('cropsScannedKpi')}</p>
              <p className="text-lg sm:text-2xl font-bold text-slate-900 leading-tight mt-0.5 tabular-nums">{scanHistory.length}</p>
              <p className="text-[10px] sm:text-[11px] font-medium text-[#15803d] mt-0.5 truncate">{t('viewSavedDiagnoses')}</p>
            </div>
          </div>

          <div
            onClick={() => navigate('/treatments')}
            className="saas-card p-3.5 sm:p-5 flex items-center gap-3 sm:gap-4 hover:border-amber-300/80 hover:shadow-md transition-all cursor-pointer"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
              <FlaskConical size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{t('pendingSpraysKpi')}</p>
              <p className="text-lg sm:text-2xl font-bold text-slate-900 leading-tight mt-0.5 tabular-nums">{pendingPlans.length}</p>
              <p className="text-[10px] sm:text-[11px] font-medium text-slate-500 mt-0.5 tabular-nums truncate">
                {completedPlans.length} {t('completedLabel')}
              </p>
            </div>
          </div>

          <div
            onClick={() => navigate('/market-prices')}
            className="saas-card p-3.5 sm:p-5 flex items-center gap-3 sm:gap-4 hover:border-emerald-300/80 hover:shadow-md transition-all cursor-pointer"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-[#15803d] flex items-center justify-center flex-shrink-0">
              <IndianRupee size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{t('liveMandiSample')}</p>
              <p className="text-sm sm:text-lg font-bold text-slate-900 leading-tight mt-0.5 truncate tabular-nums">
                {topMandiRate ? `${topMandiRate.commodity} ₹${topMandiRate.modalPrice}/qtl` : t('agmarknetLive')}
              </p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 truncate">
                {topMandiRate ? topMandiRate.market : `${t('checkStatePrices')} (${farmerState})`}
              </p>
            </div>
          </div>

          <div
            onClick={() => navigate('/treatments')}
            className="saas-card p-3.5 sm:p-5 flex items-center gap-3 sm:gap-4 hover:border-sky-300/80 hover:shadow-md transition-all cursor-pointer"
          >
            <div
              className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center flex-shrink-0 ${
                rainRisk || windHigh
                  ? 'bg-amber-50 border-amber-100 text-amber-700'
                  : 'bg-sky-50 border-sky-100 text-sky-700'
              }`}
            >
              <Wind size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{t('sprayWeatherKpi')}</p>
              <p className="text-sm sm:text-lg font-bold text-slate-900 leading-tight mt-0.5 truncate">{sprayWindowLabel}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 tabular-nums truncate">
                {weather ? `Wind ${weather.windSpeed} km/h · ${weather.humidity}% RH` : 'Calm window 6–9 AM'}
              </p>
            </div>
          </div>
        </div>

        {/* Middle Row: Pending Spray Tasks + Weather & Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 saas-card p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900">{t('todaysSprayTasks')}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('tankMixSub')}
                </p>
              </div>
              <Link
                to="/treatments"
                className="text-xs font-semibold text-[#15803d] hover:underline inline-flex items-center gap-1"
              >
                {t('tankCalculatorLink')} <ArrowRight size={13} />
              </Link>
            </div>

            {treatmentPlans.length === 0 ? (
              <div className="rounded-xl bg-[#f6f8f6] border border-dashed border-slate-200 p-7 text-center">
                <p className="text-xs font-medium text-slate-700">{t('noActiveTreatments')}</p>
                <button
                  onClick={() => navigate('/home')}
                  className="mt-3 h-9 px-4 rounded-lg bg-[#15803d] text-white text-xs font-semibold cursor-pointer"
                >
                  {t('scanCropToBegin')}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                {treatmentPlans.slice(0, 4).map((plan) => (
                  <div
                    key={plan.id}
                    className="p-3.5 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-slate-900">
                          {plan.crop} — {plan.disease}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            plan.status === 'Sprayed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {plan.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {plan.product} · <strong className="text-slate-700">{plan.dosePerLiter} {plan.doseUnit}/L</strong> (
                        {(plan.dosePerLiter * 15).toFixed(0)} {plan.doseUnit} / 15L)
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePlanId(plan.id);
                          navigate('/treatments');
                        }}
                        className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
                      >
                        {t('mixTankBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTreatmentPlan(plan.id, {
                            status: plan.status === 'Sprayed' ? 'Pending' : 'Sprayed',
                          })
                        }
                        className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          plan.status === 'Sprayed'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-[#15803d] hover:bg-[#166534] text-white'
                        }`}
                      >
                        <CheckCircle2 size={13} />
                        {plan.status === 'Sprayed' ? t('doneBtn') : t('markSprayedBtn')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="saas-card p-5 sm:p-6 space-y-5">
            {weather && (
              <div className="rounded-xl bg-[#f6f8f6] border border-[#e3e8e4] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <CloudSun size={15} className="text-[#15803d]" /> {t('localWeather')}
                  </span>
                  <span className="text-lg font-bold text-slate-900 tabular-nums">{weather.temp}°C</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 tabular-nums">
                  <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/70 inline-flex items-center gap-1.5">
                    <Wind size={12} className="text-slate-400" /> {weather.windSpeed} km/h
                  </div>
                  <div className="bg-white rounded-lg px-2.5 py-1.5 border border-slate-200/70 inline-flex items-center gap-1.5">
                    <Droplets size={12} className="text-slate-400" /> {weather.rainfall} mm
                  </div>
                </div>
                <p
                  className={`text-xs font-medium pt-0.5 ${
                    rainRisk || windHigh ? 'text-amber-800' : 'text-[#15803d]'
                  }`}
                >
                  {sprayWindowLabel}:{' '}
                  {rainRisk
                    ? 'Delay spray until leaves dry.'
                    : windHigh
                    ? 'Delay foliar spray to avoid wind drift.'
                    : 'Suitable conditions for foliar spray.'}
                </p>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[15px] font-semibold text-slate-900">{t('farmUpdates')}</h3>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Live
                </span>
              </div>

              <div className="space-y-3">
                {alerts.slice(0, 4).map((alert) => (
                  <div key={alert.id} className="flex items-start gap-2.5 text-xs">
                    <span
                      className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                        alert.type === 'danger'
                          ? 'bg-red-500'
                          : alert.type === 'warning'
                          ? 'bg-amber-500'
                          : alert.type === 'success'
                          ? 'bg-[#15803d]'
                          : 'bg-sky-500'
                      }`}
                    />
                    <div>
                      <p className="font-semibold text-slate-800 leading-snug">{alert.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{alert.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Live Mandi Market Rates Snapshot */}
        <div className="saas-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-[15px] font-semibold text-slate-900">
                {t('dailyMandiRatesCard')} ({farmerState})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('compareMandisProfit')}
              </p>
            </div>
            <Link to="/market-prices" className="text-xs font-semibold text-[#15803d] hover:underline inline-flex items-center gap-1">
              {t('openAllMandis')} <ArrowRight size={13} />
            </Link>
          </div>

          {liveRates.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{t('loadingMandiMsg')}</p>
          ) : (
            <>
              <div className="sm:hidden divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                {liveRates.map((r, idx) => (
                  <div
                    key={`dm-${r.market}-${r.commodity}-${idx}`}
                    onClick={() => navigate('/market-prices', { state: { crop: r.commodity } })}
                    className="p-3 hover:bg-emerald-50/40 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">{r.commodity}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {r.market}, {r.district}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0 tabular-nums">
                      <p className="text-xs font-bold text-[#15803d]">₹{r.modalPrice.toLocaleString('en-IN')}/qtl</p>
                      <p className="text-[10px] text-slate-500">₹{r.modalPerKg.toFixed(1)}/kg</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden sm:block overflow-x-auto border border-slate-200/80 rounded-xl">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#f6f8f6] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">{t('thCommodity')}</th>
                      <th className="py-3 px-4">{t('thApmcMarket')}</th>
                      <th className="py-3 px-4">{t('thMinMax')}</th>
                      <th className="py-3 px-4">{t('thModal')}</th>
                      <th className="py-3 px-4 text-right">{t('thPerKg')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {liveRates.map((r, idx) => (
                      <tr
                        key={`${r.market}-${r.commodity}-${idx}`}
                        onClick={() => navigate('/market-prices', { state: { crop: r.commodity } })}
                        className="hover:bg-emerald-50/40 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {r.commodity}{' '}
                          <span className="font-normal text-xs text-slate-400">({r.variety || 'FAQ'})</span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {r.market}, {r.district}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                          ₹{r.minPrice.toLocaleString('en-IN')} – ₹{r.maxPrice.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#15803d] tabular-nums">
                          ₹{r.modalPrice.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-slate-800 tabular-nums">
                          ₹{r.modalPerKg.toFixed(1)} / kg
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};

export default Dashboard;
