import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Loader2,
  MessageSquarePlus,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Radio,
  Send,
  Sparkles,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import type { AppTab, SmartDevice, WorkflowRoutine } from '../types/workspace';

export type LiveVoiceName = 'Zephyr' | 'Kore' | 'Puck' | 'Charon' | 'Fenrir';

export const LIVE_VOICE_OPTIONS: Array<{ id: LiveVoiceName; label: string; tone: string }> = [
  { id: 'Zephyr', label: 'Zephyr', tone: 'Balanced & Warm' },
  { id: 'Kore', label: 'Kore', tone: 'Crisp & Clear' },
  { id: 'Puck', label: 'Puck', tone: 'Upbeat & Expressive' },
  { id: 'Charon', label: 'Charon', tone: 'Deep & Calm' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Bold & Direct' },
];

interface TranscriptEntry {
  id: string;
  speaker: 'you' | 'aura' | 'system';
  text: string;
}

interface LiveMultimodalStudioProps {
  isOpen: boolean;
  initialVideoSource?: 'off' | 'camera' | 'screen';
  preferredLanguage: string;
  voiceName: LiveVoiceName;
  onChangeVoiceName: (voice: LiveVoiceName) => void;
  devices: SmartDevice[];
  workflows: WorkflowRoutine[];
  workspaceToken: string | null;
  onControlDevice: (deviceId: string, newState: string, newValue?: number) => Promise<void>;
  onNavigateTab: (tab: AppTab) => void;
  onSaveTranscriptToCouncil: (transcriptSummary: string) => Promise<void>;
  onClose: () => void;
}

function float32ToPcmBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const LiveMultimodalStudio: React.FC<LiveMultimodalStudioProps> = ({
  isOpen,
  initialVideoSource = 'off',
  preferredLanguage,
  voiceName,
  onChangeVoiceName,
  devices,
  workflows,
  workspaceToken,
  onControlDevice,
  onNavigateTab,
  onSaveTranscriptToCouncil,
  onClose,
}) => {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'thinking' | 'error'>(
    'idle'
  );
  const [muted, setMuted] = useState(false);
  const [proactiveVideo, setProactiveVideo] = useState(false);
  const [videoSource, setVideoSource] = useState<'off' | 'camera' | 'screen'>(initialVideoSource);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const mutedRef = useRef(muted);
  const videoRef = useRef<HTMLVideoElement>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);

  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  const onControlDeviceRef = useRef(onControlDevice);
  const onNavigateTabRef = useRef(onNavigateTab);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    onControlDeviceRef.current = onControlDevice;
    onNavigateTabRef.current = onNavigateTab;
  }, [onControlDevice, onNavigateTab]);

  useEffect(() => {
    if (isOpen) {
      setVideoSource(initialVideoSource);
    }
  }, [isOpen, initialVideoSource]);

  const appendTranscript = useCallback(
    (speaker: 'you' | 'aura' | 'system', chunk: string) => {
      const cleaned = chunk;
      if (!cleaned) return;
      setTranscripts((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && speaker !== 'system') {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: last.text + cleaned,
          };
          return updated;
        }
        return [
          ...prev.slice(-40),
          { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, speaker, text: cleaned },
        ];
      });
    },
    []
  );

  const stopPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const stopVideoStream = useCallback(() => {
    if (frameIntervalRef.current !== null) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    if (videoStreamRef.current) {
      videoStreamRef.current.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const disconnectSession = useCallback(() => {
    stopPlayback();
    stopVideoStream();

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    }

    setStatus('idle');
  }, [stopPlayback, stopVideoStream]);

  useEffect(() => {
    if (!isOpen) {
      disconnectSession();
    }
    return () => {
      disconnectSession();
    };
  }, [isOpen, disconnectSession]);

  const schedulePcmPlayback = useCallback((base64Data: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const float32 = base64PcmToFloat32(base64Data);
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + buffer.duration;

    activeSourcesRef.current.add(source);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
    };
  }, []);

  const drawWaveform = useCallback(() => {
    const canvas = waveCanvasRef.current;
    const analyser = analyserRef.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);

    const render = () => {
      if (!analyserRef.current || !waveCanvasRef.current) return;
      analyserRef.current.getByteFrequencyData(dataArray);
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bars = 28;
      const step = Math.max(1, Math.floor(dataArray.length / bars));
      const barWidth = w / bars - 3;

      for (let i = 0; i < bars; i++) {
        const val = mutedRef.current ? 4 : dataArray[i * step] || 0;
        const barH = Math.max(4, (val / 255) * (h - 8));
        const x = i * (barWidth + 3);
        const y = (h - barH) / 2;
        ctx.fillStyle = mutedRef.current ? 'rgba(148, 163, 184, 0.45)' : 'rgba(16, 185, 129, 0.9)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 3);
        ctx.fill();
      }
      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);
  }, []);

  const startVideoCapture = useCallback(
    async (sourceType: 'off' | 'camera' | 'screen', facing: 'user' | 'environment') => {
      stopVideoStream();
      if (sourceType === 'off') return;

      try {
        const stream =
          sourceType === 'camera'
            ? await navigator.mediaDevices.getUserMedia({
                video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 540 } },
                audio: false,
              })
            : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });

        videoStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        const captureCanvas = document.createElement('canvas');
        frameIntervalRef.current = window.setInterval(() => {
          const vid = videoRef.current;
          const ws = wsRef.current;
          if (!vid || !ws || ws.readyState !== WebSocket.OPEN) return;
          if (vid.videoWidth === 0 || vid.videoHeight === 0) return;

          const targetW = Math.min(vid.videoWidth, 768);
          const targetH = Math.round((targetW / vid.videoWidth) * vid.videoHeight);
          captureCanvas.width = targetW;
          captureCanvas.height = targetH;
          const ctx = captureCanvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(vid, 0, 0, targetW, targetH);
          const jpegUrl = captureCanvas.toDataURL('image/jpeg', 0.72);
          ws.send(JSON.stringify({ type: 'video', data: jpegUrl }));
        }, 1200);
      } catch {
        setErrorMsg(
          sourceType === 'camera'
            ? 'Camera access blocked or unavailable. Voice continues normally.'
            : 'Screen share cancelled. Voice continues normally.'
        );
        setVideoSource('off');
      }
    },
    [stopVideoStream]
  );

  const connectSession = useCallback(async () => {
    disconnectSession();
    setErrorMsg(null);
    setStatus('connecting');

    try {
      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;

      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = micStream;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'init',
            voiceName,
            preferredLanguage,
            proactiveVideo,
            workspaceToken: workspaceToken || '',
            devices: devices.map((d) => ({
              id: d.id,
              name: d.name,
              state: d.state,
              room: d.room,
              value: d.value,
            })),
            workflows: workflows.map((w) => ({
              id: w.id,
              name: w.name,
              triggerPhrase: w.triggerPhrase,
            })),
          })
        );
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type?: string;
            data?: string;
            text?: string;
            status?: string;
            message?: string;
            actionType?: string;
            deviceId?: string;
            newState?: string;
            newValue?: number;
            tab?: string;
          };

          if (msg.type === 'ready') {
            setStatus('connected');
            appendTranscript(
              'system',
              `Live session active (${voiceName}${proactiveVideo ? ' · Proactive Vision' : ''})`
            );

            const source = inputCtx.createMediaStreamSource(micStream);
            const analyser = inputCtx.createAnalyser();
            analyser.fftSize = 128;
            analyserRef.current = analyser;

            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            const zeroGain = inputCtx.createGain();
            zeroGain.gain.value = 0;

            source.connect(analyser);
            analyser.connect(processor);
            processor.connect(zeroGain);
            zeroGain.connect(inputCtx.destination);

            processor.onaudioprocess = (e) => {
              if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
              const pcmBase64 = float32ToPcmBase64(e.inputBuffer.getChannelData(0));
              ws.send(JSON.stringify({ type: 'audio', data: pcmBase64 }));
            };

            drawWaveform();
            if (videoSource !== 'off') {
              startVideoCapture(videoSource, facingMode);
            }
          } else if (msg.type === 'audio' && msg.data) {
            schedulePcmPlayback(msg.data);
          } else if (msg.type === 'interrupted') {
            stopPlayback();
          } else if (msg.type === 'inputTranscript' && msg.text) {
            appendTranscript('you', msg.text);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            appendTranscript('aura', msg.text);
          } else if (msg.type === 'status') {
            setStatus(msg.status === 'thinking' ? 'thinking' : 'connected');
          } else if (msg.type === 'clientAction') {
            if (msg.actionType === 'control_device' && msg.deviceId && msg.newState) {
              await onControlDeviceRef.current(msg.deviceId, msg.newState, msg.newValue);
              appendTranscript('system', `Device updated: ${msg.deviceId} -> ${msg.newState}`);
            } else if (msg.actionType === 'navigate' && msg.tab) {
              onNavigateTabRef.current(msg.tab as AppTab);
              appendTranscript('system', `Switched view to ${msg.tab}`);
            }
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Live session encountered an error.');
            setStatus('error');
          } else if (msg.type === 'closed') {
            setStatus('idle');
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onerror = () => {
        setErrorMsg('WebSocket connection failed. Check your network and try again.');
        setStatus('error');
      };
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Microphone access is required for a live voice call.'
      );
      setStatus('error');
    }
  }, [
    disconnectSession,
    voiceName,
    preferredLanguage,
    proactiveVideo,
    workspaceToken,
    devices,
    workflows,
    videoSource,
    facingMode,
    appendTranscript,
    drawWaveform,
    startVideoCapture,
    schedulePcmPlayback,
    stopPlayback,
  ]);

  useEffect(() => {
    if (status === 'connected' || status === 'thinking') {
      startVideoCapture(videoSource, facingMode);
    }
  }, [videoSource, facingMode, status, startVideoCapture]);

  if (!isOpen) return null;

  const isLive = status === 'connected' || status === 'thinking';

  const handleSendWhisper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const msgText = textInput.trim();
    wsRef.current.send(JSON.stringify({ type: 'text', text: msgText }));
    appendTranscript('you', ` ${msgText}`);
    setTextInput('');
  };

  const handleExportToCouncil = async () => {
    const lines = transcripts
      .filter((t) => t.speaker !== 'system')
      .map((t) => `${t.speaker === 'you' ? 'User' : 'Aura Live'}: ${t.text.trim()}`)
      .join('\n');
    if (!lines) return;
    await onSaveTranscriptToCouncil(
      `Continue and expand on this Live Voice & Vision session:\n\n${lines}`
    );
    disconnectSession();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-3xl bg-[var(--md-surface)] border border-[var(--md-outline)] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--md-outline)] flex items-center justify-between gap-3 bg-[var(--md-surface-container)]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                isLive
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
              }`}
            >
              <Radio className={`w-5 h-5 ${isLive ? 'animate-pulse' : ''}`} />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                Aura Live Voice & Vision Call
              </h2>
              <p className="text-xs text-[var(--md-on-surface-muted)] truncate">
                {status === 'idle' && 'Ready for full-duplex speech, interruption, and live camera/screen stream'}
                {status === 'connecting' && 'Connecting real-time audio & video channel...'}
                {status === 'connected' && `Live (${voiceName}) · Speak naturally or share camera/screen`}
                {status === 'thinking' && 'Processing multimodal tools & live context...'}
                {status === 'error' && 'Connection interrupted — adjust settings or reconnect'}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              disconnectSession();
              onClose();
            }}
            className="p-2 rounded-full hover:bg-[var(--md-surface-tonal)] cursor-pointer shrink-0"
            title="Close Studio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid md:grid-cols-12 gap-4 p-4 sm:p-5 overflow-y-auto">
          {/* Left: Video Stage + Audio Waveform + Config */}
          <div className="md:col-span-7 flex flex-col gap-4">
            <div className="aspect-video rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] overflow-hidden relative flex items-center justify-center">
              {videoSource !== 'off' ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    videoSource === 'camera' && facingMode === 'user' && mirrorCamera
                      ? '-scale-x-100'
                      : ''
                  }`}
                />
              ) : (
                <div className="text-center px-6 py-4 space-y-3">
                  <div className="w-16 h-16 mx-auto rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center">
                    <Volume2 className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Voice-Only Live Channel</p>
                    <p className="text-xs text-[var(--md-on-surface-muted)] max-w-xs mx-auto mt-1">
                      Toggle Camera or Screen below anytime so Aura Live can see signs, objects, or your screen in real time.
                    </p>
                  </div>
                </div>
              )}

              {videoSource === 'camera' && (
                <div className="absolute top-3 right-3 flex items-center gap-1.5">
                  <button
                    onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                    className="px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-medium backdrop-blur-sm cursor-pointer"
                  >
                    Flip Camera
                  </button>
                  <button
                    onClick={() => setMirrorCamera((m) => !m)}
                    title="Mirror Video"
                    className="p-1.5 rounded-full bg-black/60 text-white backdrop-blur-sm cursor-pointer"
                  >
                    <FlipHorizontal2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Live Waveform Strip */}
              <div className="absolute bottom-3 left-3 right-3 h-11 rounded-xl bg-black/55 backdrop-blur-md px-3 flex items-center gap-3">
                <span className="text-[11px] font-semibold text-white whitespace-nowrap">
                  {isLive ? (muted ? 'Mic Muted' : '16kHz Live Mic') : 'Standby'}
                </span>
                <canvas
                  ref={waveCanvasRef}
                  width={360}
                  height={32}
                  className="flex-1 h-7"
                />
              </div>
            </div>

            {/* Settings Row */}
            <div className="rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-3.5 grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--md-on-surface-muted)] mb-1">
                  Neural Voice Persona
                </label>
                <select
                  value={voiceName}
                  onChange={(e) => onChangeVoiceName(e.target.value as LiveVoiceName)}
                  disabled={isLive}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-medium disabled:opacity-60"
                >
                  {LIVE_VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} — {v.tone}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end">
                <button
                  onClick={() => setProactiveVideo((p) => !p)}
                  disabled={isLive}
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                    proactiveVideo
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border-transparent'
                      : 'border-[var(--md-outline)] bg-[var(--md-surface-tonal)]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {proactiveVideo ? 'Proactive Vision: ON' : 'Proactive Vision: OFF'}
                </button>
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs text-amber-600 dark:text-amber-400 px-1">{errorMsg}</p>
            )}
          </div>

          {/* Right: Live Transcript + Quick Message */}
          <div className="md:col-span-5 flex flex-col rounded-2xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] overflow-hidden min-h-[280px]">
            <div className="px-4 py-3 border-b border-[var(--md-outline)] flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--md-on-surface-muted)]">
                Live Transcript
              </span>
              {transcripts.some((t) => t.speaker !== 'system') && (
                <button
                  onClick={handleExportToCouncil}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-primary)] hover:underline cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Send to Council
                </button>
              )}
            </div>

            <div className="flex-1 p-3.5 space-y-2.5 overflow-y-auto text-xs">
              {transcripts.length === 0 ? (
                <p className="text-[var(--md-on-surface-muted)] text-center py-8 px-4">
                  Press Start Live Call and speak naturally. Interrupt anytime — Aura adapts mid-sentence.
                </p>
              ) : (
                transcripts.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-2xl px-3 py-2 leading-relaxed ${
                      entry.speaker === 'you'
                        ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] ml-6'
                        : entry.speaker === 'aura'
                        ? 'bg-[var(--md-surface-tonal)] mr-6'
                        : 'text-[11px] text-center text-[var(--md-on-surface-muted)]'
                    }`}
                  >
                    {entry.speaker !== 'system' && (
                      <span className="font-bold mr-1.5">
                        {entry.speaker === 'you' ? 'You:' : 'Aura:'}
                      </span>
                    )}
                    {entry.text}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendWhisper}
              className="p-2.5 border-t border-[var(--md-outline)] flex items-center gap-2"
            >
              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                disabled={!isLive}
                placeholder={isLive ? 'Send a side text note...' : 'Start call to whisper text...'}
                className="flex-1 px-3 py-2 rounded-xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!isLive || !textInput.trim()}
                className="p-2 rounded-xl bg-[var(--md-primary)] text-[var(--md-on-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        {/* Footer Call Controls */}
        <div className="px-5 py-3.5 border-t border-[var(--md-outline)] bg-[var(--md-surface-container)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setVideoSource((v) => (v === 'camera' ? 'off' : 'camera'))}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                videoSource === 'camera'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'bg-[var(--md-surface-tonal)] border border-[var(--md-outline)]'
              }`}
            >
              {videoSource === 'camera' ? <VideoOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              {videoSource === 'camera' ? 'Stop Camera' : 'Share Camera'}
            </button>

            <button
              onClick={() => setVideoSource((v) => (v === 'screen' ? 'off' : 'screen'))}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                videoSource === 'screen'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'bg-[var(--md-surface-tonal)] border border-[var(--md-outline)]'
              }`}
            >
              <Monitor className="w-4 h-4" />
              {videoSource === 'screen' ? 'Stop Screen' : 'Share Screen'}
            </button>

            {isLive && (
              <button
                onClick={() => setMuted((m) => !m)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                  muted
                    ? 'bg-amber-500 text-white'
                    : 'bg-[var(--md-surface-tonal)] border border-[var(--md-outline)]'
                }`}
              >
                {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                {muted ? 'Unmute Mic' : 'Mute Mic'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isLive ? (
              <button
                onClick={connectSession}
                disabled={status === 'connecting'}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {status === 'connecting' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Radio className="w-4 h-4" />
                )}
                {status === 'connecting' ? 'Connecting...' : 'Start Live Call'}
              </button>
            ) : (
              <button
                onClick={disconnectSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                End Live Call
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
