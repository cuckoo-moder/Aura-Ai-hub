import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  FileText,
  FlipHorizontal2,
  Hand,
  Loader2,
  MessageSquarePlus,
  Monitor,
  Radio,
  RefreshCw,
  ScanSearch,
  Sparkles,
  Upload,
  VideoOff,
  Volume2,
} from 'lucide-react';
import type { UserWorkspace } from '../types/workspace';

export type VisionMode =
  | 'sign_language'
  | 'screen_context'
  | 'ocr_document'
  | 'ar_hud'
  | 'general_vision';

interface VisionHistoryItem {
  id: string;
  mode: VisionMode;
  thumbnail: string;
  analysis: string;
  spokenSummary: string;
  tags: string[];
  timestamp: string;
}

interface VisionSignViewProps {
  workspace: UserWorkspace;
  speakText: (text: string) => void;
  onEnablePermission: (key: 'privacyCamera' | 'privacyScreenContext') => Promise<void>;
  onOpenLiveStudio: (videoSource: 'camera' | 'screen') => void;
  onSendVisionToCouncil: (promptText: string, imageDataUrl?: string) => Promise<void>;
}

const MODE_OPTIONS: Array<{ id: VisionMode; label: string }> = [
  { id: 'sign_language', label: 'Sign Language' },
  { id: 'ar_hud', label: 'AR & Objects' },
  { id: 'ocr_document', label: 'Document OCR' },
  { id: 'screen_context', label: 'Screen Assist' },
  { id: 'general_vision', label: 'General Vision' },
];

export const VisionSignView: React.FC<VisionSignViewProps> = ({
  workspace,
  speakText,
  onEnablePermission,
  onOpenLiveStudio,
  onSendVisionToCouncil,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorVideo, setMirrorVideo] = useState(true);
  const [mode, setMode] = useState<VisionMode>('sign_language');
  const [customPrompt, setCustomPrompt] = useState('');
  const [result, setResult] = useState<string>('');
  const [spokenSummary, setSpokenSummary] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanIntervalMs, setScanIntervalMs] = useState<number>(0);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [history, setHistory] = useState<VisionHistoryItem[]>([]);

  const analyzingRef = useRef(analyzing);
  const autoSpeakRef = useRef(autoSpeak);
  const speakTextRef = useRef(speakText);

  useEffect(() => {
    analyzingRef.current = analyzing;
  }, [analyzing]);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
    speakTextRef.current = speakText;
  }, [autoSpeak, speakText]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setScanIntervalMs(0);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'user' | 'environment' = facingMode) => {
      setError(null);
      if (!workspace.privacyCamera) {
        await onEnablePermission('privacyCamera');
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: requestedFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);
        setPreviewUrl(null);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
        }, 50);
      } catch {
        setError(
          'Camera permission denied or no camera detected. You can still upload an image or capture your screen.'
        );
      }
    },
    [facingMode, workspace.privacyCamera, onEnablePermission]
  );

  const handleFlipCamera = async () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraActive) {
      await startCamera(next);
    }
  };

  const analyzeImageBase64 = useCallback(
    async (base64DataUrl: string, selectedMode: VisionMode) => {
      setAnalyzing(true);
      setError(null);
      try {
        const res = await fetch('/api/ai/vision', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64DataUrl,
            mimeType: 'image/jpeg',
            mode: selectedMode,
            prompt: customPrompt,
            targetLanguage: workspace.preferredLanguage,
          }),
        });
        const data = (await res.json()) as {
          analysis?: string;
          spokenSummary?: string;
          detectedTags?: string[];
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || 'Vision analysis failed.');
        const nextAnalysis = data.analysis || '';
        const nextSpoken = data.spokenSummary || nextAnalysis;
        const nextTags = Array.isArray(data.detectedTags) ? data.detectedTags : [];

        setResult(nextAnalysis);
        setSpokenSummary(nextSpoken);
        setTags(nextTags);

        setHistory((prev) => [
          {
            id: `vis_${Date.now()}`,
            mode: selectedMode,
            thumbnail: base64DataUrl,
            analysis: nextAnalysis,
            spokenSummary: nextSpoken,
            tags: nextTags,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev.slice(0, 5),
        ]);

        if (autoSpeakRef.current && nextSpoken) {
          speakTextRef.current(nextSpoken);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to analyze frame.');
      } finally {
        setAnalyzing(false);
      }
    },
    [customPrompt, workspace.preferredLanguage]
  );

  const captureCameraFrame = useCallback((): string | null => {
    if (!videoRef.current || !cameraActive) return null;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (facingMode === 'user' && mirrorVideo) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  }, [cameraActive, facingMode, mirrorVideo]);

  const captureAndAnalyze = useCallback(async () => {
    const dataUrl = captureCameraFrame();
    if (!dataUrl) return;
    setPreviewUrl(dataUrl);
    await analyzeImageBase64(dataUrl, mode);
  }, [captureCameraFrame, analyzeImageBase64, mode]);

  useEffect(() => {
    if (!scanIntervalMs || !cameraActive) return;
    const interval = window.setInterval(() => {
      if (!analyzingRef.current) {
        captureAndAnalyze();
      }
    }, scanIntervalMs);
    return () => window.clearInterval(interval);
  }, [scanIntervalMs, cameraActive, captureAndAnalyze]);

  const handleScreenCapture = async () => {
    setError(null);
    if (!workspace.privacyScreenContext) {
      await onEnablePermission('privacyScreenContext');
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(video.videoWidth || 1280, 1280);
      canvas.height = Math.round(
        (canvas.width / (video.videoWidth || 1280)) * (video.videoHeight || 720)
      );
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream.getTracks().forEach((t) => t.stop());
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      stopCamera();
      setPreviewUrl(dataUrl);
      setMode('screen_context');
      await analyzeImageBase64(dataUrl, 'screen_context');
    } catch {
      setError('Screen sharing was cancelled or unavailable.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      stopCamera();
      setPreviewUrl(dataUrl);
      await analyzeImageBase64(dataUrl, mode);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadFrame = () => {
    const url = previewUrl || captureCameraFrame();
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = `aura-vision-${Date.now()}.jpg`;
    link.click();
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 h-full">
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">
                Sign Language, AR HUD, OCR & Camera Studio
              </h2>
              <p className="text-xs text-[var(--md-on-surface-muted)]">
                Real-time Sign Language translation, document OCR, AR object inspection, or live streaming voice-and-video calls in {workspace.preferredLanguage}.
              </p>
            </div>

            <button
              onClick={() => onOpenLiveStudio('camera')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5" />
              Start Live Video Call
            </button>
          </div>

          {/* 5 Mode Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[var(--md-surface-tonal)] p-1.5 rounded-2xl">
            {MODE_OPTIONS.map((item) => (
              <button
                key={item.id}
                onClick={() => setMode(item.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  mode === item.id
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Camera / Snapshot Stage */}
          <div className="aspect-video w-full rounded-2xl overflow-hidden bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] flex items-center justify-center relative">
            {cameraActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${
                  facingMode === 'user' && mirrorVideo ? '-scale-x-100' : ''
                }`}
              />
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="Captured frame for visual interpretation"
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center p-6 max-w-sm">
                <ScanSearch className="w-10 h-10 mx-auto text-[var(--md-primary)] mb-3" />
                <p className="text-sm font-medium mb-1">Multimodal Vision Studio Ready</p>
                <p className="text-xs text-[var(--md-on-surface-muted)]">
                  Start your camera for continuous Sign Language, OCR, or AR scanning — or launch a real-time Live Video Call.
                </p>
              </div>
            )}

            {cameraActive && (
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <button
                  onClick={handleFlipCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-medium backdrop-blur-sm cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {facingMode === 'user' ? 'Front' : 'Rear'}
                </button>
                <button
                  onClick={() => setMirrorVideo((m) => !m)}
                  title="Mirror Camera"
                  className="p-1.5 rounded-full bg-black/60 text-white backdrop-blur-sm cursor-pointer"
                >
                  <FlipHorizontal2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Action Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {!cameraActive ? (
              <button
                onClick={() => startCamera()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Start Camera
              </button>
            ) : (
              <>
                <button
                  onClick={captureAndAnalyze}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Hand className="w-4 h-4" />}
                  Interpret Frame
                </button>

                <select
                  value={scanIntervalMs}
                  onChange={(e) => setScanIntervalMs(Number(e.target.value))}
                  aria-label="Auto-Scan Interval"
                  className="px-3 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                >
                  <option value={0}>Auto-Scan: Off</option>
                  <option value={2500}>Auto-Scan: 2.5s</option>
                  <option value={4500}>Auto-Scan: 4.5s</option>
                  <option value={7000}>Auto-Scan: 7s</option>
                </select>

                <button
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--md-outline)] text-xs font-medium cursor-pointer"
                >
                  <VideoOff className="w-4 h-4" />
                  Stop Camera
                </button>
              </>
            )}

            <button
              onClick={handleScreenCapture}
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--md-surface-tonal)] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Monitor className="w-4 h-4" />
              Inspect Screen
            </button>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[var(--md-outline)] text-xs font-medium cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload
            </button>

            {(cameraActive || previewUrl) && (
              <button
                onClick={handleDownloadFrame}
                title="Download captured frame"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border border-[var(--md-outline)] text-xs font-medium cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
            )}

            <button
              onClick={() => setAutoSpeak((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-semibold cursor-pointer ${
                autoSpeak
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'border border-[var(--md-outline)] text-[var(--md-on-surface-muted)]'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {autoSpeak ? 'Auto-Speak: ON' : 'Auto-Speak: OFF'}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Ask about a sign, extract table data, identify an object..."
              className="flex-1 px-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
            />
            {previewUrl && !cameraActive && (
              <button
                onClick={() => analyzeImageBase64(previewUrl, mode)}
                disabled={analyzing}
                className="px-4 py-2.5 rounded-2xl bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Re-Analyze
              </button>
            )}
          </div>

          {error && <p className="text-xs text-amber-600 dark:text-amber-400">{error}</p>}
        </div>

        {/* Session Capture History Strip */}
        {history.length > 0 && (
          <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-on-surface-muted)] mb-3">
              Recent Visual Captures
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {history.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    stopCamera();
                    setPreviewUrl(item.thumbnail);
                    setMode(item.mode);
                    setResult(item.analysis);
                    setSpokenSummary(item.spokenSummary);
                    setTags(item.tags);
                  }}
                  className="group rounded-2xl overflow-hidden border border-[var(--md-outline)] bg-[var(--md-surface-tonal)] text-left cursor-pointer hover:border-[var(--md-primary)]"
                >
                  <img
                    src={item.thumbnail}
                    alt={item.mode}
                    className="w-full h-14 object-cover"
                  />
                  <div className="p-1.5">
                    <p className="text-[10px] font-semibold truncate">{item.timestamp}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Panel: Interpretation Output */}
      <div className="lg:col-span-5 flex flex-col">
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 flex-1 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--md-outline)]">
            <div className="flex items-center gap-2">
              {mode === 'ocr_document' ? (
                <FileText className="w-4 h-4 text-[var(--md-primary)]" />
              ) : (
                <Sparkles className="w-4 h-4 text-[var(--md-primary)]" />
              )}
              <h3 className="font-display text-base font-bold">Visual Intelligence</h3>
            </div>

            {result && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => speakText(spokenSummary || result)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Speak
                </button>
                <button
                  onClick={() =>
                    onSendVisionToCouncil(
                      `Analyze and expand on this ${mode.replace('_', ' ')} capture:\n\n${result}`,
                      previewUrl || undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--md-outline)] text-xs font-semibold cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Ask Council
                </button>
              </div>
            )}
          </div>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {tags.map((tag, idx) => (
                <span
                  key={`${tag}_${idx}`}
                  className="px-2.5 py-1 rounded-lg bg-[var(--md-surface-tonal)] text-[11px] font-semibold text-[var(--md-on-surface-muted)]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {analyzing ? (
            <div className="flex-1 flex flex-col items-center justify-center text-sm text-[var(--md-on-surface-muted)] gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--md-primary)]" />
              Analyzing visual frame...
            </div>
          ) : result ? (
            <div className="flex-1 overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap">
              {result}
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-center text-xs text-[var(--md-on-surface-muted)] px-6">
              Sign language translations, OCR extractions, AR object notes, and screen workflow insights appear here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
