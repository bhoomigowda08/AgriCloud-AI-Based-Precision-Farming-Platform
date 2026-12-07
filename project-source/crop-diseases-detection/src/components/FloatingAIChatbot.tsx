import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Bot,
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
  X,
  Maximize2,
  ScanEye,
  MessageSquare,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useFarm } from '../context/FarmContext';
import { LANGUAGE_OPTIONS, type Language } from '../translations';
import { chatWithAI, type ChatMessage } from '../services/geminiService';
import { detectDisease } from '../services/diseaseApi';

interface WidgetMessage extends ChatMessage {
  image?: string;
}

const WELCOME_MESSAGES: Record<Language, string> = {
  en: 'Namaste! I am your AgriCloud AI. Upload a leaf photo, turn on Live Camera, or talk in your language to get crop treatment & mandi advice.',
  kn: 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ AgriCloud AI ಸಹಾಯಕ. ಎಲೆಯ ಫೋಟೋ ಕಳುಹಿಸಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡಿ ಬೆಳೆ ಚಿಕಿತ್ಸೆ ಮತ್ತು ಮಂಡಿ ಬೆಲೆ ತಿಳಿಯಿರಿ.',
  hi: 'नमस्ते! मैं आपका AgriCloud AI सहायक हूँ। पत्ती की फोटो भेजें या हिन्दी में बोलकर रोग उपचार और मंडी भाव पूछें।',
  ta: 'வணக்கம்! நான் உங்கள் AgriCloud AI உதவியாளர். இலை படம் அனுப்புங்கள் அல்லது தமிழில் பேசி பயிர் தீர்வு மற்றும் மண்டி விலை அறியுங்கள்.',
  te: 'నమస్కారం! నేను మీ AgriCloud AI సహాయకుడిని. ఆకు ఫోటో పంపండి లేదా తెలుగులో మాట్లాడి పంట చికిత్స మరియు మండి ధరలు తెలుసుకోండి.',
  ml: 'നമസ്കാരം! ഞാൻ നിങ്ങളുടെ AgriCloud AI സഹായിയാണ്. ഇലയുടെ ഫോട്ടോ അയക്കൂ അല്ലെങ്കിൽ മലയാളത്തിൽ സംസാരിച്ച് കൃഷി ഉപദേശം നേടൂ.',
};

const cleanSpeechText = (raw: string): string =>
  raw
    .replace(/[*_`#>~]/g, ' ')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[•·]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

const FloatingAIChatbot: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, setLanguage, t } = useLanguage();
  const {
    farmerState,
    alerts,
    scanHistory,
    recordScan,
    marketSnapshot,
    advisorSeedScan,
    setAdvisorSeedScan,
    chatbotOpen,
    setChatbotOpen,
    chatbotPrompt,
    setChatbotPrompt,
  } = useFarm();

  // Hide floating widget when already inside dedicated full-screen /ai-chat view
  const isFullChatRoute = location.pathname === '/ai-chat';

  const activeLangCfg = LANGUAGE_OPTIONS.find((l) => l.code === language) || LANGUAGE_OPTIONS[0];

  const [messages, setMessages] = useState<WidgetMessage[]>([
    {
      role: 'assistant',
      content: WELCOME_MESSAGES[language] || WELCOME_MESSAGES.en,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const [liveCamActive, setLiveCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const speakReqIdRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('speechSynthesis' in window) {
      const loadVoices = () => {
        const avail = window.speechSynthesis.getVoices();
        if (avail.length > 0) setVoices(avail);
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      audioRef.current?.pause();
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatbotOpen]);

  useEffect(() => {
    if (liveCamActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [liveCamActive]);

  const stopSpeaking = () => {
    speakReqIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakText = async (rawText: string, langCode: Language = language) => {
    const cleaned = cleanSpeechText(rawText);
    if (!cleaned) return;
    stopSpeaking();
    const reqId = ++speakReqIdRef.current;
    const cfg = LANGUAGE_OPTIONS.find((l) => l.code === langCode) || LANGUAGE_OPTIONS[0];
    const prefix = cfg.speechLocale.split('-')[0].toLowerCase();
    const currentVoices =
      voices.length > 0
        ? voices
        : typeof window !== 'undefined' && 'speechSynthesis' in window
        ? window.speechSynthesis.getVoices()
        : [];
    const matchedVoice =
      currentVoices.find((v) => v.lang.toLowerCase() === cfg.speechLocale.toLowerCase()) ||
      currentVoices.find((v) => v.lang.toLowerCase().startsWith(prefix));

    if (matchedVoice && 'speechSynthesis' in window) {
      const utt = new SpeechSynthesisUtterance(cleaned);
      utt.lang = cfg.speechLocale;
      utt.voice = matchedVoice;
      utt.rate = 1.05;
      utt.onstart = () => setIsSpeaking(true);
      utt.onend = () => setIsSpeaking(false);
      utt.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utt);
      return;
    }

    setIsSpeaking(true);
    try {
      const apiBase = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000';
      const resp = await fetch(`${apiBase}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleaned.slice(0, 450) }),
      });
      if (reqId !== speakReqIdRef.current) return;
      if (resp.ok) {
        const data = await resp.json();
        if (data.success && data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
          audioRef.current = audio;
          audio.onended = () => {
            if (reqId === speakReqIdRef.current) setIsSpeaking(false);
          };
          audio.onerror = () => {
            if (reqId === speakReqIdRef.current) setIsSpeaking(false);
          };
          await audio.play();
          return;
        }
      }
    } catch {
      // ignore fallback errors
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const utt = new SpeechSynthesisUtterance(cleaned);
      utt.lang = cfg.speechLocale;
      utt.onend = () => setIsSpeaking(false);
      utt.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utt);
    } else {
      setIsSpeaking(false);
    }
  };

  const appendAssistantReply = (replyText: string, langCode: Language = language) => {
    setMessages((prev) => [...prev, { role: 'assistant', content: replyText, timestamp: new Date() }]);
    if (autoSpeak) {
      speakText(replyText, langCode);
    }
  };

  const buildFarmContextBlock = () => {
    const latestScan = scanHistory[0];
    const marketNote =
      marketSnapshot.length > 0
        ? marketSnapshot
            .slice(0, 5)
            .map((m) => `${m.commodity} (${m.market}: ₹${m.modalPrice}/qtl)`)
            .join('; ')
        : 'Live mandi rates available on Market Prices';
    const scanNote = latestScan
      ? `Latest scan: ${latestScan.crop} - ${latestScan.disease} (${Math.round(
          latestScan.confidence * 100
        )}%).`
      : 'No recent scan yet.';
    const alertNote = alerts
      .slice(0, 2)
      .map((a) => a.title)
      .join('; ');
    return `Farmer region: ${farmerState}. ${scanNote} Market snapshot: ${marketNote}. Alerts: ${alertNote}.`;
  };

  const sendMessageText = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    stopSpeaking();

    setMessages((prev) => [...prev, { role: 'user', content: trimmed, timestamp: new Date() }]);
    setInput('');
    setLoading(true);

    try {
      const prompt =
        `You are AgriCloud AI, a concise, helpful farming assistant inside a floating chatbot.\n` +
        `Reply ONLY in ${activeLangCfg.aiName} language.\n` +
        `Keep responses short (2-4 sentences), practical, spoken-friendly, with NO markdown symbols like ** or #.\n` +
        `Context (use only if relevant): ${buildFarmContextBlock()}\n\n` +
        `Farmer asks: "${trimmed}"`;
      const response = await chatWithAI(prompt, messages);
      appendAssistantReply(response, language);
    } catch {
      appendAssistantReply('Connection interrupted. Please try again in a moment.', language);
    } finally {
      setLoading(false);
    }
  };

  // Handle cross-page triggers (Result -> Ask AI, Market -> When to Sell, etc.)
  useEffect(() => {
    if (!isFullChatRoute && chatbotOpen && advisorSeedScan) {
      const seed = advisorSeedScan;
      setAdvisorSeedScan(null);
      const summary = `Checked ${seed.crop} (${seed.disease}, ${Math.round(
        seed.confidence * 100
      )}%). Recommended: ${(seed.treatment || [])[0] || 'Apply protective fungicide'}. Ask me about dosage or spray timing.`;
      setMessages((prev) => [
        ...prev,
        {
          role: 'user',
          content: `Help with ${seed.crop} — ${seed.disease}`,
          image: seed.image,
          timestamp: new Date(),
        },
        { role: 'assistant', content: summary, timestamp: new Date() },
      ]);
    }
  }, [chatbotOpen, advisorSeedScan, isFullChatRoute]);

  useEffect(() => {
    if (!isFullChatRoute && chatbotOpen && chatbotPrompt) {
      const pending = chatbotPrompt;
      setChatbotPrompt(null);
      sendMessageText(pending);
    }
  }, [chatbotOpen, chatbotPrompt, isFullChatRoute]);

  const analyzeImageInWidget = async (file: File, dataUrl: string, question: string) => {
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: question, image: dataUrl, timestamp: new Date() },
    ]);
    setLoading(true);
    try {
      const res = await detectDisease(file);
      recordScan(res, dataUrl, farmerState);
      const crop = res.mlPrediction?.crop || 'Crop';
      const disease = res.mlPrediction?.disease || res.disease;
      const prompt =
        `Explain this scan cleanly in ${activeLangCfg.aiName} language (2-4 short sentences, no markdown):\n` +
        `Crop: ${crop}, Condition: ${disease}, Confidence: ${Math.round(res.confidence * 100)}%, ` +
        `Treatment: ${(res.treatment || []).slice(0, 2).join('; ')}.\n` +
        `Farmer question: "${question}"`;
      const reply = await chatWithAI(prompt, messages);
      appendAssistantReply(reply, language);
    } catch {
      appendAssistantReply('Could not analyze this photo. Try a clearer close-up of the leaf.', language);
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || loading) return;
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      const q = input.trim() || 'Check this leaf photo and tell me the solution.';
      setInput('');
      await analyzeImageInWidget(file, dataUrl, q);
    };
    reader.readAsDataURL(file);
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setLiveCamActive(false);
  };

  const startCamera = async () => {
    setCamError(null);
    stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera API unavailable. Upload a photo instead.');
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = media;
      setLiveCamActive(true);
    } catch (err: any) {
      const msg = err?.message || err?.name || 'camera unavailable';
      if (err?.name === 'NotFoundError' || err?.name === 'NotReadableError' || /not found/i.test(msg)) {
        setCamError('Camera stream unavailable (on Lenovo laptops, open the camera shutter or press F8 / Fn+F8), or click the photo icon to upload.');
      } else {
        setCamError(`Could not open camera (${msg}). Check browser permission or use Photo upload.`);
      }
    }
  };

  const inspectLiveFrame = async () => {
    if (!videoRef.current || !canvasRef.current || loading) return;
    const v = videoRef.current;
    if (!v.videoWidth || !v.videoHeight) return;
    const c = canvasRef.current;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.88);
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], 'live-leaf.jpg', { type: 'image/jpeg' });
    await analyzeImageInWidget(file, dataUrl, 'Check this live camera leaf view');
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
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.lang = activeLangCfg.speechLocale;
      rec.interimResults = false;
      rec.onresult = (ev: any) => {
        const text = ev.results?.[0]?.[0]?.transcript;
        setIsListening(false);
        if (text) sendMessageText(text);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  };

  if (isFullChatRoute) return null;

  return (
    <div className="fixed bottom-20 right-3 lg:bottom-5 lg:right-5 z-40 flex flex-col items-end">
      {/* Expanded Chatbot Window (Bottom-Right) */}
      {chatbotOpen && (
        <div className="mb-3 w-[calc(100vw-1.5rem)] sm:w-[390px] h-[calc(100vh-12rem)] sm:h-[530px] max-h-[75vh] bg-white rounded-2xl shadow-2xl border border-slate-200/90 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-[#0f2d1d] text-white px-4 py-3 flex items-center justify-between gap-2 border-b border-emerald-950/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#1ea858] flex items-center justify-center flex-shrink-0 shadow-xs">
                <Bot size={16} className="text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold leading-tight">Field Assistant</p>
                <p className="text-[11px] text-emerald-200/80 truncate">
                  {activeLangCfg.nativeName} · {farmerState}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <select
                aria-label={t('selectLanguage')}
                value={language}
                onChange={(e) => {
                  const next = e.target.value as Language;
                  setLanguage(next);
                  appendAssistantReply(WELCOME_MESSAGES[next], next);
                }}
                className="bg-white/10 text-white text-[10px] font-medium rounded px-1.5 py-1 border border-white/15 outline-none cursor-pointer"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code} className="text-slate-900 bg-white">
                    {opt.nativeName}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                className="p-1.5 rounded hover:bg-white/10 text-emerald-100 cursor-pointer"
                title={autoSpeak ? 'Voice ON' : 'Voice OFF'}
              >
                {autoSpeak ? <Volume2 size={13} /> : <VolumeX size={13} />}
              </button>

              <button
                type="button"
                onClick={() => (liveCamActive ? stopCamera() : startCamera())}
                className={`p-1.5 rounded cursor-pointer ${
                  liveCamActive ? 'bg-red-600 text-white' : 'hover:bg-white/10 text-emerald-100'
                }`}
                title="Live Camera"
              >
                {liveCamActive ? <VideoOff size={13} /> : <Video size={13} />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setChatbotOpen(false);
                  navigate('/ai-chat');
                }}
                className="p-1.5 rounded hover:bg-white/10 text-emerald-100 cursor-pointer"
                title="Expand"
              >
                <Maximize2 size={12} />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  stopSpeaking();
                  setChatbotOpen(false);
                }}
                className="p-1.5 rounded hover:bg-white/10 text-emerald-100 cursor-pointer"
                title={t('close')}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Optional Compact Live Camera Feed */}
          {liveCamActive && (
            <div className="bg-slate-900 p-2.5 border-b border-slate-800 flex items-center gap-2.5">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-24 h-16 rounded object-cover border border-slate-700 bg-black"
              />
              <div className="flex-1 space-y-1">
                <p className="text-[11px] font-medium text-white">Camera Active</p>
                <button
                  type="button"
                  onClick={inspectLiveFrame}
                  disabled={loading}
                  className="px-2.5 py-1 rounded bg-[#15803d] hover:bg-[#166534] text-white text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <ScanEye size={12} /> Inspect Leaf
                </button>
              </div>
            </div>
          )}

          {camError && (
            <div className="px-3 py-1.5 bg-red-50 text-red-700 text-[11px] border-b border-red-200">
              {camError}
            </div>
          )}

          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 bg-slate-50">
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div key={idx} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-[#15803d] text-white'
                        : 'bg-white border border-slate-200 text-slate-800'
                    }`}
                  >
                    {msg.image && (
                      <img
                        src={msg.image}
                        alt="Crop"
                        className="w-full max-h-32 object-cover rounded mb-2 border border-slate-200/40"
                      />
                    )}
                    <p className="whitespace-pre-line">{msg.content}</p>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => speakText(msg.content, language)}
                        className="mt-1 text-[10px] font-medium text-[#15803d] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Volume2 size={11} /> Listen
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-500 inline-flex items-center gap-1.5">
                  <Loader2 size={13} className="animate-spin text-[#15803d]" />
                  Processing...
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-1.5 border-t border-slate-100 bg-white flex gap-1.5 overflow-x-auto">
            {[
              'Spray dosage per 15L?',
              `Today ${farmerState} mandi rates?`,
              'Is weather safe to spray?',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendMessageText(chip)}
                className="whitespace-nowrap px-2 py-1 rounded bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[10px] font-medium text-slate-700 cursor-pointer flex-shrink-0"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <div className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-1.5">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <canvas ref={canvasRef} className="hidden" />

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={loading}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              title="Upload crop photo"
            >
              <ImagePlus size={15} />
            </button>

            <button
              type="button"
              onClick={toggleVoiceInput}
              disabled={loading}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                isListening
                  ? 'bg-red-100 text-red-700'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-[#15803d]'
              }`}
              title={`Speak in ${activeLangCfg.nativeName}`}
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>

            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="p-1.5 rounded-md bg-red-50 text-red-600 cursor-pointer"
                title="Stop voice"
              >
                <Square size={11} className="fill-red-600" />
              </button>
            )}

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
              placeholder={t('askQuestion')}
              className="flex-1 min-w-0 px-2.5 h-8 text-xs bg-slate-50 border border-slate-200 rounded-md outline-none focus:border-[#15803d] focus:bg-white"
            />

            <button
              type="button"
              onClick={() => sendMessageText(input)}
              disabled={!input.trim() || loading}
              className="h-8 w-8 rounded-md bg-[#15803d] hover:bg-[#166534] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
              aria-label={t('send')}
            >
              <Send size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Clean Modern Bottom-Right Chatbot Launcher (compact circle on mobile so it never crowds content) */}
      <button
        type="button"
        onClick={() => setChatbotOpen(!chatbotOpen)}
        className="flex items-center justify-center sm:justify-start gap-2.5 w-11 h-11 sm:w-auto sm:px-4 rounded-full bg-[#0f2d1d] hover:bg-[#163f29] text-white shadow-lg border border-emerald-800/40 transition-all hover:shadow-xl cursor-pointer"
        aria-label="Open Field Assistant"
      >
        <div className="w-6 h-6 rounded-full bg-[#1ea858]/20 flex items-center justify-center text-emerald-300">
          {chatbotOpen ? <X size={15} /> : <MessageSquare size={14} />}
        </div>
        <span className="hidden sm:inline text-xs font-semibold tracking-tight">
          {chatbotOpen ? t('close') : t('navAiAdvisor')}
        </span>
      </button>
    </div>
  );
};

export default FloatingAIChatbot;
