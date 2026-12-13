import React, { useState } from 'react';
import { Lock, Globe, Mic, Layers, Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

export const SignInScreen: React.FC<SignInScreenProps> = ({ onSignIn, error }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const handleContinue = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
          Aura AI Hub
        </span>
        <div className="hidden md:flex items-center gap-6 text-sm text-[var(--md-on-surface-muted)]">
          <span className="whitespace-nowrap">Multi-AI Council</span>
          <span className="whitespace-nowrap">Master Reports</span>
          <span className="whitespace-nowrap">Sign & Vision</span>
          <span className="whitespace-nowrap">100+ Languages</span>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--md-outline)] text-sm font-medium hover:bg-[var(--md-surface-tonal)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Install App
            </button>
          )}
          {!isInstalled && isIOS && !isInstallable && (
            <button
              onClick={() => setShowIOSGuide(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[var(--md-outline)] text-sm font-medium hover:bg-[var(--md-surface-tonal)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Install on iOS
            </button>
          )}
          <button
            onClick={handleContinue}
            disabled={signingIn}
            className="px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Connecting...' : 'Sign in with Google'}
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-sm font-medium text-[var(--md-primary)] mb-3">
            Material You Universal Assistant
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] mb-5">
            Every AI engine, one encrypted workspace.
          </h1>
          <p className="text-base sm:text-lg text-[var(--md-on-surface-muted)] leading-relaxed mb-8 max-w-xl">
            Ask one AI or convene a live group council to compare answers side by side. Choose a Master Summarizer bot to synthesize the best report—with zero API keys, real-time cross-device sync, offline access, and your own Vault Passcode.
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-10">
            <button
              onClick={handleContinue}
              disabled={signingIn}
              className="inline-flex items-center gap-3 px-6 py-3.5 rounded-full bg-white text-slate-900 border border-slate-300 shadow-sm text-base font-semibold hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              {signingIn ? 'Signing in with Google...' : 'Sign in with Google'}
            </button>
          </div>

          {error && (
            <div className="mb-8 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 pt-6 border-t border-[var(--md-outline)]">
            <div className="flex items-start gap-3">
              <Layers className="w-5 h-5 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold">Group Council & Master Report</h2>
                <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5 leading-relaxed">
                  Compare answers from multiple AIs simultaneously and synthesize one definitive verdict.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold">AES-256 Vault & Offline Mode</h2>
                <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5 leading-relaxed">
                  Client-side encryption locked by your passcode, plus local offline continuity.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mic className="w-5 h-5 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold">Voice, Camera & Sign Language</h2>
                <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5 leading-relaxed">
                  Control smart devices, routines, and translate sign language or screen captures.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Globe className="w-5 h-5 text-[var(--md-primary)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold">100+ Languages Fluent</h2>
                <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5 leading-relaxed">
                  Real-time translation with phonetic guidance and spoken playback across devices.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 flex">
          <div className="w-full rounded-3xl overflow-hidden border border-[var(--md-outline)] bg-[var(--md-surface-tonal)] relative min-h-[320px] lg:h-full">
            {!imgError ? (
              <img
                src="/src/assets/images/aura_material_backdrop_1797181273620.jpg"
                alt="Sculptural Material You ceramic and frosted glass wave representing Aura AI Hub"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-10 bg-gradient-to-br from-[var(--md-primary-container)] to-[var(--md-surface-tonal)]">
                <div className="text-center">
                  <p className="font-display text-2xl font-bold text-[var(--md-on-primary-container)]">
                    Aura AI Hub
                  </p>
                  <p className="text-sm text-[var(--md-on-surface-muted)] mt-2">
                    Synced Intelligence · Desktop & Mobile
                  </p>
                </div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/75 via-black/35 to-transparent text-white">
              <p className="text-xs font-medium tracking-wide opacity-90">
                Google Sign-In · Zero API Keys · Real-Time Cloud & Offline Sync
              </p>
            </div>
          </div>
        </div>
      </main>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6">
            <h3 className="text-lg font-semibold mb-2">Install Aura AI Hub on iOS</h3>
            <p className="text-sm text-[var(--md-on-surface-muted)] leading-relaxed mb-5">
              1. Tap the <strong>Share</strong> icon in Safari.<br />
              2. Select <strong>Add to Home Screen</strong> for native fullscreen offline access.
            </p>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-sm font-medium cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
