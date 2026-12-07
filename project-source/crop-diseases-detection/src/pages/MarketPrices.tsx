import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  TrendingUp,
  Search,
  RefreshCw,
  MapPin,
  Calculator,
  IndianRupee,
  Mic,
  ArrowUpRight,
  AlertCircle,
  X,
} from 'lucide-react';
import WorkspaceLayout from '../components/WorkspaceLayout';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import type { TranslationKey } from '../translations';

export interface MarketRecord {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  arrivalDate: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  modalPerKg: number;
  isBenchmark?: boolean;
}

const INDIAN_STATES = [
  'All India',
  'Karnataka',
  'Maharashtra',
  'Andhra Pradesh',
  'Telangana',
  'Tamil Nadu',
  'Kerala',
  'Gujarat',
  'Madhya Pradesh',
  'Uttar Pradesh',
  'Punjab',
  'Haryana',
  'Rajasthan',
  'Odisha',
  'West Bengal',
];

const CROP_CATEGORIES: Record<string, string[]> = {
  'All Crops': [
    'All Crops',
    'Maize',
    'Sunflower',
    'Paddy',
    'Wheat',
    'Ragi',
    'Jowar',
    'Bajra',
    'Groundnut',
    'Soyabean',
    'Cotton',
    'Sugarcane',
    'Tur',
    'Bengal Gram',
    'Green Gram',
    'Black Gram',
    'Onion',
    'Tomato',
    'Potato',
    'Green Chilli',
    'Brinjal',
    'Okra',
    'Cabbage',
    'Garlic',
    'Turmeric',
    'Arecanut',
    'Coconut',
    'Mango',
    'Banana',
    'Pomegranate',
    'Grapes',
    'Papaya',
    'Guava',
    'Fig',
    'Dragon Fruit',
    'Apple',
    'Watermelon',
    'Pineapple',
  ],
  'Grains & Millets': ['All Crops', 'Maize', 'Paddy', 'Wheat', 'Ragi', 'Jowar', 'Bajra'],
  'Oilseeds & Cash': ['All Crops', 'Sunflower', 'Groundnut', 'Soyabean', 'Cotton', 'Sugarcane'],
  Pulses: ['All Crops', 'Tur', 'Bengal Gram', 'Green Gram', 'Black Gram'],
  Vegetables: ['All Crops', 'Onion', 'Tomato', 'Potato', 'Green Chilli', 'Brinjal', 'Okra', 'Cabbage', 'Cauliflower', 'Garlic', 'Ginger', 'Carrot', 'Bitter Gourd'],
  Fruits: ['All Crops', 'Mango', 'Banana', 'Pomegranate', 'Grapes', 'Papaya', 'Guava', 'Fig', 'Dragon Fruit', 'Apple', 'Orange', 'Watermelon', 'Pineapple'],
  'Spices & Plantation': ['All Crops', 'Arecanut', 'Coconut', 'Turmeric', 'Coffee', 'Black Pepper', 'Cardamom'],
};

const ALL_KNOWN_CROPS = Array.from(
  new Set(Object.values(CROP_CATEGORIES).flat().filter((c) => c !== 'All Crops'))
);

const CATEGORY_LABEL_KEYS: Record<string, TranslationKey> = {
  'All Crops': 'catAllCrops',
  'Grains & Millets': 'catGrains',
  'Oilseeds & Cash': 'catOilseeds',
  Pulses: 'catPulses',
  Vegetables: 'catVegetables',
  Fruits: 'catFruits',
  'Spices & Plantation': 'catSpices',
};

const MarketPrices = () => {
  const location = useLocation();
  const { farmerState, setFarmerState, searchQuery, setMarketSnapshot, openChatbot } = useFarm();
  const { t } = useLanguage();

  const navState = (location.state as { crop?: string; q?: string }) || {};
  const [selectedCategory, setSelectedCategory] = useState<string>('All Crops');
  const [selectedCommodity, setSelectedCommodity] = useState<string>(navState.crop || 'All Crops');
  const [localSearch, setLocalSearch] = useState<string>(navState.q || searchQuery || '');
  const [records, setRecords] = useState<MarketRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('Government of India · Agmarknet');
  const [isEstimate, setIsEstimate] = useState<boolean>(false);
  const [scopeNote, setScopeNote] = useState<string>('');

  // Harvest Profit Calculator states
  const [calcCommodity, setCalcCommodity] = useState<string>('Onion');
  const [calcMarket, setCalcMarket] = useState<string>('Selected Mandi Rate');
  const [ratePerQuintal, setRatePerQuintal] = useState<number>(3200);
  const [harvestQuintals, setHarvestQuintals] = useState<number>(12);
  const [expenseRupees, setExpenseRupees] = useState<number>(6500);

  const fetchPrices = async (stateVal: string, commodityVal: string, qVal: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (stateVal && stateVal !== 'All India') params.set('state', stateVal);
      if (commodityVal && commodityVal !== 'All Crops') params.set('commodity', commodityVal);
      if (qVal.trim()) params.set('q', qVal.trim());
      params.set('limit', '80');

      const res = await fetch(`http://localhost:5000/api/market-prices?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not load live mandi prices');
      }
      const list: MarketRecord[] = data.records || [];
      setRecords(list);
      setUpdatedAt(data.updatedAt || '');
      setSourceLabel(data.source || 'Government of India · Agmarknet');
      setIsEstimate(Boolean(data.isEstimate));
      if (data.scope === 'all_india_fallback') {
        setScopeNote(`No APMC arrivals today in ${stateVal} for ${commodityVal} — showing All India mandis.`);
      } else {
        setScopeNote('');
      }
      if (list.length > 0) {
        setMarketSnapshot(list.slice(0, 8));
        setCalcCommodity(list[0].commodity);
        setCalcMarket(`${list[0].market}, ${list[0].state}`);
        setRatePerQuintal(list[0].modalPrice);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to market data server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (navState.q !== undefined) {
      setLocalSearch(navState.q);
      setSelectedCommodity('All Crops');
    } else if (navState.crop) {
      setSelectedCommodity(navState.crop);
    }
  }, [navState.crop, navState.q]);

  useEffect(() => {
    if (searchQuery && searchQuery !== localSearch) {
      setLocalSearch(searchQuery);
      setSelectedCommodity('All Crops');
    }
  }, [searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const effectiveCommodity = localSearch.trim() ? 'All Crops' : selectedCommodity;
      fetchPrices(farmerState, effectiveCommodity, localSearch);
    }, 250);
    return () => clearTimeout(timer);
  }, [farmerState, selectedCommodity, localSearch]);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = localSearch.trim();
    if (q) {
      setSelectedCommodity('All Crops');
      fetchPrices(farmerState, 'All Crops', q);
    } else {
      fetchPrices(farmerState, selectedCommodity, '');
    }
  };

  const modalList = records.map((r) => r.modalPrice).filter((n) => n > 0);
  const avgModal = modalList.length
    ? Math.round(modalList.reduce((a, b) => a + b, 0) / modalList.length)
    : 0;
  const maxModal = modalList.length ? Math.max(...modalList) : 0;
  const minModal = modalList.length ? Math.min(...modalList) : 0;

  const grossValue = Math.round(harvestQuintals * ratePerQuintal);
  const netReturn = grossValue - expenseRupees;

  return (
    <WorkspaceLayout title={t('pageTitleMarket')}>
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Banner & Filters */}
        <div className="saas-card p-4 sm:p-6 space-y-3.5 sm:space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium leading-snug ${
                    isEstimate
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                      isEstimate ? 'bg-amber-600' : 'bg-[#15803d]'
                    }`}
                  />
                  <span>{sourceLabel}</span>
                </span>
                {updatedAt && (
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    Updated {updatedAt.slice(0, 10)}
                  </span>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-1.5 tracking-tight">
                {t('compareMandiHeading')}
              </h2>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full md:w-auto">
              <div className="flex items-center gap-1.5 bg-[#f6f8f6] border border-slate-200 rounded-lg px-3 h-9 text-xs sm:w-40">
                <MapPin size={14} className="text-[#15803d] flex-shrink-0" />
                <select
                  value={farmerState}
                  onChange={(e) => setFarmerState(e.target.value)}
                  className="bg-transparent font-medium text-slate-800 outline-none cursor-pointer w-full"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-1.5 bg-[#f6f8f6] border border-slate-200 rounded-lg pl-3 pr-1 h-9 text-xs focus-within:border-[#15803d] focus-within:bg-white w-full sm:w-60"
              >
                <input
                  type="text"
                  list="all-crop-options"
                  value={localSearch}
                  onChange={(e) => {
                    const v = e.target.value;
                    setLocalSearch(v);
                    if (v.trim()) setSelectedCommodity('All Crops');
                  }}
                  placeholder={t('filterMandiPlaceholder')}
                  className="bg-transparent outline-none w-full min-w-0 text-slate-800 placeholder:text-slate-400"
                />
                {localSearch && (
                  <button
                    type="button"
                    onClick={() => setLocalSearch('')}
                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Clear filter"
                  >
                    <X size={13} />
                  </button>
                )}
                <button
                  type="submit"
                  className="h-7 px-2 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-[#15803d] flex items-center justify-center cursor-pointer flex-shrink-0"
                  aria-label="Search crop prices"
                >
                  <Search size={13} />
                </button>
                <datalist id="all-crop-options">
                  {ALL_KNOWN_CROPS.map((crop) => (
                    <option key={crop} value={crop} />
                  ))}
                </datalist>
              </form>

              <button
                type="button"
                onClick={() => handleSearchSubmit()}
                className="h-9 px-3.5 rounded-lg bg-[#15803d] hover:bg-[#166534] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                {t('refreshBtn')}
              </button>
            </div>
          </div>

          {/* Crop Group Category Tabs (clean horizontal scroll on mobile) */}
          <div className="flex flex-nowrap overflow-x-auto items-center gap-1 border-b border-slate-200/80 whitespace-nowrap -mx-1 px-1">
            {Object.keys(CROP_CATEGORIES).map((cat) => {
              const isCatActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-colors cursor-pointer flex-shrink-0 ${
                    isCatActive
                      ? 'border-[#15803d] text-[#14532d] font-semibold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {CATEGORY_LABEL_KEYS[cat] ? t(CATEGORY_LABEL_KEYS[cat]) : cat}
                </button>
              );
            })}
          </div>

          {/* Crop Quick Filter Pills (horizontal scroll on mobile, wrapped on desktop) */}
          <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-1.5 pb-1 whitespace-nowrap">
            {(CROP_CATEGORIES[selectedCategory] || CROP_CATEGORIES['All Crops']).map((crop) => {
              const active = !localSearch.trim() && selectedCommodity.toLowerCase() === crop.toLowerCase();
              return (
                <button
                  key={crop}
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    setSelectedCommodity(crop);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer flex-shrink-0 ${
                    active
                      ? 'bg-[#15803d] border-[#15803d] text-white shadow-2xs'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-emerald-50/70 hover:border-emerald-300'
                  }`}
                >
                  {crop === 'All Crops' ? t('catAllCrops') : crop}
                </button>
              );
            })}
          </div>

          {scopeNote && (
            <div className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              {scopeNote}
            </div>
          )}
        </div>

        {/* Summary Price KPIs */}
        {records.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            <div className="saas-card p-3 sm:p-5">
              <p className="text-[10px] sm:text-xs font-medium text-slate-500 truncate">{t('lowestModalRate')}</p>
              <p className="text-sm sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 tabular-nums">
                ₹{minModal.toLocaleString('en-IN')}
                <span className="hidden sm:inline text-xs font-normal text-slate-500"> / qtl</span>
              </p>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 tabular-nums">₹{(minModal / 100).toFixed(1)}/kg</p>
            </div>

            <div className="saas-card p-3 sm:p-5 border-emerald-200/80 bg-emerald-50/20">
              <p className="text-[10px] sm:text-xs font-medium text-emerald-800 truncate">{t('averageModalPrice')}</p>
              <p className="text-sm sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 tabular-nums">
                ₹{avgModal.toLocaleString('en-IN')}
                <span className="hidden sm:inline text-xs font-normal text-slate-500"> / qtl</span>
              </p>
              <p className="text-[10px] sm:text-xs text-emerald-700 mt-0.5 tabular-nums">₹{(avgModal / 100).toFixed(1)}/kg</p>
            </div>

            <div className="saas-card p-3 sm:p-5">
              <p className="text-[10px] sm:text-xs font-medium text-slate-500 truncate">{t('highestModalPrice')}</p>
              <p className="text-sm sm:text-2xl font-bold text-[#15803d] mt-0.5 sm:mt-1 inline-flex items-center gap-0.5 sm:gap-1 tabular-nums">
                ₹{maxModal.toLocaleString('en-IN')} <ArrowUpRight size={14} className="hidden sm:inline" />
              </p>
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 tabular-nums">₹{(maxModal / 100).toFixed(1)}/kg</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Live Mandi Table */}
          <div className="lg:col-span-8 saas-card overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h3 className="text-[15px] font-semibold text-slate-900 flex items-center gap-2">
                <TrendingUp size={16} className="text-[#15803d]" />
                {t('dailyMandiArrivals')} ({records.length} {t('marketsCountLabel')})
              </h3>
              <span className="text-xs text-slate-500">{t('clickRowToCalculate')}</span>
            </div>

            {error && (
              <div className="m-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle size={15} /> {error}
              </div>
            )}

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {t('loadingMandiMsg')}
              </div>
            ) : records.length === 0 ? (
              <div className="p-6 sm:p-8 text-center space-y-2.5">
                <p className="text-xs font-bold text-slate-800">
                  No daily APMC arrivals listed right now for &ldquo;{localSearch.trim() || selectedCommodity}&rdquo; in {farmerState}.
                </p>
                <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                  Try clearing filters, switching state to All India, or asking the Voice Advisor for regional market benchmarks.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLocalSearch('');
                      setFarmerState('All India');
                      setSelectedCommodity('All Crops');
                    }}
                    className="h-8 px-3 rounded-lg bg-[#15803d] text-white text-xs font-semibold cursor-pointer"
                  >
                    Show All India Mandis
                  </button>
                  <button
                    type="button"
                    onClick={() => openChatbot(`What is today's wholesale rate for ${localSearch.trim() || selectedCommodity} in ${farmerState}?`)}
                    className="h-8 px-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Mic size={12} /> Ask Voice Advisor
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Mobile Card List (Clean, readable on narrow phones) */}
                <div className="sm:hidden divide-y divide-slate-100">
                  {records.map((rec, idx) => (
                    <div
                      key={`m-${rec.market}-${rec.commodity}-${idx}`}
                      onClick={() => {
                        setCalcCommodity(rec.commodity);
                        setCalcMarket(`${rec.market} (${rec.state})`);
                        setRatePerQuintal(rec.modalPrice);
                      }}
                      className="p-3.5 hover:bg-emerald-50/40 active:bg-emerald-50 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-slate-900">{rec.commodity}</p>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                                rec.isBenchmark || rec.grade?.toLowerCase() === 'benchmark'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {rec.isBenchmark || rec.grade?.toLowerCase() === 'benchmark' ? t('badgeBenchmark') : t('badgeLiveApmc')}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 truncate">
                            {rec.market} · {rec.district}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0 tabular-nums">
                          <p className="text-sm font-bold text-[#15803d]">
                            ₹{rec.modalPrice.toLocaleString('en-IN')}/qtl
                          </p>
                          <p className="text-[11px] font-medium text-slate-700">
                            ₹{rec.modalPerKg.toFixed(1)}/kg
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>{rec.variety || 'FAQ'} · {rec.arrivalDate}</span>
                        <span>Min–Max: ₹{rec.minPrice.toLocaleString('en-IN')}–₹{rec.maxPrice.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto max-h-[520px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-2.5 px-3.5">{t('thCommodity')}</th>
                        <th className="py-2.5 px-3.5">{t('thApmcMarket')}</th>
                        <th className="py-2.5 px-3.5 text-right">{t('thMinMax')}</th>
                        <th className="py-2.5 px-3.5 text-right">{t('thModal')}</th>
                        <th className="py-2.5 px-3.5 text-right">{t('thPerKg')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {records.map((rec, idx) => (
                        <tr
                          key={`${rec.market}-${rec.commodity}-${rec.variety}-${idx}`}
                          onClick={() => {
                            setCalcCommodity(rec.commodity);
                            setCalcMarket(`${rec.market} (${rec.state})`);
                            setRatePerQuintal(rec.modalPrice);
                          }}
                          className="hover:bg-emerald-50/60 transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-3.5">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-slate-900">{rec.commodity}</p>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  rec.isBenchmark || rec.grade?.toLowerCase() === 'benchmark'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {rec.isBenchmark || rec.grade?.toLowerCase() === 'benchmark' ? t('badgeBenchmark') : t('badgeLiveApmc')}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500">
                              {rec.variety || 'FAQ'} · {rec.arrivalDate}
                            </p>
                          </td>
                          <td className="py-2.5 px-3.5">
                            <p className="font-semibold text-slate-800">{rec.market}</p>
                            <p className="text-[10px] text-slate-500">
                              {rec.district}, {rec.state}
                            </p>
                          </td>
                          <td className="py-2.5 px-3.5 text-right text-slate-600 tabular-nums">
                            ₹{rec.minPrice.toLocaleString('en-IN')} – ₹{rec.maxPrice.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3.5 text-right font-extrabold text-[#1c7c44] tabular-nums">
                            ₹{rec.modalPrice.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3.5 text-right font-bold text-slate-800 tabular-nums">
                            ₹{rec.modalPerKg.toFixed(1)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Right: Farmer Harvest Profit Estimator */}
          <div className="lg:col-span-4 space-y-4">
            <div className="saas-card p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <Calculator size={15} className="text-[#15803d]" />
                  {t('harvestEstimatorTitle')}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {calcCommodity} · {calcMarket}
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('marketPriceLabel')}
                  </label>
                  <input
                    type="number"
                    min="100"
                    step="50"
                    value={ratePerQuintal}
                    onChange={(e) => setRatePerQuintal(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 h-9 rounded-md border border-slate-300 font-semibold text-slate-900 outline-none focus:border-[#15803d] tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('harvestQtyLabel')}
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={harvestQuintals}
                    onChange={(e) => setHarvestQuintals(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 h-9 rounded-md border border-slate-300 font-semibold text-slate-900 outline-none focus:border-[#15803d] tabular-nums"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                    = {Math.round(harvestQuintals * 100)} kg {t('totalProduceKg')}
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    {t('expenseLabel')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="250"
                    value={expenseRupees}
                    onChange={(e) => setExpenseRupees(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 h-9 rounded-md border border-slate-300 font-semibold text-slate-900 outline-none focus:border-[#15803d] tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-md bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">{t('grossMandiValue')}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">₹{grossValue.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200">
                  <span className="font-semibold text-slate-800 inline-flex items-center gap-1">
                    <IndianRupee size={13} /> {t('estimatedNetReturn')}
                  </span>
                  <span
                    className={`text-base font-semibold tabular-nums ${
                      netReturn >= 0 ? 'text-[#15803d]' : 'text-red-700'
                    }`}
                  >
                    ₹{netReturn.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  openChatbot(
                    `Should I sell ${calcCommodity} now in ${calcMarket} at ₹${ratePerQuintal}/qtl?`
                  )
                }
                className="w-full h-9 px-3 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Mic size={13} className="text-[#15803d]" /> {t('askAiWhenToSell')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
};

export default MarketPrices;
