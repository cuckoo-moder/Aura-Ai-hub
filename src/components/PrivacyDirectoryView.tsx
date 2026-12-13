import React, { useState } from 'react';
import {
  Shield,
  Lock,
  Palette,
  Sun,
  Moon,
  Trash2,
  KeyRound,
  Users,
} from 'lucide-react';
import { AI_ENGINES, SUPPORTED_LANGUAGES } from '../shared/aiEngines';
import type { SharedInsight, ThemeSeed, UserWorkspace } from '../types/workspace';

interface PrivacyDirectoryViewProps {
  workspace: UserWorkspace;
  currentUid: string;
  sharedInsights: SharedInsight[];
  onUpdateWorkspace: (patch: Partial<UserWorkspace>) => Promise<void>;
  onChangePasscode: (newPasscode: string) => Promise<void>;
  onLockVault: () => void;
  onDeleteSharedInsight: (id: string) => Promise<void>;
}

const SEEDS: Array<{ id: ThemeSeed; label: string; color: string }> = [
  { id: 'sage', label: 'Sage Teal', color: '#0f766e' },
  { id: 'cobalt', label: 'Cobalt Blue', color: '#1d4ed8' },
  { id: 'terracotta', label: 'Warm Amber', color: '#b45309' },
  { id: 'violet', label: 'Deep Violet', color: '#6d28d9' },
  { id: 'graphite', label: 'Slate Graphite', color: '#334155' },
];

export const PrivacyDirectoryView: React.FC<PrivacyDirectoryViewProps> = ({
  workspace,
  currentUid,
  sharedInsights,
  onUpdateWorkspace,
  onChangePasscode,
  onLockVault,
  onDeleteSharedInsight,
}) => {
  const [newPin, setNewPin] = useState('');
  const [pinSaved, setPinSaved] = useState(false);

  const togglePerm = async (
    key:
      | 'privacyCamera'
      | 'privacyMic'
      | 'privacyScreenContext'
      | 'privacyDirectoryOptIn'
      | 'e2eeEnabled'
      | 'voiceAlwaysActive'
  ) => {
    await onUpdateWorkspace({ [key]: !workspace[key] });
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 space-y-6">
        {/* Privacy & Encryption Controls */}
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-[var(--md-primary)]" />
              <h2 className="font-display text-lg font-bold">
                Privacy Controls & E2EE Vault
              </h2>
            </div>
            <button
              onClick={onLockVault}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock Vault Now
            </button>
          </div>

          <div className="divide-y divide-[var(--md-outline)]">
            {[
              {
                key: 'e2eeEnabled' as const,
                title: 'End-to-End Encryption (AES-256-GCM)',
                desc: 'Encrypts synced messages locally using your Vault Passcode before cloud storage.',
              },
              {
                key: 'privacyCamera' as const,
                title: 'Camera & Sign Language Access',
                desc: 'Allow live frame capture for ASL/ISL/BSL interpretation and visual Q&A.',
              },
              {
                key: 'privacyMic' as const,
                title: 'Microphone & Voice Commands',
                desc: 'Allow spoken queries, real-time speech translation, and voice device control.',
              },
              {
                key: 'voiceAlwaysActive' as const,
                title: 'Always-Active Voice Listener',
                desc: 'Keep hands-free voice command listening active while workspace is open.',
              },
              {
                key: 'privacyScreenContext' as const,
                title: 'Screen Activity & Workflow Assist',
                desc: 'Permit on-demand screen capture so Aura can inspect active apps and automate steps.',
              },
              {
                key: 'privacyDirectoryOptIn' as const,
                title: 'Opt-In Shared Insights Directory',
                desc: 'Only when enabled can you publish Master Reports for authorized directory access.',
              },
            ].map((item) => (
              <div
                key={item.key}
                className="py-3.5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <button
                  onClick={() => togglePerm(item.key)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    workspace[item.key]
                      ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                      : 'bg-[var(--md-surface-tonal)] text-[var(--md-on-surface-muted)]'
                  }`}
                >
                  {workspace[item.key] ? 'Allowed' : 'Off'}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPin.trim().length < 4) return;
              await onChangePasscode(newPin.trim());
              setNewPin('');
              setPinSaved(true);
              setTimeout(() => setPinSaved(false), 3000);
            }}
            className="pt-3 border-t border-[var(--md-outline)] flex items-center gap-2"
          >
            <KeyRound className="w-4 h-4 text-[var(--md-on-surface-muted)] shrink-0" />
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Update Vault Passcode (min 4 chars)..."
              className="flex-1 px-3.5 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer"
            >
              {pinSaved ? 'Updated' : 'Update Passcode'}
            </button>
          </form>
        </div>

        {/* Material You Dynamic Theme & Defaults */}
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Palette className="w-5 h-5 text-[var(--md-primary)]" />
              <h2 className="font-display text-lg font-bold">
                Material You Appearance & Defaults
              </h2>
            </div>
            <button
              onClick={() => onUpdateWorkspace({ darkMode: !workspace.darkMode })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--md-surface-tonal)] text-xs font-semibold cursor-pointer"
            >
              {workspace.darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {workspace.darkMode ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>

          <div>
            <p className="text-xs text-[var(--md-on-surface-muted)] mb-2">Dynamic Seed Palette</p>
            <div className="flex flex-wrap gap-2">
              {SEEDS.map((seed) => (
                <button
                  key={seed.id}
                  onClick={() => onUpdateWorkspace({ themeSeed: seed.id })}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium border cursor-pointer ${
                    workspace.themeSeed === seed.id
                      ? 'border-[var(--md-primary)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                      : 'border-[var(--md-outline)]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: seed.color }}
                  />
                  {seed.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block text-xs text-[var(--md-on-surface-muted)] mb-1">
                Default Assistant Language
              </label>
              <select
                value={workspace.preferredLanguage}
                onChange={(e) => onUpdateWorkspace({ preferredLanguage: e.target.value })}
                className="w-full px-3.5 py-2 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--md-on-surface-muted)] mb-1">
                Default Master Summarizer
              </label>
              <select
                value={workspace.defaultSummarizerId}
                onChange={(e) => onUpdateWorkspace({ defaultSummarizerId: e.target.value })}
                className="w-full px-3.5 py-2 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              >
                {AI_ENGINES.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Opt-In Community Insights Directory */}
      <div className="lg:col-span-6">
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4 h-full">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[var(--md-primary)]" />
            <div>
              <h2 className="font-display text-lg font-bold">
                Permissioned Insights Directory
              </h2>
              <p className="text-xs text-[var(--md-on-surface-muted)]">
                Reports explicitly shared by opted-in users. Private chats and PII remain strictly isolated.
              </p>
            </div>
          </div>

          {sharedInsights.length === 0 ? (
            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-6 text-center text-xs text-[var(--md-on-surface-muted)]">
              No shared Master Reports yet. Enable "Opt-In Shared Insights Directory" and share any Master Report from the AI Council tab.
            </div>
          ) : (
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
              {sharedInsights.map((ins) => (
                <div
                  key={ins.id}
                  className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{ins.title}</h3>
                      <p className="text-xs text-[var(--md-on-surface-muted)]">
                        By {ins.authorName} · Top AI: {ins.bestEngine}
                      </p>
                    </div>
                    {ins.ownerId === currentUid && (
                      <button
                        onClick={() => onDeleteSharedInsight(ins.id)}
                        title="Remove shared insight"
                        className="p-1.5 text-[var(--md-on-surface-muted)] hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed whitespace-pre-wrap">
                    {ins.summary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
