import React, { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Upload, Loader2, CheckCircle2, AlertCircle, VideoOff, Trash2 } from 'lucide-react';
import { detectDisease } from '../services/diseaseApi';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';

const CROP_OPTIONS = [
  'Auto-detect',
  'Maize (Corn)',
  'Sunflower',
  'Groundnut',
  'Ragi (Finger Millet)',
  'Jowar (Sorghum)',
  'Bajra (Pearl Millet)',
  'Soybean',
  'Cotton',
  'Sugarcane',
  'Tur / Pigeon Pea',
  'Bengal Gram (Chana)',
  'Green Gram (Moong)',
  'Black Gram (Urad)',
  'Paddy (Rice)',
  'Wheat',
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
  'Okra (Bhindi)',
  'Cabbage',
  'Cauliflower',
  'Cucumber',
  'Watermelon',
  'Pineapple',
  'Garlic',
  'Ginger',
  'Turmeric',
  'Arecanut',
  'Coconut',
  'Coffee',
  'Black Pepper',
];

const STATE_OPTIONS = [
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
  'All India',
];

const CameraCapture: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCamInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const navigate = useNavigate();
  const { farmerState, setFarmerState, scanHistory, recordScan, clearScanHistory } = useFarm();
  const { t } = useLanguage();

  const [cameraActive, setCameraActive] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('Identifying crop species & disease...');
  const [error, setError] = useState<string | null>(null);
  const [captureSource, setCaptureSource] = useState<string>('Integrated / USB Camera');
  const [selectedCropHint, setSelectedCropHint] = useState('Auto-detect');

  useEffect(() => {
    const refreshDevices = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      try {
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        setDevices(allDevices.filter((d) => d.kind === 'videoinput'));
      } catch {
        // Device enumeration is optional; camera access below provides the real status.
      }
    };

    refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      const video = videoRef.current;
      video.srcObject = streamRef.current;
      video.onloadedmetadata = () => {
        video.play().catch((err) => console.warn('Video autoplay warning:', err));
      };
      video.play().catch(() => {});

      streamRef.current.getVideoTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          setCameraActive(false);
          streamRef.current = null;
          if (videoRef.current) videoRef.current.srcObject = null;
        }, { once: true });
      });
    }
  }, [cameraActive]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopCamera = (): boolean => {
    const hadTracks = Boolean(streamRef.current && streamRef.current.getTracks().length > 0);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    return hadTracks;
  };

  const startCamera = async (explicitDeviceId?: string) => {
    setError(null);
    setPreviewUrl(null);
    const wasRunning = stopCamera();
    if (wasRunning) {
      await new Promise((r) => setTimeout(r, 200));
    }

    if (!window.isSecureContext) {
      setError('Camera access requires HTTPS or localhost. Open http://localhost:5173 on this PC, or use the device camera/photo upload option.');
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Camera API is unavailable in this browser. Use a current Chrome, Edge, or Firefox browser, or click Device Camera / Upload Photo.');
      return;
    }

    const attempts: MediaStreamConstraints[] = [];
    if (explicitDeviceId) {
      attempts.push({ video: { deviceId: { exact: explicitDeviceId } }, audio: false });
    }
    attempts.push(
      { video: true, audio: false },
      { video: { facingMode: 'environment' }, audio: false },
      { video: { facingMode: 'user' }, audio: false },
      { video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }
    );

    let media: MediaStream | null = null;
    let lastError: any = null;
    for (const constraint of attempts) {
      try {
        media = await navigator.mediaDevices.getUserMedia(constraint);
        break;
      } catch (err: any) {
        lastError = err;
      }
    }

    if (!media) {
      try {
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(videoDevices);
        if (videoDevices.length === 0) {
          setError('No webcam was detected in this browser. Connect or enable a webcam in Windows, close apps using the camera, then click Retry. You can also use Device Camera or Upload Photo.');
          setCameraActive(false);
          return;
        }
        for (const dev of videoDevices) {
          if (!dev.deviceId) continue;
          try {
            media = await navigator.mediaDevices.getUserMedia({
              video: { deviceId: { ideal: dev.deviceId } },
              audio: false,
            });
            break;
          } catch (devErr) {
            lastError = devErr;
          }
        }
      } catch {
        // ignore
      }
    }

    if (!media) {
      const errName = lastError?.name || '';
      const msg = lastError?.message || errName || 'Could not access camera';
      if (errName === 'NotFoundError' || errName === 'NotReadableError' || /not found/i.test(msg)) {
        setError(
          `Camera stream unavailable (${msg}). Close apps using the webcam, open the Windows camera privacy cover or press F8/Fn+F8, allow camera access in Windows browser settings, then click Retry — or use Device Camera / Upload Photo.`
        );
      } else if (errName === 'NotAllowedError' || /denied|permission/i.test(msg)) {
        setError(
          'Camera permission blocked in browser. Click the lock/camera icon in your browser address bar to Allow camera access, then click Retry.'
        );
      } else {
        setError(`Camera unavailable (${msg}). Check browser permission or click "Upload Photo".`);
      }
      setCameraActive(false);
      return;
    }

    streamRef.current = media;
    try {
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = allDevices.filter((d) => d.kind === 'videoinput');
      setDevices(videoDevices);
      const activeTrack = media.getVideoTracks()[0];
      const activeSettings = activeTrack?.getSettings();
      if (activeSettings?.deviceId) setSelectedDeviceId(activeSettings.deviceId);
      setCaptureSource(activeTrack?.label || 'Camera Ready');
    } catch {
      setCaptureSource('Camera Ready');
    }
    setCameraActive(true);
  };

  const runAnalysisOnFile = async (file: File, dataUrl: string) => {
    setLoading(true);
    setError(null);
    setLoadingText('Analyzing crop species & plant symptoms...');
    try {
      const cropHint = selectedCropHint === 'Auto-detect' ? undefined : selectedCropHint;
      const result = await detectDisease(file, cropHint);
      const savedRecord = recordScan(result, dataUrl, farmerState);
      navigate('/result', {
        state: {
          result,
          image: dataUrl,
          scanNumber: savedRecord.scanNumber,
          fieldSector: farmerState,
          timestamp: savedRecord.timestamp,
        },
      });
    } catch (e: any) {
      setError('Analysis failed: ' + (e?.message ?? String(e)));
      setLoading(false);
    }
  };

  const handleCaptureClick = async () => {
    if (!cameraActive) {
      await startCamera();
      return;
    }
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setPreviewUrl(dataUrl);
    stopCamera();

    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const file = new File([blob], 'capture.jpg', { type: 'image/jpeg' });
    await runAnalysisOnFile(file, dataUrl);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processUploadedFile(file);
  };

  const processUploadedFile = (file: File) => {
    stopCamera();
    setCaptureSource('Photo Upload');
    setError(null);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      setPreviewUrl(dataUrl);
      await runAnalysisOnFile(file, dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processUploadedFile(file);
    }
  };

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 saas-card p-5 flex flex-col">
        {error && (
          <div className="mb-3.5 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle size={15} className="flex-shrink-0 mt-0.5 text-red-600" />
              <span className="leading-relaxed">{error}</span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={() => nativeCamInputRef.current?.click()}
                className="px-2.5 py-1 bg-white hover:bg-slate-50 border border-red-300 text-red-800 rounded-md text-[11px] font-semibold cursor-pointer"
              >
                Device Camera
              </button>
              <button
                type="button"
                onClick={() => startCamera()}
                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-md text-[11px] font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="relative rounded-xl overflow-hidden bg-[#0e2116] min-h-[280px] sm:min-h-[410px] flex items-center justify-center border border-emerald-950/30"
        >
          <div className="absolute top-3.5 left-3.5 z-20 flex items-center gap-2 px-3 py-1 rounded-full bg-black/55 backdrop-blur-xs text-white text-[11px] font-medium border border-white/10">
            <span
              className={`w-2 h-2 rounded-full ${
                cameraActive ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'
              }`}
            />
            {cameraActive ? t('liveCameraBadge') : t('readyScannerBadge')}
          </div>

          <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2">
            {cameraActive && (
              <button
                type="button"
                onClick={() => stopCamera()}
                className="px-3 py-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <VideoOff size={12} /> {t('stopBtn')}
              </button>
            )}
          </div>

          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full max-h-[430px] object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && previewUrl && (
            <img
              src={previewUrl}
              alt="Selected crop"
              className="w-full h-full max-h-[430px] object-contain bg-black/40"
            />
          )}

          {!cameraActive && !previewUrl && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="text-center px-6 py-10 cursor-pointer group z-10"
            >
              <div className="w-14 h-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mx-auto mb-3.5 group-hover:bg-white/15 transition-colors">
                <Upload size={24} className="text-emerald-200" />
              </div>
              <p className="text-white font-semibold text-sm sm:text-base">
                {t('dropOrUploadTitle')}
              </p>
              <p className="text-emerald-100/75 text-xs mt-1.5 max-w-md mx-auto">
                {t('dropOrUploadSub')}
              </p>
            </div>
          )}

          <div className="pointer-events-none absolute inset-7 sm:inset-10 border border-white/25 rounded-xl z-10" />

          <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/65 text-slate-100 text-[11px] max-w-[92%] truncate text-center sm:whitespace-nowrap border border-white/10">
            {loading ? t('analyzingCropMsg') : t('scannerTip')}
          </div>

          {loading && (
            <div className="absolute inset-0 z-30 bg-[#0b1b12]/80 backdrop-blur-xs flex flex-col items-center justify-center text-white">
              <Loader2 size={30} className="animate-spin text-emerald-400 mb-3" />
              <p className="text-sm font-semibold">{loadingText}</p>
              <p className="text-xs text-emerald-200/80 mt-1">{t('analyzingCropMsg')}</p>
            </div>
          )}
        </div>

        <canvas ref={canvasRef} style={{ display: 'none' }} />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={nativeCamInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />

        <div className="grid grid-cols-2 gap-3 mt-4">
          <button
            type="button"
            onClick={handleCaptureClick}
            disabled={loading}
            className="bg-[#15803d] hover:bg-[#166534] disabled:opacity-50 text-white text-xs sm:text-[13px] font-semibold h-10 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
          >
            <Camera size={15} />
            <span>{cameraActive ? t('takePhotoBtn') : t('openCameraBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className="bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 border border-slate-200 text-xs sm:text-[13px] font-semibold h-10 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs"
          >
            <Upload size={15} className="text-[#15803d]" />
            <span>{t('uploadPhotoBtn')}</span>
          </button>
        </div>
      </div>

      <div className="lg:col-span-4 space-y-4">
        <div className="saas-card p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">Scan Settings</h3>
          <div className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500">Camera</span>
              {devices.length > 1 ? (
                <select
                  value={selectedDeviceId}
                  onChange={(e) => startCamera(e.target.value)}
                  className="font-semibold text-slate-800 bg-transparent text-right outline-none cursor-pointer max-w-[160px] truncate"
                >
                  {devices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-semibold text-slate-800 truncate max-w-[160px]">{captureSource}</span>
              )}
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500">{t('cropHintTitle')}</span>
              <select
                value={selectedCropHint}
                onChange={(e) => setSelectedCropHint(e.target.value)}
                className="font-semibold text-emerald-800 bg-transparent text-right outline-none cursor-pointer max-w-[165px]"
              >
                {CROP_OPTIONS.map((crop) => (
                  <option key={crop} value={crop}>
                    {crop}
                  </option>
                ))}
              </select>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500">{t('chooseDefaultState')}</span>
              <select
                value={farmerState}
                onChange={(e) => setFarmerState(e.target.value)}
                className="font-semibold text-slate-800 bg-transparent text-right outline-none cursor-pointer max-w-[165px]"
              >
                {STATE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-slate-500">Engine</span>
              <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 size={12} /> Multi-Crop Model
              </span>
            </div>
          </div>
        </div>

        <div className="saas-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">{t('recentCropScans')}</h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">{scanHistory.length} saved</span>
              {scanHistory.length > 0 && (
                <button
                  type="button"
                  onClick={clearScanHistory}
                  className="text-[11px] text-red-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Trash2 size={11} /> Clear
                </button>
              )}
            </div>
          </div>

          {scanHistory.length > 0 ? (
            <div className="grid grid-cols-3 gap-2">
              {scanHistory.slice(0, 6).map((scan) => (
                <button
                  key={scan.id}
                  onClick={() => {
                    if (scan.result && scan.image) {
                      navigate('/result', {
                        state: {
                          result: scan.result,
                          image: scan.image,
                          scanNumber: scan.scanNumber,
                          fieldSector: scan.fieldSector,
                          timestamp: scan.timestamp,
                        },
                      });
                    }
                  }}
                  className="group relative rounded-lg overflow-hidden border border-slate-200 aspect-square bg-slate-100 cursor-pointer"
                  title={`${scan.crop} — ${scan.disease}`}
                >
                  {scan.image ? (
                    <img
                      src={scan.image}
                      alt={scan.crop}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-slate-500 p-1">
                      {scan.crop}
                    </div>
                  )}
                  <span className="absolute bottom-0 inset-x-0 bg-black/65 text-white text-[9px] font-semibold px-1 py-0.5 truncate">
                    {scan.crop}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-center">
              <p className="text-xs font-medium text-slate-600">No scans yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Upload or capture any crop leaf or fruit photo.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CameraCapture;
