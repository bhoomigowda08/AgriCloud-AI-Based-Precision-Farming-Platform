import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send,
  Mic,
  MicOff,
  Loader2,
  Volume2,
  VolumeX,
  Square,
  ImagePlus,
  Video,
  VideoOff,
  ScanEye,
  Radio,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useFarm } from '../context/FarmContext';
import { chatWithAI } from '../services/geminiService';
import type { ChatMessage } from '../services/geminiService';
import { detectDisease } from '../services/diseaseApi';
import WorkspaceLayout from '../components/WorkspaceLayout';
import type { Language } from '../translations';

interface AssistantMessage extends ChatMessage {
  image?: string;
}

interface LangConfig {
  label: string;
  native: string;
  locale: string;
  code?: Language;
  welcome: string;
}

const LANGUAGE_CONFIGS: LangConfig[] = [
  {
    label: 'English',
    native: 'English',
    locale: 'en-IN',
    code: 'en',
    welcome:
      'Namaste! I am your AgriCloud farming assistant. Turn on Live Camera, upload a crop photo, or talk to me to find the exact problem and solution.',
  },
  {
    label: 'Hindi',
    native: 'हिन्दी',
    locale: 'hi-IN',
    code: 'hi',
    welcome:
      'नमस्ते! मैं आपका एग्रीक्लाउड कृषि सहायक हूँ। आप लाइव कैमरा चालू करके, फोटो अपलोड करके या बोलकर फसल की समस्या और समाधान जान सकते हैं।',
  },
  {
    label: 'Kannada',
    native: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    code: 'kn',
    welcome:
      'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ಅಗ್ರಿಕ್ಲೌಡ್ ಕೃಷಿ ಸಹಾಯಕ. ಲೈವ್ ಕ್ಯಾಮೆರಾ ಆನ್ ಮಾಡಿ, ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಮಾತನಾಡಿ ಬೆಳೆಯ ಸಮಸ್ಯೆ ಮತ್ತು ಪರಿಹಾರ ತಿಳಿಯಿರಿ.',
  },
  {
    label: 'Tamil',
    native: 'தமிழ்',
    locale: 'ta-IN',
    code: 'ta',
    welcome:
      'வணக்கம்! நான் உங்கள் அக்ரிகிளவுட் விவசாய உதவியாளர். நேரலை கேமராவை இயக்கி, புகைப்படம் பதிவேற்றி அல்லது பேசி பயிர் பிரச்சனை மற்றும் தீர்வை அறியலாம்.',
  },
  {
    label: 'Telugu',
    native: 'తెలుగు',
    locale: 'te-IN',
    code: 'te',
    welcome:
      'నమస్కారం! నేను మీ అగ్రిక్లౌడ్ వ్యవసాయ సహాయకుడిని. లైవ్ కెమెరా ఆన్ చేసి, ఫోటో అప్‌లోడ్ చేసి లేదా మాట్లాడి పంట సమస్య మరియు పరిష్కారం తెలుసుకోండి.',
  },
  {
    label: 'Malayalam',
    native: 'മലയാളം',
    locale: 'ml-IN',
    code: 'ml',
    welcome:
      'നമസ്കാരം! ഞാൻ നിങ്ങളുടെ അഗ്രിക്ലൗഡ് കാർഷിക സഹായിയാണ്. ലൈവ് ക്യാമറ ഓൺ ചെയ്യുകയോ ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുകയോ സംസാരിക്കുകയോ ചെയ്ത് വിള രോഗങ്ങളും പരിഹാരങ്ങളും അറിയൂ.',
  },
];

const cleanTextForSpeech = (raw: string): string => {
  return raw
    .replace(/[*_`#>~]/g, ' ')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[•·]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
};

const AIChat = () => {
  const navigate = useNavigate();
  const { language, setLanguage, t } = useLanguage();
  const {
    farmerState,
    alerts,
    scanHistory,
    recordScan,
    createTreatmentPlan,
    advisorSeedScan,
    setAdvisorSeedScan,
    marketSnapshot,
  } = useFarm();

  const latestScan = scanHistory[0];

  const initialLangCfg = LANGUAGE_CONFIGS.find((l) => l.code === language) || LANGUAGE_CONFIGS[0];
  const [assistantLang, setAssistantLang] = useState(initialLangCfg.label);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  // Live Camera Sharing states
  const [liveCamActive, setLiveCamActive] = useState(false);
  const [autoWatch, setAutoWatch] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string>('Point camera at a crop leaf');
  const [camError, setCamError] = useState<string | null>(null);

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: 'assistant',
      content: initialLangCfg.welcome,
      timestamp: new Date(),
    },
  ]);

  useEffect(() => {
    const matched = LANGUAGE_CONFIGS.find((l) => l.code === language);
    if (matched && matched.label !== assistantLang) {
      setAssistantLang(matched.label);
    }
  }, [language]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const speakRequestIdRef = useRef(0);
  const lastAutoDetectedKeyRef = useRef<string>('');
  const autoWatchBusyRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      const loadVoices = () => {
        const available = window.speechSynthesis.getVoices();
        if (available.length > 0) setVoices(available);
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      liveStreamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Seed conversation automatically when arriving from Result page ("Ask AI Voice")
  useEffect(() => {
    if (!advisorSeedScan) return;
    const seed = advisorSeedScan;
    setAdvisorSeedScan(null);
    const treatmentText = (seed.treatment || []).slice(0, 2).join('; ');
    const summary = `I checked your ${seed.crop} scan (${seed.disease}, ${Math.round(
      seed.confidence * 100
    )}% confidence) in ${seed.fieldSector}. Main recommendation: ${
      treatmentText || 'Inspect closely and apply protective fungicide.'
    }. Ask me anything about tank dosage, organic remedies, or safe spray timing.`;
    setMessages((prev) => [
      ...prev,
      {
        role: 'user',
        content: `Help me treat ${seed.crop} — ${seed.disease}`,
        image: seed.image,
        timestamp: new Date(),
      },
      {
        role: 'assistant',
        content: summary,
        timestamp: new Date(),
      },
    ]);
  }, [advisorSeedScan]);

  // Bind live stream reliably to <video> whenever liveCamActive turns true
  useEffect(() => {
    if (liveCamActive && liveVideoRef.current && liveStreamRef.current) {
      const video = liveVideoRef.current;
      video.srcObject = liveStreamRef.current;
      video.play().catch((err) => console.warn('Live camera play warning:', err));
    }
  }, [liveCamActive]);

  const stopLiveCamera = () => {
    setAutoWatch(false);
    liveStreamRef.current?.getTracks().forEach((t) => t.stop());
    liveStreamRef.current = null;
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setLiveCamActive(false);
    lastAutoDetectedKeyRef.current = '';
  };

  const startLiveCamera = async () => {
    setCamError(null);
    stopLiveCamera();
    await new Promise((r) => setTimeout(r, 150));

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamError('Camera API unavailable in this browser.');
      return;
    }

    const attempts: MediaStreamConstraints[] = [
      { video: true },
      { video: { facingMode: 'environment' } },
      { video: { facingMode: 'user' } },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } } },
    ];

    let media: MediaStream | null = null;
    let lastErr: any = null;
    for (const c of attempts) {
      try {
        media = await navigator.mediaDevices.getUserMedia(c);
        break;
      } catch (err) {
        lastErr = err;
      }
    }

    if (!media) {
      const msg = lastErr?.message || lastErr?.name || 'device unavailable';
      const hint =
        lastErr?.name === 'NotFoundError' || lastErr?.name === 'NotReadableError' || /not found/i.test(msg)
          ? ' On Lenovo/Windows laptops, check the webcam privacy shutter or press F8 (Fn + F8) to enable the camera.'
          : ' Check browser/Windows camera permissions or close other camera tabs.';
      setCamError(`Unable to open camera (${msg}).${hint}`);
      return;
    }

    liveStreamRef.current = media;
    setLiveCamActive(true);
    setLiveStatus('Live stream active — hold a leaf in view');
  };

  const stopSpeaking = () => {
    speakRequestIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingIndex(null);
  };

  const findBrowserVoice = (langLabel: string): SpeechSynthesisVoice | undefined => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    const cfg = LANGUAGE_CONFIGS.find((l) => l.label === langLabel) || LANGUAGE_CONFIGS[0];
    const langPrefix = cfg.locale.split('-')[0].toLowerCase();
    const currentVoices = voices.length > 0 ? voices : window.speechSynthesis.getVoices();
    return (
      currentVoices.find((v) => v.lang.toLowerCase() === cfg.locale.toLowerCase()) ||
      currentVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix))
    );
  };

  const speakWithBrowser = (
    cleaned: string,
    langLabel: string,
    msgIdx?: number,
    matchedVoice?: SpeechSynthesisVoice
  ) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      setSpeakingIndex(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cfg = LANGUAGE_CONFIGS.find((l) => l.label === langLabel) || LANGUAGE_CONFIGS[0];
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = cfg.locale;
    utterance.rate = 1.05;
    utterance.pitch = 1.0;

    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setSpeakingIndex(msgIdx ?? null);
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeakingIndex(null);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeakingIndex(null);
    };

    setIsSpeaking(true);
    setSpeakingIndex(msgIdx ?? null);
    window.speechSynthesis.speak(utterance);
  };

  const speakText = async (rawText: string, langLabel = assistantLang, msgIdx?: number) => {
    const cleaned = cleanTextForSpeech(rawText);
    if (!cleaned) return;

    stopSpeaking();
    const reqId = ++speakRequestIdRef.current;

    const browserVoice = findBrowserVoice(langLabel);
    if (browserVoice) {
      speakWithBrowser(cleaned, langLabel, msgIdx, browserVoice);
      return;
    }

    setIsSpeaking(true);
    setSpeakingIndex(msgIdx ?? null);
    try {
      const apiBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
      const resp = await fetch(`${apiBase}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleaned.slice(0, 450) }),
      });
      if (reqId !== speakRequestIdRef.current) return;

      if (resp.ok) {
        const data = await resp.json();
        if (data.success && data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => {
            if (reqId === speakRequestIdRef.current) {
              setIsSpeaking(false);
              setSpeakingIndex(null);
            }
          };
          audio.onerror = () => {
            if (reqId === speakRequestIdRef.current) {
              speakWithBrowser(cleaned, langLabel, msgIdx);
            }
          };
          await audio.play();
          return;
        }
      }
    } catch (ttsErr) {
      console.warn('Backend neural TTS unavailable, using browser speechSynthesis:', ttsErr);
    }

    if (reqId !== speakRequestIdRef.current) return;
    speakWithBrowser(cleaned, langLabel, msgIdx);
  };

  const appendAssistantReply = (replyText: string, langLabel = assistantLang) => {
    let insertedIdx = 0;
    setMessages((prev) => {
      insertedIdx = prev.length;
      return [...prev, { role: 'assistant', content: replyText, timestamp: new Date() }];
    });
    if (autoSpeak) {
      speakText(replyText, langLabel, insertedIdx);
    }
  };

  const handleLanguageChange = (newLangLabel: string) => {
    stopSpeaking();
    setAssistantLang(newLangLabel);
    const cfg = LANGUAGE_CONFIGS.find((l) => l.label === newLangLabel);
    if (cfg?.code) setLanguage(cfg.code);

    if (cfg) {
      appendAssistantReply(cfg.welcome, newLangLabel);
    }
  };

  const buildFarmContextBlock = () => {
    const marketNote =
      marketSnapshot.length > 0
        ? marketSnapshot
            .slice(0, 5)
            .map((m) => `${m.commodity} (${m.market}: ₹${m.modalPrice}/qtl)`)
            .join('; ')
        : 'Live mandi rates available under Market Prices tab';
    const alertSummary = alerts
      .slice(0, 4)
      .map((a) => `${a.title} (${a.detail})`)
      .join('; ');
    const scanNote = latestScan
      ? `Latest crop scan: ${latestScan.crop} - ${latestScan.disease} (${Math.round(
          latestScan.confidence * 100
        )}% confidence, severity ${latestScan.severityTier}).`
      : 'No recent user photo scanned yet in this session.';

    return `Reference farmer data (ONLY mention this if the farmer asks about their scan, alerts, or market rates): Region = ${farmerState}. ${scanNote} Live Market Rates: ${marketNote}. Updates: ${alertSummary}.`;
  };

  // Shared helper: analyze any File (from upload or live camera frame) and respond in chosen language
  const analyzeFileAndRespond = async (
    file: File,
    dataUrl: string,
    userPromptText: string,
    isAutoWatch = false
  ) => {
    if (!isAutoWatch) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'user',
          content: userPromptText,
          image: dataUrl,
          timestamp: new Date(),
        },
      ]);
      setLoading(true);
    }

    try {
      const result = await detectDisease(file);
      const crop = result.mlPrediction?.crop || 'Plant';
      const disease = result.mlPrediction?.disease || result.disease;
      const conf = Math.round(result.confidence * 100);
      const isNotPlant = result.isPlant === false || crop === 'Not a Plant';

      if (isAutoWatch) {
        if (isNotPlant) {
          setLiveStatus('No leaf in frame — hold a plant leaf steady');
          return;
        }
        const key = `${crop}__${disease}`;
        setLiveStatus(`Detected: ${crop} — ${disease} (${conf}%)`);
        if (key === lastAutoDetectedKeyRef.current) {
          // Same leaf already announced; avoid repeating
          return;
        }
        lastAutoDetectedKeyRef.current = key;
        recordScan(result, dataUrl, farmerState);

        setMessages((prev) => [
          ...prev,
          {
            role: 'user',
            content: '[Live Camera Frame]',
            image: dataUrl,
            timestamp: new Date(),
          },
        ]);
      } else {
        recordScan(result, dataUrl, farmerState);
        setLiveStatus(
          isNotPlant ? 'No plant detected in frame' : `Detected: ${crop} — ${disease} (${conf}%)`
        );
      }

      const summaryPrompt = isNotPlant
        ? `Respond ONLY in ${assistantLang} in 1-2 short natural spoken sentences (no markdown). Tell the farmer gently that no plant leaf or crop was detected in the camera view, and ask them to hold a clear leaf in front of the camera.`
        : `Respond ONLY in ${assistantLang} in clear, natural spoken sentences (no markdown symbols like ** or #). ` +
          `The farmer showed this plant photo and the detector found: Plant = ${crop}, Condition = ${disease} (${conf}% confidence). ` +
          `Key treatment notes: ${(result.treatment || []).slice(0, 2).join('; ')}. ` +
          `Farmer question: "${userPromptText}". ` +
          `Tell the farmer clearly what plant and problem you see in 1 sentence, then give 2 short practical action steps they should do next (reminding them to confirm chemical dosage with a local agricultural officer if spraying).`;

      const naturalReply = await chatWithAI(summaryPrompt, []);
      appendAssistantReply(naturalReply, assistantLang);
    } catch {
      if (!isAutoWatch) {
        appendAssistantReply(
          'I could not analyze that view clearly. Please hold the leaf steady in good light and try again.'
        );
      }
    } finally {
      if (!isAutoWatch) setLoading(false);
    }
  };

  // Capture a snapshot from the active live camera stream
  const grabLiveFrame = async (): Promise<{ file: File; dataUrl: string } | null> => {
    if (!liveVideoRef.current || !liveCanvasRef.current || !liveCamActive) return null;
    const video = liveVideoRef.current;
    if (!video.videoWidth || !video.videoHeight) return null;
    const canvas = liveCanvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], 'live-frame.jpg', { type: 'image/jpeg' });
    return { file, dataUrl };
  };

  // Continuous Auto-Watch loop while live camera + autoWatch are enabled
  useEffect(() => {
    if (!liveCamActive || !autoWatch) return;

    const timer = setInterval(async () => {
      if (autoWatchBusyRef.current || loading || isSpeaking) return;
      const frame = await grabLiveFrame();
      if (!frame) return;
      autoWatchBusyRef.current = true;
      setLiveStatus('Inspecting live camera frame...');
      try {
        await analyzeFileAndRespond(
          frame.file,
          frame.dataUrl,
          'Check this live camera view and tell me what problem it is and what to do.',
          true
        );
      } finally {
        autoWatchBusyRef.current = false;
      }
    }, 6000);

    return () => clearInterval(timer);
  }, [liveCamActive, autoWatch, loading, isSpeaking, assistantLang]);

  const handleAnalyzeLiveViewNow = async () => {
    if (loading || !liveCamActive) return;
    stopSpeaking();
    const frame = await grabLiveFrame();
    if (!frame) {
      setCamError('Camera feed is still warming up—wait a second and try again.');
      return;
    }
    const q = input.trim() || 'Look at my live camera and tell me what problem this plant has and what I should do.';
    setInput('');
    await analyzeFileAndRespond(frame.file, frame.dataUrl, q, false);
  };

  const handlePhotoUploadInChat = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || loading) return;

    stopSpeaking();
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      const userQuestion = input.trim() || 'Please check this plant photo and tell me the solution.';
      setInput('');
      await analyzeFileAndRespond(file, dataUrl, userQuestion, false);
    };
    reader.readAsDataURL(file);
  };

  const sendMessageText = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    stopSpeaking();

    const lower = trimmed.toLowerCase();
    if (lower === 'capture photo' || lower === 'scan leaf') {
      setMessages((prev) => [...prev, { role: 'user', content: trimmed, timestamp: new Date() }]);
      setInput('');
      appendAssistantReply('Opening the leaf camera scanner for you now.');
      setTimeout(() => navigate('/home'), 800);
      return;
    }

    if (lower === 'create spray plan' || lower === 'calculate tank dosage') {
      const targetCrop = latestScan?.crop || 'Crop';
      const targetDisease = latestScan?.disease || 'Foliar Spot';
      createTreatmentPlan({
        crop: targetCrop,
        disease: targetDisease,
        plotLabel: farmerState,
        product: latestScan?.result?.treatment?.[0] || 'Mancozeb 75 WP (2.5 g/L)',
      });
      setMessages((prev) => [...prev, { role: 'user', content: trimmed, timestamp: new Date() }]);
      setInput('');
      appendAssistantReply(
        `I created a tank mixing and spray plan for ${targetCrop} (${targetDisease}). Opening your Treatment & Spray calculator now.`
      );
      setTimeout(() => navigate('/treatments'), 900);
      return;
    }

    // If Live Camera is currently ON and farmer asks about "this" / plant / problem / solution / camera,
    // automatically inspect the live camera frame right away!
    const asksAboutVisual =
      liveCamActive &&
      /(this|leaf|plant|crop|problem|disease|wrong|what to do|solution|check|look|see|camera|cure|spray|treat)/i.test(
        trimmed
      );
    if (asksAboutVisual) {
      const frame = await grabLiveFrame();
      if (frame) {
        setInput('');
        await analyzeFileAndRespond(frame.file, frame.dataUrl, trimmed, false);
        return;
      }
    }

    const userMessage: AssistantMessage = {
      role: 'user',
      content: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const conversationalRules =
        `You are a friendly, realistic agricultural assistant talking directly with a farmer.\n` +
        `STRICT RULES:\n` +
        `1. Reply ONLY in ${assistantLang} language.\n` +
        `2. Reply naturally to ONLY what the farmer actually asked or said. If they only greeted you (like "Hello", "Hi", "Namaste"), respond warmly in 1-2 short sentences and ask how you can help (e.g., ask them to share a photo, turn on Live Camera, or describe the issue). DO NOT dump unrequested disease lectures, treatments, or alerts.\n` +
        `3. Keep your reply concise, spoken-friendly (2-4 short sentences unless detailed steps are requested), and NEVER use markdown characters like **, *, or #.\n` +
        `4. ${buildFarmContextBlock()}\n\n` +
        `Farmer says: "${trimmed}"`;

      const response = await chatWithAI(conversationalRules, messages);
      appendAssistantReply(response, assistantLang);
    } catch {
      appendAssistantReply('Sorry, I had trouble connecting. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    stopSpeaking();

    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setIsListening(true);
      setTimeout(() => {
        setIsListening(false);
        const fallbackQ = liveCamActive
          ? 'What problem does this plant have and what should I do?'
          : 'Hello, can you help me check my crop?';
        sendMessageText(fallbackQ);
      }, 1200);
      return;
    }

    try {
      const cfg = LANGUAGE_CONFIGS.find((l) => l.label === assistantLang) || LANGUAGE_CONFIGS[0];
      const recognition = new SpeechRec();
      recognition.lang = cfg.locale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        setIsListening(false);
        if (transcript) {
          setInput(transcript);
          sendMessageText(transcript);
        }
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  const voiceCommands = [
    'Scan crop photo',
    'Check live mandi prices',
    'Calculate tank dosage',
    'Check today spray weather',
    'Organic remedy for leaf spot',
  ];

  const handleVoiceCommandClick = (cmd: string) => {
    if (cmd === 'Scan crop photo') {
      navigate('/home');
      return;
    }
    if (cmd === 'Check live mandi prices') {
      navigate('/market-prices');
      return;
    }
    if (cmd === 'Calculate tank dosage') {
      sendMessageText('Calculate tank dosage');
      return;
    }
    sendMessageText(cmd);
  };

  return (
    <WorkspaceLayout title={t('navAiAdvisor')}>
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Conversational Assistant + Live Camera Share + Two-Way Voice */}
        <div className="lg:col-span-8 saas-card flex flex-col min-h-[580px] max-h-[680px] overflow-hidden">
          {/* Top Voice & Live Camera Controls Strip */}
          <div className="px-5 py-3 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 bg-[#f6f8f6]">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-900">Voice &amp; Field Vision</span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium text-[11px]">
                {assistantLang}
              </span>
              {isSpeaking && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-medium text-[11px]">
                  Speaking...
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  className="h-7 px-2.5 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square size={10} className="fill-red-700" /> Stop voice
                </button>
              )}

              <button
                type="button"
                onClick={() => (liveCamActive ? stopLiveCamera() : startLiveCamera())}
                className={`h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  liveCamActive
                    ? 'bg-red-50 border-red-300 text-red-700 hover:bg-red-100'
                    : 'bg-[#15803d] border-[#15803d] text-white hover:bg-[#166534]'
                }`}
              >
                {liveCamActive ? <VideoOff size={12} /> : <Video size={12} />}
                <span>{liveCamActive ? 'Stop Live Cam' : 'Live Camera'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                className={`h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  autoSpeak
                    ? 'bg-white border-emerald-300 text-[#15803d]'
                    : 'bg-white border-slate-200 text-slate-500'
                }`}
                title="Automatically speak AI responses aloud"
              >
                {autoSpeak ? <Volume2 size={12} /> : <VolumeX size={12} />}
                <span>{autoSpeak ? 'Voice: ON' : 'Voice: OFF'}</span>
              </button>
            </div>
          </div>

          {camError && (
            <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {camError}
            </div>
          )}

          {/* Live Camera Sharing Panel (collapsible when liveCamActive) */}
          <div className={liveCamActive ? 'p-3 border-b border-slate-200 bg-slate-900 text-white' : 'hidden'}>
            <div className="flex flex-col sm:flex-row gap-3 items-center">
              <div className="relative w-full sm:w-64 h-40 rounded-lg overflow-hidden bg-black border border-emerald-500/40 flex-shrink-0">
                <video
                  ref={liveVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE SHARE
                </span>
              </div>

              <div className="flex-1 space-y-2 text-xs">
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Radio size={14} className={autoWatch ? 'animate-pulse text-red-400' : ''} />
                  {liveStatus}
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Show any plant or leaf to your camera. Ask a question by voice/text, click{' '}
                  <strong>Diagnose Live View</strong>, or turn on <strong>Auto-Watch</strong> for continuous spoken diagnosis.
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleAnalyzeLiveViewNow}
                    disabled={loading}
                    className="px-3 py-1.5 rounded-lg bg-[#239653] hover:bg-[#1e8348] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ScanEye size={14} />
                    Diagnose Live View
                  </button>

                  <button
                    type="button"
                    onClick={() => setAutoWatch((v) => !v)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      autoWatch
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Radio size={13} />
                    {autoWatch ? 'Auto-Watch: ON (6s)' : 'Auto-Watch: OFF'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <canvas ref={liveCanvasRef} style={{ display: 'none' }} />

          {/* Messages Scroll Area */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4">
            {messages.map((msg, index) => {
              const isThisSpeaking = isSpeaking && speakingIndex === index;
              return (
                <div
                  key={index}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#1c7c44] text-white font-medium shadow-xs'
                        : 'bg-slate-100 text-slate-800 border border-slate-200/60'
                    }`}
                  >
                    {msg.image && (
                      <img
                        src={msg.image}
                        alt="Crop view"
                        className="w-44 h-32 object-cover rounded-lg mb-2 border border-white/30"
                      />
                    )}
                    <p className="whitespace-pre-wrap">{msg.content}</p>

                    {msg.role === 'assistant' && (
                      <div className="mt-2 pt-1.5 border-t border-slate-200/70 flex items-center justify-between gap-3">
                        <span className="text-[10px] text-slate-400">
                          {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            isThisSpeaking
                              ? stopSpeaking()
                              : speakText(msg.content, assistantLang, index)
                          }
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            isThisSpeaking
                              ? 'bg-red-100 text-red-700'
                              : 'bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200'
                          }`}
                        >
                          {isThisSpeaking ? (
                            <>
                              <Square size={10} className="fill-red-700" /> Stop
                            </>
                          ) : (
                            <>
                              <Volume2 size={12} /> Listen
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-100 border border-slate-200/60 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-slate-600">
                  <Loader2 size={14} className="animate-spin text-[#1c7c44]" />
                  Analyzing & responding in {assistantLang}...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUploadInChat}
            className="hidden"
          />

          {/* Bottom Voice + Live Cam + Photo Upload + Input Strip */}
          <div className="border-t border-slate-200 p-3 flex flex-wrap sm:flex-nowrap items-center gap-2 bg-slate-50/70 rounded-b-xl">
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-all cursor-pointer shadow-xs ${
                isListening
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-[#1c7c44] hover:bg-[#166534] text-white'
              }`}
              title={isListening ? 'Stop listening' : `Speak in ${assistantLang}`}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />}
            </button>

            <button
              type="button"
              onClick={() => (liveCamActive ? stopLiveCamera() : startLiveCamera())}
              className={`w-9 h-9 rounded-full border flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors ${
                liveCamActive
                  ? 'bg-red-50 border-red-300 text-red-600'
                  : 'bg-white hover:bg-emerald-50 border-slate-200 text-[#1c7c44]'
              }`}
              title={liveCamActive ? 'Stop live camera' : 'Share live camera'}
            >
              {liveCamActive ? <VideoOff size={16} /> : <Video size={16} />}
            </button>

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={loading}
              className="w-9 h-9 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 text-[#1c7c44] flex items-center justify-center flex-shrink-0 cursor-pointer transition-colors"
              title="Upload crop/leaf photo in chat"
            >
              <ImagePlus size={16} />
            </button>

            <div className="hidden sm:flex items-center gap-0.5 h-6 px-1">
              {[10, 18, 13, 22, 16, 20, 12, 18, 10].map((h, idx) => (
                <span
                  key={idx}
                  className={`w-0.5 rounded-full transition-all ${
                    isListening || isSpeaking ? 'bg-[#1c7c44] animate-bounce' : 'bg-emerald-600/50'
                  }`}
                  style={{
                    height: `${isListening || isSpeaking ? h : Math.max(6, Math.round(h * 0.65))}px`,
                    animationDelay: `${idx * 70}ms`,
                  }}
                />
              ))}
            </div>

            <select
              value={assistantLang}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="text-xs border border-slate-200 bg-white rounded-lg px-2 py-2 text-slate-700 font-medium outline-none cursor-pointer"
            >
              {LANGUAGE_CONFIGS.map((opt) => (
                <option key={opt.label} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessageText(input);
                }
              }}
              placeholder={
                liveCamActive
                  ? `Ask about live camera view in ${assistantLang}...`
                  : `Talk or type in ${assistantLang}...`
              }
              disabled={loading}
              className="flex-1 min-w-[140px] px-3.5 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:border-[#1c7c44] outline-none"
            />

            <button
              type="button"
              onClick={() => sendMessageText(input)}
              disabled={!input.trim() || loading}
              className="bg-[#1c7c44] hover:bg-[#166534] disabled:opacity-40 text-white p-2 rounded-lg transition-colors cursor-pointer"
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </div>
        </div>

        {/* Right Panel: Quick Prompts, Languages, Context */}
        <div className="lg:col-span-4 space-y-4">
          <div className="saas-card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Quick Prompts</h3>
            <div className="space-y-1.5">
              {voiceCommands.map((cmd) => (
                <button
                  key={cmd}
                  onClick={() => handleVoiceCommandClick(cmd)}
                  className="w-full text-left px-3 py-2 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  “{cmd}”
                </button>
              ))}
            </div>
          </div>

          <div className="saas-card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Languages (Text + Voice)</h3>
            <div className="flex flex-wrap gap-1.5">
              {LANGUAGE_CONFIGS.map((lang) => {
                const active = assistantLang === lang.label;
                return (
                  <button
                    key={lang.label}
                    onClick={() => handleLanguageChange(lang.label)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#15803d] border-[#15803d] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {lang.native}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="saas-card p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">Context</h3>
            <div className="space-y-1.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">
                {latestScan
                  ? `${latestScan.fieldSector} · ${latestScan.crop}`
                  : 'Ready for live camera, photo, or voice'}
              </p>
              <p>Last scan: {latestScan ? latestScan.timestamp : 'None yet'}</p>
              <p>
                Status:{' '}
                <span className="font-bold text-emerald-700">
                  {latestScan ? latestScan.disease : 'Waiting for input'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  );
};

export default AIChat;
