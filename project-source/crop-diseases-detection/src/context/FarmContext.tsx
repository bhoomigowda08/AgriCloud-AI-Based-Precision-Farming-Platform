import React, { createContext, useContext, useState, useEffect } from 'react';
import type { DiseaseResult } from '../services/diseaseApi';

export interface ScanRecord {
  id: string;
  scanNumber: number;
  crop: string;
  disease: string;
  confidence: number;
  isHealthy: boolean;
  severityTier: string;
  affectedPct: number;
  fieldSector: string;
  timestamp: string;
  image: string;
  result?: DiseaseResult;
}

export interface LiveAlert {
  id: string;
  title: string;
  detail: string;
  type: 'danger' | 'warning' | 'success' | 'info';
}

export type SprayerType = 'Knapsack (15L)' | 'Power Sprayer (200L)' | 'Tractor Boom (400L)';

export interface TreatmentPlan {
  id: string;
  scanNumber?: number;
  plotLabel: string;
  crop: string;
  disease: string;
  product: string;
  organicOption: string;
  dosePerLiter: number;
  doseUnit: 'g' | 'ml';
  waterLitersPerAcre: number;
  areaAcres: number;
  sprayerType: SprayerType;
  phiDays: number;
  status: 'Pending' | 'Scheduled Today' | 'Sprayed';
  scheduledDate: string;
  notes: string;
}

export interface AdvisorSeedScan {
  crop: string;
  disease: string;
  confidence: number;
  fieldSector: string;
  image?: string;
  treatment?: string[];
  prevention?: string[];
}

export interface MarketPriceSummary {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  arrivalDate: string;
  minPrice: number;
  maxPrice: number;
  modalPrice: number;
  modalPerKg: number;
}

interface FarmContextType {
  farmerState: string;
  setFarmerState: (st: string) => void;
  scanHistory: ScanRecord[];
  recordScan: (result: DiseaseResult, image: string, locationLabel?: string) => ScanRecord;
  updateScanRecord: (scanNumber: number, result: DiseaseResult) => void;
  alerts: LiveAlert[];
  treatmentPlans: TreatmentPlan[];
  activePlanId: string;
  setActivePlanId: (id: string) => void;
  createTreatmentPlan: (input: {
    crop: string;
    disease: string;
    plotLabel?: string;
    product?: string;
    organicOption?: string;
    scanNumber?: number;
    areaAcres?: number;
    notes?: string;
  }) => TreatmentPlan;
  updateTreatmentPlan: (id: string, patch: Partial<TreatmentPlan>) => void;
  removeTreatmentPlan: (id: string) => void;
  clearScanHistory: () => void;
  totalPlantsScanned: number;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  advisorSeedScan: AdvisorSeedScan | null;
  setAdvisorSeedScan: (seed: AdvisorSeedScan | null) => void;
  marketSnapshot: MarketPriceSummary[];
  setMarketSnapshot: (rows: MarketPriceSummary[]) => void;
  chatbotOpen: boolean;
  setChatbotOpen: (open: boolean) => void;
  chatbotPrompt: string | null;
  setChatbotPrompt: (prompt: string | null) => void;
  openChatbot: (prompt?: string) => void;
}

const initialTreatments: TreatmentPlan[] = [
  {
    id: 'plan-1',
    scanNumber: 2851,
    plotLabel: 'Karnataka · Main Crop',
    crop: 'Onion',
    disease: 'Purple Blotch',
    product: 'Chlorothalonil 75 WP or Mancozeb 75 WP',
    organicOption: 'Trichoderma viride (5 g/L) + Neem Oil (3 ml/L)',
    dosePerLiter: 2.0,
    doseUnit: 'g',
    waterLitersPerAcre: 180,
    areaAcres: 1.5,
    sprayerType: 'Knapsack (15L)',
    phiDays: 7,
    status: 'Scheduled Today',
    scheduledDate: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    notes: 'Add non-ionic spreader/sticker (0.5 ml/L) because onion leaves are waxy.',
  },
  {
    id: 'plan-2',
    scanNumber: 2841,
    plotLabel: 'Karnataka · Orchard',
    crop: 'Fig',
    disease: 'Fig Rust',
    product: 'Copper Oxychloride 50 WP (or Mancozeb 75 WP)',
    organicOption: 'Neem Oil (3 ml/L) + Bacillus subtilis foliar spray',
    dosePerLiter: 2.5,
    doseUnit: 'g',
    waterLitersPerAcre: 200,
    areaAcres: 1.0,
    sprayerType: 'Knapsack (15L)',
    phiDays: 7,
    status: 'Pending',
    scheduledDate: 'Tomorrow Morning',
    notes: 'Spray early morning covering leaf undersides.',
  },
];

const initialAlerts: LiveAlert[] = [
  {
    id: 'a1',
    title: 'Onion · Purple Blotch Spray',
    detail: 'Prepare Chlorothalonil + sticker · Check wind before spraying',
    type: 'warning',
  },
  {
    id: 'a2',
    title: 'Live APMC Mandi Prices Updated',
    detail: 'Daily wholesale min/modal/max rates available under Market Prices',
    type: 'info',
  },
];

const parseDosage = (text: string): { dose: number; unit: 'g' | 'ml' } => {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(ml|g)\s*\/\s*L/i);
  if (m) {
    return {
      dose: parseFloat(m[1]),
      unit: m[2].toLowerCase() === 'ml' ? 'ml' : 'g',
    };
  }
  if (text.toLowerCase().includes('oil') || text.toLowerCase().includes('sc') || text.toLowerCase().includes('ec')) {
    return { dose: 2.0, unit: 'ml' };
  }
  return { dose: 2.5, unit: 'g' };
};

const FarmContext = createContext<FarmContextType | undefined>(undefined);

export const INDIAN_STATES_LIST = [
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

const STORAGE_KEY_SCANS = 'agricloud_scan_history_v2';
const STORAGE_KEY_PLANS = 'agricloud_treatment_plans_v1';
const STORAGE_KEY_STATE = 'agricloud_default_state_v1';

export const FarmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [farmerState, setFarmerStateInternal] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STATE);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return 'Karnataka';
  });

  const setFarmerState = (st: string) => {
    setFarmerStateInternal(st);
    try {
      localStorage.setItem(STORAGE_KEY_STATE, st);
    } catch {
      // ignore
    }
  };
  const [alerts, setAlerts] = useState<LiveAlert[]>(initialAlerts);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [advisorSeedScan, setAdvisorSeedScan] = useState<AdvisorSeedScan | null>(null);
  const [marketSnapshot, setMarketSnapshot] = useState<MarketPriceSummary[]>([]);
  const [chatbotOpen, setChatbotOpen] = useState<boolean>(false);
  const [chatbotPrompt, setChatbotPrompt] = useState<string | null>(null);

  const openChatbot = (prompt?: string) => {
    if (prompt) setChatbotPrompt(prompt);
    setChatbotOpen(true);
  };

  const [scanHistory, setScanHistory] = useState<ScanRecord[]>(() => {
    try {
      localStorage.removeItem('agricloud_scan_history_v1');
      const raw = localStorage.getItem(STORAGE_KEY_SCANS);
      if (raw) {
        const parsed: ScanRecord[] = JSON.parse(raw);
        return parsed.filter(
          (s) =>
            s.crop &&
            !s.crop.toLowerCase().includes('not a plant') &&
            !s.disease.toLowerCase().includes('no leaf')
        );
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [treatmentPlans, setTreatmentPlans] = useState<TreatmentPlan[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PLANS);
      if (raw) {
        const parsed: TreatmentPlan[] = JSON.parse(raw);
        if (parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return initialTreatments;
  });

  const [activePlanId, setActivePlanId] = useState<string>(() => treatmentPlans[0]?.id || 'plan-1');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SCANS, JSON.stringify(scanHistory.slice(0, 12)));
    } catch {
      try {
        const compact = scanHistory.slice(0, 6).map((s) => ({ ...s, image: '' }));
        localStorage.setItem(STORAGE_KEY_SCANS, JSON.stringify(compact));
      } catch {
        // ignore
      }
    }
  }, [scanHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLANS, JSON.stringify(treatmentPlans.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [treatmentPlans]);

  const recordScan = (result: DiseaseResult, image: string, locationLabel = farmerState): ScanRecord => {
    const crop = result.mlPrediction?.crop || result.disease.split(' - ')[0] || 'Crop';
    const disease = result.mlPrediction?.disease || result.disease.split(' - ')[1] || result.disease;
    const isNotPlant =
      result.isPlant === false ||
      crop.toLowerCase().includes('not a plant') ||
      disease.toLowerCase().includes('no leaf');
    const isHealthy = !isNotPlant && disease.toLowerCase().includes('healthy');
    const scanNumber = 2852 + scanHistory.length;
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const newRecord: ScanRecord = {
      id: `scan-${Date.now()}`,
      scanNumber,
      crop,
      disease,
      confidence: result.confidence,
      isHealthy,
      severityTier: isNotPlant
        ? 'Invalid Subject'
        : result.severity?.severity || (isHealthy ? 'Healthy' : 'Moderate'),
      affectedPct: isNotPlant ? 0 : result.severity?.affectedAreaPercentage ?? (isHealthy ? 0 : 24),
      fieldSector: locationLabel,
      timestamp: nowStr,
      image,
      result,
    };

    if (!isNotPlant) {
      setScanHistory((prev) => [newRecord, ...prev]);
      const confPct = Math.round(result.confidence * 100);
      const newAlert: LiveAlert = {
        id: `alert-${Date.now()}`,
        title: `${crop}: ${disease}`,
        detail: `${confPct}% confidence · ${nowStr}`,
        type: isHealthy ? 'success' : result.confidence < 0.75 ? 'warning' : 'danger',
      };
      setAlerts((prev) => [newAlert, ...prev.slice(0, 7)]);
    }

    return newRecord;
  };

  const updateScanRecord = (scanNumber: number, result: DiseaseResult) => {
    const crop = result.mlPrediction?.crop || result.disease.split(' - ')[0] || 'Crop';
    const disease = result.mlPrediction?.disease || result.disease.split(' - ')[1] || result.disease;
    const isHealthy = disease.toLowerCase().includes('healthy');

    setScanHistory((prev) =>
      prev.map((item) =>
        item.scanNumber === scanNumber
          ? {
              ...item,
              crop,
              disease,
              confidence: result.confidence,
              isHealthy,
              severityTier: result.severity?.severity || (isHealthy ? 'Healthy' : 'Moderate'),
              affectedPct: result.severity?.affectedAreaPercentage ?? item.affectedPct,
              result,
            }
          : item
      )
    );
  };

  const clearScanHistory = () => {
    setScanHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY_SCANS);
      localStorage.removeItem('agricloud_scan_history_v1');
    } catch {
      // ignore
    }
  };

  const createTreatmentPlan: FarmContextType['createTreatmentPlan'] = (input) => {
    const productText = input.product || 'Mancozeb 75 WP (2.5 g/L)';
    const { dose, unit } = parseDosage(productText);
    const plan: TreatmentPlan = {
      id: `plan-${Date.now()}`,
      scanNumber: input.scanNumber,
      plotLabel: input.plotLabel || farmerState,
      crop: input.crop,
      disease: input.disease,
      product: productText,
      organicOption:
        input.organicOption ||
        'Cold-pressed Neem Oil (3 ml/L) + Trichoderma viride bio-protectant',
      dosePerLiter: dose,
      doseUnit: unit,
      waterLitersPerAcre: 180,
      areaAcres: input.areaAcres || 1.0,
      sprayerType: 'Knapsack (15L)',
      phiDays: input.disease.toLowerCase().includes('healthy') ? 0 : 7,
      status: 'Pending',
      scheduledDate: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      notes: input.notes || 'Spray early morning (6-9 AM) or late evening (4-6 PM) when wind is calm.',
    };
    setTreatmentPlans((prev) => [plan, ...prev]);
    setActivePlanId(plan.id);
    return plan;
  };

  const updateTreatmentPlan = (id: string, patch: Partial<TreatmentPlan>) => {
    setTreatmentPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removeTreatmentPlan = (id: string) => {
    setTreatmentPlans((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <FarmContext.Provider
      value={{
        farmerState,
        setFarmerState,
        scanHistory,
        recordScan,
        updateScanRecord,
        alerts,
        treatmentPlans,
        activePlanId,
        setActivePlanId,
        createTreatmentPlan,
        updateTreatmentPlan,
        removeTreatmentPlan,
        clearScanHistory,
        totalPlantsScanned: scanHistory.length,
        searchQuery,
        setSearchQuery,
        advisorSeedScan,
        setAdvisorSeedScan,
        marketSnapshot,
        setMarketSnapshot,
        chatbotOpen,
        setChatbotOpen,
        chatbotPrompt,
        setChatbotPrompt,
        openChatbot,
      }}
    >
      {children}
    </FarmContext.Provider>
  );
};

export const useFarm = () => {
  const ctx = useContext(FarmContext);
  if (!ctx) throw new Error('useFarm must be used inside FarmProvider');
  return ctx;
};
