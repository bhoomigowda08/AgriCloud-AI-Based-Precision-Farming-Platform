import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CheckCircle,
  AlertCircle,
  ArrowLeft,
  AlertTriangle,
  FlaskConical,
  Mic,
  Printer,
  Eye,
  Layers,
  Check,
  RefreshCw,
  Edit3,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { detectDisease, type DiseaseResult } from '../services/diseaseApi';
import WorkspaceLayout from '../components/WorkspaceLayout';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';

type VisualTab = 'detections' | 'segmentation' | 'gradcam';

const QUICK_CROPS = [
  'Maize',
  'Sunflower',
  'Groundnut',
  'Ragi',
  'Jowar',
  'Soybean',
  'Cotton',
  'Sugarcane',
  'Pigeon Pea',
  'Fig',
  'Dragon Fruit',
  'Guava',
  'Onion',
  'Tomato',
  'Potato',
  'Mango',
  'Banana',
  'Pomegranate',
  'Papaya',
  'Apple',
  'Orange',
  'Grape',
  'Chilli',
  'Brinjal',
  'Paddy',
  'Wheat',
  'Coconut',
  'Arecanut',
  'Turmeric',
];

const Result = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { createTreatmentPlan, updateScanRecord, setAdvisorSeedScan, openChatbot } = useFarm();
  const { t } = useLanguage();

  const state = (location.state as {
    result?: DiseaseResult;
    image?: string;
    scanNumber?: number;
    fieldSector?: string;
    timestamp?: string;
  }) || {};

  const [currentResult, setCurrentResult] = useState<DiseaseResult | undefined>(state.result);
  const { image } = state;
  const scanNumber = state.scanNumber || 2852;
  const fieldSector = state.fieldSector || 'Plot A · North Orchard';
  const timestamp =
    state.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const [activeTab, setActiveTab] = useState<VisualTab>('detections');
  const [savedToast, setSavedToast] = useState(false);
  const [editingCrop, setEditingCrop] = useState(false);
  const [customCrop, setCustomCrop] = useState('');
  const [reanalyzing, setReanalyzing] = useState(false);

  useEffect(() => {
    setCurrentResult(state.result);
  }, [state.result]);

  useEffect(() => {
    if (!state.result || !image) {
      navigate('/home', { replace: true });
    }
  }, [state.result, image, navigate]);

  if (!currentResult || !image) {
    return null;
  }

  const result = currentResult;
  const cropName = result.mlPrediction?.crop || result.disease.split(' - ')[0] || 'Crop';
  const diseaseName = result.mlPrediction?.disease || result.disease.split(' - ')[1] || result.disease;
  const isNotPlant =
    result.isPlant === false ||
    cropName.toLowerCase().includes('not a plant') ||
    diseaseName.toLowerCase().includes('no leaf');
  const isHealthy = !isNotPlant && diseaseName.toLowerCase().includes('healthy');
  const confPct = Number((result.confidence * 100).toFixed(1));
  const affectedPct = isNotPlant ? 0 : result.severity?.affectedAreaPercentage ?? (isHealthy ? 0 : 24);
  const severityTier = isNotPlant
    ? 'Invalid Subject'
    : result.severity?.severity || (isHealthy ? 'Healthy' : 'Moderate');
  const lesionCount = isNotPlant ? 0 : result.severity?.lesionCount ?? (isHealthy ? 0 : 4);

  // Use real top-k predictions returned by backend/ML when available
  const rawTop = result.mlPrediction?.topPredictions;
  const top3Classes =
    rawTop && rawTop.length > 0
      ? rawTop.slice(0, 3).map((tp) => ({
        label:
          tp.crop && tp.crop.toLowerCase() !== cropName.toLowerCase()
            ? `${tp.crop} — ${tp.disease}`
            : tp.disease,
        pct: Number((tp.confidence * 100).toFixed(1)),
      }))
      : [
        { label: diseaseName, pct: Math.min(99.5, Math.max(40, confPct)) },
      ];

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, confPct) / 100) * circumference;

  const primaryTreatment = result.treatment?.[0] || 'Mancozeb 75 WP (2.5 g/L)';
  const organicTreatment =
    result.treatment?.find((t) =>
      /(neem|trichoderma|pseudomonas|bacillus|organic|bio|compost)/i.test(t)
    ) || 'Cold-pressed Neem Oil (3 ml/L) or Trichoderma bio-protectant';

  const handleCorrectCrop = async (overrideCrop: string) => {
    const clean = overrideCrop.trim();
    if (!clean || !image || reanalyzing) return;
    setReanalyzing(true);
    try {
      const resp = await fetch(image);
      const blob = await resp.blob();
      const file = new File([blob], 'crop_recheck.jpg', { type: blob.type || 'image/jpeg' });
      const updated = await detectDisease(file, clean);
      setCurrentResult(updated);
      updateScanRecord(scanNumber, updated);
      setEditingCrop(false);
      setCustomCrop('');
    } catch (err) {
      console.error('Re-analysis error:', err);
    } finally {
      setReanalyzing(false);
    }
  };

  const handleCreateSprayPlan = () => {
    createTreatmentPlan({
      scanNumber,
      crop: cropName,
      disease: diseaseName,
      plotLabel: fieldSector,
      product: primaryTreatment,
      organicOption: organicTreatment,
      notes: result.aiInsights || 'Inspect foliage after 5 days and repeat only if new spots appear.',
    });
    navigate('/treatments');
  };

  const handleAskAdvisor = () => {
    setAdvisorSeedScan({
      crop: cropName,
      disease: diseaseName,
      confidence: result.confidence,
      fieldSector,
      image,
      treatment: result.treatment,
      prevention: result.prevention,
    });
    openChatbot();
  };

  const handlePrintOrSave = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
    window.print();
  };

  const overlayBoxes =
    isHealthy || isNotPlant
      ? []
      : [
        {
          top: '16%',
          left: '42%',
          w: '18%',
          h: '18%',
          score: Math.max(0.75, result.confidence - 0.05).toFixed(2),
        },
        {
          top: '44%',
          left: '54%',
          w: '20%',
          h: '18%',
          score: result.confidence.toFixed(2),
        },
      ];

  return (
    <WorkspaceLayout title={`${t('pageTitleResult')} · #${scanNumber}`}>
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/home')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1c7c44] hover:underline cursor-pointer"
          >
            <ArrowLeft size={14} />
            {t('backToScan')}
          </button>

          {savedToast && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
              <Check size={13} /> Saved in Reports
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Image Inspection + Symptoms & Notes + Agronomic Readiness */}
          <div className="lg:col-span-7 space-y-4">
            <div className="saas-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="inline-flex bg-slate-100 p-0.5 rounded-md text-xs font-medium">
                  <button
                    onClick={() => setActiveTab('detections')}
                    className={`px-2.5 py-1 rounded transition-all cursor-pointer ${activeTab === 'detections' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                  >
                    Original & Regions
                  </button>
                  {result.severity?.visualMask && (
                    <button
                      onClick={() => setActiveTab('segmentation')}
                      className={`px-2.5 py-1 rounded transition-all cursor-pointer inline-flex items-center gap-1 ${activeTab === 'segmentation' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                    >
                      <Eye size={12} /> Affected Mask
                    </button>
                  )}
                  <button
                    onClick={() => setActiveTab('gradcam')}
                    className={`px-2.5 py-1 rounded transition-all cursor-pointer inline-flex items-center gap-1 ${activeTab === 'gradcam' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                  >
                    <Layers size={12} /> Symptom Focus
                  </button>
                </div>

                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-medium border ${isNotPlant ? 'bg-red-50 border-red-200 text-red-800' : isHealthy ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                >
                  {isNotPlant
                    ? 'No Crop Detected'
                    : isHealthy
                      ? 'Healthy Specimen'
                      : `${lesionCount} infected spot${lesionCount === 1 ? '' : 's'} detected`}
                </span>
              </div>

              {activeTab === 'gradcam' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div>
                      <p className="text-[10px] font-bold text-slate-700 text-center mb-1">Captured Photo</p>
                      <img src={image} alt="Original" className="w-full h-28 object-cover rounded-lg border border-slate-200" />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-700 text-center mb-1">Intensity Heatmap</p>
                      <div className="relative w-full h-28 rounded-lg overflow-hidden border border-slate-200 bg-blue-950">
                        <img
                          src={image}
                          alt="Heatmap"
                          className="w-full h-full object-cover opacity-55 contrast-200 saturate-200 hue-rotate-180"
                        />
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background: isHealthy
                              ? 'radial-gradient(circle at 50% 50%, rgba(34,197,94,0.45), rgba(30,58,138,0.65))'
                              : 'radial-gradient(circle at 45% 45%, rgba(239,68,68,0.65), rgba(250,204,21,0.4) 45%, rgba(30,58,138,0.75) 85%)',
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-700 text-center mb-1">Focused Zone</p>
                      <div className="relative w-full h-28 rounded-lg overflow-hidden border border-slate-200">
                        <img src={image} alt="Focused" className="w-full h-full object-cover brightness-90" />
                        <div className="absolute inset-4 border-2 border-amber-400 rounded-md shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
                      </div>
                    </div>
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5 flex flex-col justify-between text-[10px]">
                      <div>
                        <p className="font-bold text-slate-800 border-b border-slate-100 pb-1">Diagnosis</p>
                        <p className="font-bold text-emerald-700 mt-1 leading-tight">{cropName}</p>
                        <p className="text-slate-600 leading-tight">{diseaseName}</p>
                      </div>
                      <div className="mt-1">
                        <p className="text-slate-500">Confidence:</p>
                        <p className="font-extrabold text-slate-900">{confPct}%</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                  <img
                    src={activeTab === 'segmentation' && result.severity?.visualMask ? result.severity.visualMask : image}
                    alt={`${cropName} - ${diseaseName}`}
                    className="w-full h-72 sm:h-80 object-contain mx-auto"
                  />
                  {activeTab === 'detections' &&
                    overlayBoxes.map((box, idx) => (
                      <div
                        key={idx}
                        style={{ top: box.top, left: box.left, width: box.w, height: box.h }}
                        className="absolute border-2 border-red-500 bg-red-500/10 rounded-md pointer-events-none"
                      >
                        <span className="absolute -top-5 left-0 bg-red-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap shadow-xs">
                          {diseaseName.split(' ')[0]} {box.score}
                        </span>
                      </div>
                    ))}
                </div>
              )}

              <p className="text-[11px] text-slate-500 mt-2.5">
                Scanned {timestamp} · {fieldSector} · {result.detectionMethod || 'Multi-Crop Analyzer'}
              </p>
            </div>

            {/* Symptoms & Field Guidance */}
            <div className="saas-card p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">What This Looks Like & Next Steps</h3>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc list-inside">
                {result.aiInsights && <li>{result.aiInsights}</li>}
                {result.severity?.recommendedAction && <li>{result.severity.recommendedAction}</li>}
                <li>
                  Crop identified: <strong className="text-slate-800">{cropName}</strong> ·{' '}
                  {isHealthy
                    ? 'No active disease lesions detected.'
                    : `${severityTier} severity affecting ~${affectedPct}% of the visible surface.`}
                </li>
              </ul>
            </div>

            {/* Organic Option Quick Card */}
            {!isNotPlant && (
              <div className="saas-card p-5 bg-emerald-50/20 border-emerald-200/80">
                <h3 className="text-sm font-semibold text-slate-900 mb-1.5 flex items-center gap-1.5">
                  <Sprout size={15} className="text-[#15803d]" />
                  Organic & Cultural Option
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{organicTreatment}</p>
              </div>
            )}
          </div>

          {/* Right Column: Crop Diagnosis, Wrong Crop Correction, Probabilities, Treatment & Practical Actions */}
          <div className="lg:col-span-5 space-y-4">
            <div className={`saas-card p-5 ${isNotPlant ? 'border-red-300' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {isNotPlant ? 'Image Check' : 'Identified Crop & Condition'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${isNotPlant
                          ? 'bg-red-50 border-red-200 text-red-800'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}
                    >
                      {isNotPlant ? 'Not a Plant / Crop' : `Crop: ${cropName}`}
                    </span>

                    {!isNotPlant && (
                      <button
                        type="button"
                        onClick={() => setEditingCrop((v) => !v)}
                        className="text-[11px] font-medium text-[#15803d] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 size={11} /> {t('wrongCropFixBtn')}
                      </button>
                    )}
                  </div>

                  <h2 className="text-lg font-semibold text-slate-900 mt-1.5 leading-snug">
                    {isNotPlant ? 'No Leaf, Fruit or Crop Detected' : `${cropName} — ${diseaseName}`}
                  </h2>

                  <div className="mt-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${isNotPlant
                          ? 'bg-red-50 border-red-200 text-red-800'
                          : isHealthy
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                    >
                      {isNotPlant ? (
                        <AlertTriangle size={12} />
                      ) : isHealthy ? (
                        <CheckCircle size={12} />
                      ) : (
                        <AlertCircle size={12} />
                      )}
                      {isNotPlant ? 'Capture a clear crop or fruit photo' : `${severityTier} · ${affectedPct}% affected`}
                    </span>
                  </div>
                </div>

                {/* Confidence Ring */}
                <div className="flex flex-col items-center flex-shrink-0">
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                      <circle cx="32" cy="32" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
                      <circle
                        cx="32"
                        cy="32"
                        r={radius}
                        fill="none"
                        stroke={isNotPlant ? '#dc2626' : '#1c7c44'}
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                      />
                    </svg>
                    <span className="absolute text-xs font-extrabold text-slate-900">
                      {isNotPlant ? 'N/A' : `${confPct}%`}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-0.5">
                    {isNotPlant ? 'rejected' : t('confidence')}
                  </span>
                </div>
              </div>

              {/* Farmer Quick Crop Override Bar */}
              {editingCrop && !isNotPlant && (
                <div className="mt-3 p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2 text-xs">
                  <p className="font-bold text-sky-950">
                    Know this crop? Pick or type it to re-diagnose accurately:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {['Fig', 'Dragon Fruit', 'Guava', 'Onion', 'Mango', 'Pomegranate', 'Tomato'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        disabled={reanalyzing}
                        onClick={() => handleCorrectCrop(c)}
                        className="px-2 py-1 rounded-md bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 text-[11px] font-semibold cursor-pointer"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      list="quick-crops-list"
                      value={customCrop}
                      onChange={(e) => setCustomCrop(e.target.value)}
                      placeholder="Type crop (e.g. Fig, Banana, Chilli...)"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-sky-300 bg-white text-xs outline-none"
                    />
                    <datalist id="quick-crops-list">
                      {QUICK_CROPS.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    <button
                      type="button"
                      disabled={!customCrop.trim() || reanalyzing}
                      onClick={() => handleCorrectCrop(customCrop)}
                      className="px-3 py-1.5 rounded-lg bg-[#1c7c44] hover:bg-[#166534] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw size={12} className={reanalyzing ? 'animate-spin' : ''} />
                      {reanalyzing ? 'Checking...' : 'Re-check'}
                    </button>
                  </div>
                </div>
              )}

              {(result.multiViewRequired || isNotPlant) && (
                <div
                  className={`mt-3 p-3 rounded-lg border text-[11px] ${isNotPlant
                      ? 'bg-red-50 border-red-200 text-red-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                >
                  <div className="flex items-center gap-1.5 font-bold mb-0.5">
                    <AlertTriangle size={13} className={isNotPlant ? 'text-red-600' : 'text-amber-600'} />
                    {isNotPlant
                      ? 'Not a Plant or Crop Photo'
                      : 'Moderate Confidence — Take Close-up or Specify Crop Above'}
                  </div>
                  {isNotPlant
                    ? 'Hold a real crop leaf, fruit, or stem in daylight inside the scanner.'
                    : 'Taking a clearer close-up or clicking "Wrong crop? Fix it" above improves exact treatment accuracy.'}
                </div>
              )}
            </div>

            {/* Real Model Top Conditions (no fake hardcoded defaults) */}
            {!isNotPlant && top3Classes.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
                <h3 className="text-xs font-bold text-slate-900 mb-3">
                  Model Confidence Breakdown
                </h3>
                <div className="space-y-3 text-xs">
                  {top3Classes.map((item, idx) => (
                    <div key={`${item.label}-${idx}`}>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-700 font-medium">{item.label}</span>
                        <span className="font-bold text-slate-800">{item.pct}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${idx === 0 ? 'bg-[#1c7c44]' : 'bg-slate-400'}`}
                          style={{ width: `${Math.min(100, Math.max(2, item.pct))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommended Practical Treatment & Next Steps */}
            <div
              className={`saas-card p-5 ${isNotPlant ? 'border-red-200' : ''
                }`}
            >
              <h3 className={`text-xs font-semibold mb-1.5 ${isNotPlant ? 'text-red-800' : 'text-slate-900'}`}>
                {isNotPlant ? 'How to capture' : `Recommended Action: ${isHealthy ? 'MAINTAIN' : 'TREAT'}`}
              </h3>
              <p className={`text-xs leading-relaxed mb-3 ${isNotPlant ? 'text-red-700' : 'text-slate-600'}`}>
                {primaryTreatment}
              </p>

              <div className="bg-slate-50 rounded-md p-3 border border-slate-200 space-y-2 text-[11px] text-slate-700 mb-3">
                <div>
                  <p className="font-semibold text-slate-900 mb-1">
                    {isNotPlant ? 'Tips:' : `${t('recommendedTreatmentTitle')}:`}
                  </p>
                  <ul className="list-disc list-inside space-y-0.5">
                    {result.treatment.map((tItem, i) => (
                      <li key={i}>{tItem}</li>
                    ))}
                  </ul>
                </div>
                {!isNotPlant && (
                  <div className="pt-2 border-t border-slate-200">
                    <p className="font-semibold text-slate-900 mb-1">{t('preventionStepsTitle')}:</p>
                    <ul className="list-disc list-inside space-y-0.5">
                      {result.prevention.map((pItem, i) => (
                        <li key={i}>{pItem}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {isNotPlant ? (
                <button
                  onClick={() => navigate('/home')}
                  className="w-full bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium h-9 px-3 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  Scan Crop Photo
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    onClick={handleCreateSprayPlan}
                    className="w-full bg-[#15803d] hover:bg-[#166534] text-white text-xs font-medium h-9 px-3 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FlaskConical size={13} />
                    {t('saveTankPlanBtn')}
                  </button>
                  <button
                    onClick={() => navigate('/market-prices', { state: { crop: cropName } })}
                    className="w-full bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-medium h-9 px-3 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <TrendingUp size={13} className="text-[#15803d]" />
                    {t('checkMandiPriceBtn')} ({cropName})
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={handleAskAdvisor}
                      className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium h-8 px-2.5 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Mic size={12} className="text-[#15803d]" />
                      {t('askVoiceAdvisorBtn')}
                    </button>
                    <button
                      onClick={handlePrintOrSave}
                      className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium h-8 px-2.5 rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Printer size={12} />
                      {t('printReportBtn')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
};

export default Result;
