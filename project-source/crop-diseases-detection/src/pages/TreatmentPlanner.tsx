import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FlaskConical,
  Droplets,
  ShieldAlert,
  CheckCircle2,
  Clock,
  CloudSun,
  Wind,
  Plus,
  Trash2,
  Sprout,
  ScanLine,
} from 'lucide-react';
import WorkspaceLayout from '../components/WorkspaceLayout';
import { useFarm, type SprayerType } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import { getCurrentWeather, getUserLocation, type WeatherData } from '../services/weatherService';

const SPRAYER_CAPACITY: Record<SprayerType, number> = {
  'Knapsack (15L)': 15,
  'Power Sprayer (200L)': 200,
  'Tractor Boom (400L)': 400,
};

const TreatmentPlanner = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const {
    treatmentPlans,
    activePlanId,
    setActivePlanId,
    createTreatmentPlan,
    updateTreatmentPlan,
    removeTreatmentPlan,
    farmerState,
  } = useFarm();

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newCrop, setNewCrop] = useState('Fig');
  const [newDisease, setNewDisease] = useState('Anthracnose / Fruit Spot');
  const [newPlot, setNewPlot] = useState(farmerState);
  const [newProduct, setNewProduct] = useState('Copper Oxychloride 50 WP (2.5 g/L)');

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const coords = await getUserLocation();
        const w = await getCurrentWeather(coords);
        if (mounted) setWeather(w);
      } catch {
        // optional
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const activePlan =
    treatmentPlans.find((p) => p.id === activePlanId) || treatmentPlans[0] || null;

  // Dosage calculations tailored to real farmer spray equipment
  const tankCapL = activePlan ? SPRAYER_CAPACITY[activePlan.sprayerType] : 15;
  const totalWaterL = activePlan ? Math.round(activePlan.areaAcres * activePlan.waterLitersPerAcre) : 0;
  const tanksNeeded = activePlan ? Math.max(1, Math.ceil(totalWaterL / tankCapL)) : 0;
  const perTankProduct = activePlan ? Number((activePlan.dosePerLiter * tankCapL).toFixed(1)) : 0;
  const totalProduct = activePlan ? Number((activePlan.dosePerLiter * totalWaterL).toFixed(1)) : 0;

  // Weather spray window suitability
  const windHigh = weather ? weather.windSpeed > 15 : false;
  const rainRisk = weather ? weather.rainfall > 0.2 || weather.condition === 'Rain' || weather.condition === 'Thunderstorm' : false;
  const spraySafe = !windHigh && !rainRisk;

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    createTreatmentPlan({
      crop: newCrop.trim() || 'Crop',
      disease: newDisease.trim() || 'Foliar Infection',
      plotLabel: newPlot,
      product: newProduct.trim() || 'Mancozeb 75 WP (2.5 g/L)',
    });
    setShowNewForm(false);
  };

  return (
    <WorkspaceLayout title={t('pageTitleTreatments')}>
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Weather Spray Readiness Banner */}
        <div
          className={`saas-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 ${
            spraySafe
              ? 'border-l-[#15803d]'
              : 'border-l-amber-500'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                spraySafe
                  ? 'bg-emerald-50 border-emerald-100 text-[#15803d]'
                  : 'bg-amber-50 border-amber-100 text-amber-700'
              }`}
            >
              {spraySafe ? <CloudSun size={18} /> : <Wind size={18} />}
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">
                {rainRisk
                  ? t('weatherRainAlert')
                  : windHigh
                  ? t('weatherWindAlert')
                  : t('weatherGoodSpray')}
              </h2>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {weather
                  ? `${weather.location}: ${weather.temp}°C · Wind ${weather.windSpeed} km/h · Humidity ${weather.humidity}% · Rainfall ${weather.rainfall} mm`
                  : 'Wind < 15 km/h · No rain for 4 hours after spraying.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setShowNewForm((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> {t('addSprayPlanBtn')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/home')}
              className="h-9 px-3.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ScanLine size={14} /> {t('navScanCrop')}
            </button>
          </div>
        </div>

        {/* Optional Quick New Plan Form */}
        {showNewForm && (
          <form
            onSubmit={handleAddPlan}
            className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end shadow-xs"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Crop / Fruit</label>
              <input
                type="text"
                value={newCrop}
                onChange={(e) => setNewCrop(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-emerald-500"
                placeholder="e.g. Fig, Onion, Dragon Fruit"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Disease / Pest</label>
              <input
                type="text"
                value={newDisease}
                onChange={(e) => setNewDisease(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-emerald-500"
                placeholder="e.g. Purple Blotch"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Region / State</label>
              <input
                type="text"
                value={newPlot}
                onChange={(e) => setNewPlot(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-emerald-500"
                placeholder="e.g. Karnataka"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Fungicide / Organic & Dose</label>
              <input
                type="text"
                value={newProduct}
                onChange={(e) => setNewProduct(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1c7c44] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
            >
              {t('savePlanBtn')}
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Farmer's Treatment Queue */}
          <div className="lg:col-span-5 saas-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">{t('yourSpraySchedule')}</h3>
              <span className="text-[11px] text-slate-500 tabular-nums">{treatmentPlans.length} {t('plansLabel')}</span>
            </div>

            {treatmentPlans.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 rounded-md border border-dashed border-slate-200">
                <p className="text-xs font-medium text-slate-700">No treatment plans yet</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Scan a diseased crop or click &ldquo;Add Spray Plan&rdquo; above to calculate tank mixtures.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-0.5">
                {treatmentPlans.map((plan) => {
                  const selected = activePlan?.id === plan.id;
                  return (
                    <div
                      key={plan.id}
                      onClick={() => setActivePlanId(plan.id)}
                      className={`p-3 rounded-md border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-50/60 border-[#15803d]'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                            {plan.plotLabel} · {plan.areaAcres} ac
                          </span>
                          <h4 className="text-xs font-semibold text-slate-900 mt-0.5">
                            {plan.crop} — {plan.disease}
                          </h4>
                          <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">{plan.product}</p>
                        </div>

                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-medium border whitespace-nowrap ${
                            plan.status === 'Sprayed'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : plan.status === 'Scheduled Today'
                              ? 'bg-sky-50 text-sky-800 border-sky-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {plan.status}
                        </span>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {plan.sprayerType} · {plan.dosePerLiter} {plan.doseUnit}/L
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeTreatmentPlan(plan.id);
                          }}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete plan"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Tank Mix & Dosage Calculator for Selected Plan */}
          {activePlan && (
            <div className="lg:col-span-7 saas-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#15803d]">
                    {t('tankCalculatorTitle')}
                  </span>
                  <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                    {activePlan.crop} — {activePlan.disease}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activePlan.plotLabel} · {activePlan.product}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateTreatmentPlan(activePlan.id, {
                        status: activePlan.status === 'Sprayed' ? 'Pending' : 'Sprayed',
                      })
                    }
                    className={`h-8 px-3 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activePlan.status === 'Sprayed'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-[#15803d] hover:bg-[#166534] text-white'
                    }`}
                  >
                    {activePlan.status === 'Sprayed' ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                    {activePlan.status === 'Sprayed' ? t('doneBtn') : t('markAsSprayedBtn')}
                  </button>
                </div>
              </div>

              {/* Farmer Inputs: Sprayer Type, Acres, Water Volume, Dose/Liter */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">{t('sprayerEquipmentLabel')}</label>
                  <select
                    value={activePlan.sprayerType}
                    onChange={(e) =>
                      updateTreatmentPlan(activePlan.id, { sprayerType: e.target.value as SprayerType })
                    }
                    className="w-full px-2.5 h-9 rounded-md border border-slate-300 bg-white font-medium text-slate-800 outline-none focus:border-[#15803d]"
                  >
                    <option value="Knapsack (15L)">Knapsack Pump (15 L)</option>
                    <option value="Power Sprayer (200L)">Power Tank (200 L)</option>
                    <option value="Tractor Boom (400L)">Tractor Sprayer (400 L)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">{t('fieldAreaLabel')}</label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={activePlan.areaAcres}
                    onChange={(e) =>
                      updateTreatmentPlan(activePlan.id, {
                        areaAcres: Math.max(0.1, parseFloat(e.target.value) || 0.5),
                      })
                    }
                    className="w-full px-2.5 h-9 rounded-md border border-slate-300 font-medium text-slate-800 outline-none focus:border-[#15803d] tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Dose ({activePlan.doseUnit} per Liter)
                  </label>
                  <input
                    type="number"
                    min="0.2"
                    step="0.5"
                    value={activePlan.dosePerLiter}
                    onChange={(e) =>
                      updateTreatmentPlan(activePlan.id, {
                        dosePerLiter: Math.max(0.1, parseFloat(e.target.value) || 1),
                      })
                    }
                    className="w-full px-2.5 h-9 rounded-md border border-slate-300 font-medium text-slate-800 outline-none focus:border-[#15803d] tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">{t('waterPerAcreLabel')}</label>
                  <input
                    type="number"
                    min="50"
                    step="10"
                    value={activePlan.waterLitersPerAcre}
                    onChange={(e) =>
                      updateTreatmentPlan(activePlan.id, {
                        waterLitersPerAcre: Math.max(50, parseInt(e.target.value, 10) || 150),
                      })
                    }
                    className="w-full px-2.5 h-9 rounded-md border border-slate-300 font-medium text-slate-800 outline-none focus:border-[#15803d] tabular-nums"
                  />
                </div>
              </div>

              {/* Computed Farmer Mixing Readout */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                    <FlaskConical size={12} className="text-[#15803d]" /> {t('perTankDoseLabel')}
                  </div>
                  <p className="text-lg font-semibold text-slate-900 mt-1 tabular-nums">
                    {perTankProduct} {activePlan.doseUnit}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">{tankCapL} L</p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                    <Droplets size={12} className="text-[#15803d]" /> {t('tanksNeededLabel')}
                  </div>
                  <p className="text-lg font-semibold text-slate-900 mt-1 tabular-nums">{tanksNeeded}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">{totalWaterL} L {t('waterNeededTotal')}</p>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <p className="text-[11px] font-medium text-slate-600">{t('totalMedicineLabel')}</p>
                  <p className="text-lg font-semibold text-slate-900 mt-1 tabular-nums">
                    {totalProduct >= 1000
                      ? `${(totalProduct / 1000).toFixed(2)} ${activePlan.doseUnit === 'ml' ? 'L' : 'kg'}`
                      : `${totalProduct} ${activePlan.doseUnit}`}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5 tabular-nums">{activePlan.areaAcres} ac</p>
                </div>

                <div className="bg-amber-50/70 border border-amber-200 rounded-md p-3">
                  <p className="text-[11px] font-medium text-amber-800">{t('phiSafetyLabel')}</p>
                  <p className="text-lg font-semibold text-amber-950 mt-1 tabular-nums">{activePlan.phiDays} Days</p>
                  <p className="text-[10px] text-amber-700 mt-0.5">PHI</p>
                </div>
              </div>

              {/* Organic Alternative + Safety Reminder */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-md bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Sprout size={14} className="text-[#15803d]" /> {t('organicOptionLabel')}
                  </p>
                  <p className="text-slate-600 leading-relaxed">{activePlan.organicOption}</p>
                </div>

                <div className="rounded-md bg-amber-50/60 border border-amber-200 p-3.5 space-y-1.5">
                  <p className="font-semibold text-amber-900 flex items-center gap-1.5">
                    <ShieldAlert size={14} /> Farmer Spray Safety &amp; Notes
                  </p>
                  <p className="text-slate-700 leading-relaxed">
                    {activePlan.notes} Wear gloves and mask, spray along wind direction, and clean nozzles afterwards.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
};

export default TreatmentPlanner;

