import React, { useState } from 'react';
import {
  Globe,
  Plus,
  ExternalLink,
  Check,
  Trash2,
  Link2,
  ArrowRight,
} from 'lucide-react';
import { POPULAR_AI_CONNECTORS } from '../shared/aiEngines';
import type { ConnectedAiLink } from '../types/workspace';

interface ConnectAIsViewProps {
  connectedLinks: ConnectedAiLink[];
  onAddLink: (link: ConnectedAiLink) => void;
  onToggleLinkCouncil: (id: string) => void;
  onToggleLinkUrlContext: (id: string) => void;
  onRemoveLink: (id: string) => void;
  onGoToCouncil: () => void;
}

function normalizeAiUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export const ConnectAIsView: React.FC<ConnectAIsViewProps> = ({
  connectedLinks,
  onAddLink,
  onToggleLinkCouncil,
  onToggleLinkUrlContext,
  onRemoveLink,
  onGoToCouncil,
}) => {
  const [aiName, setAiName] = useState('');
  const [aiUrl, setAiUrl] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [readUrlContext, setReadUrlContext] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const handleAddCustomUrl = (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const normalized = normalizeAiUrl(aiUrl);
    if (!normalized) {
      setUrlError('Enter a valid URL such as https://chatgpt.com or https://claude.ai');
      return;
    }

    const hostLabel = new URL(normalized).hostname.replace(/^www\./, '');
    const cleanName = aiName.trim() || hostLabel;

    onAddLink({
      id: `url_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      url: normalized,
      specialty: specialty.trim() || `Connected via ${hostLabel}`,
      enabledInCouncil: true,
      readUrlContext,
    });

    setAiName('');
    setAiUrl('');
    setSpecialty('');
    setReadUrlContext(false);
  };

  const isPopularConnected = (url: string) =>
    connectedLinks.some((l) => l.url.toLowerCase() === url.toLowerCase());

  const handleTogglePopular = (item: (typeof POPULAR_AI_CONNECTORS)[number]) => {
    const existing = connectedLinks.find(
      (l) => l.url.toLowerCase() === item.url.toLowerCase()
    );
    if (existing) {
      onRemoveLink(existing.id);
    } else {
      onAddLink({
        id: item.id,
        name: item.name,
        url: item.url,
        specialty: item.specialty,
        enabledInCouncil: true,
        readUrlContext: false,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Enter Custom AI URL */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              Connect Any AI by URL
            </h2>
            <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5">
              Add Google Gemini, ChatGPT, Claude, Perplexity, NotebookLM, or any AI web URL to launch from Aura, ground answers on public pages, and compare replies in your Group Council—no API keys needed.
            </p>
          </div>
          <button
            onClick={onGoToCouncil}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            Go to AI Council
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleAddCustomUrl} className="grid md:grid-cols-12 gap-3 pt-1">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-[var(--md-on-surface-muted)] mb-1">
              AI Name
            </label>
            <input
              type="text"
              value={aiName}
              onChange={(e) => setAiName(e.target.value)}
              placeholder="e.g., Claude, ChatGPT, NotebookLM"
              className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
            />
          </div>

          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-[var(--md-on-surface-muted)] mb-1">
              AI URL
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-[var(--md-on-surface-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={aiUrl}
                onChange={(e) => setAiUrl(e.target.value)}
                placeholder="https://chatgpt.com or https://notebooklm.google.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-[var(--md-on-surface-muted)] mb-1">
              Purpose / Note (optional)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="Research, coding, study docs..."
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold hover:opacity-95 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Connect
              </button>
            </div>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--md-on-surface-muted)]">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={readUrlContext}
              onChange={(e) => setReadUrlContext(e.target.checked)}
              className="accent-[var(--md-primary)]"
            />
            Also pass this public URL to Gemini URL Context when asking questions in Council
          </label>
          {urlError && <span className="text-red-600 dark:text-red-400 font-medium">{urlError}</span>}
        </div>
      </div>

      {/* Popular AI Services One-Click Directory */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold">
            Popular AI Platforms
          </h2>
          <p className="text-xs text-[var(--md-on-surface-muted)]">
            One-tap connect to Google Gemini, ChatGPT, Claude, Perplexity, NotebookLM, and more.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {POPULAR_AI_CONNECTORS.map((item) => {
            const connected = isPopularConnected(item.url);
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold truncate">{item.name}</h3>
                    <span className="text-[11px] text-[var(--md-on-surface-muted)]">
                      {item.provider}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--md-on-surface-muted)] mt-1 leading-relaxed">
                    {item.specialty}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--md-outline)]">
                  <button
                    onClick={() => handleTogglePopular(item)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                      connected
                        ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                        : 'bg-[var(--md-surface-container)] border border-[var(--md-outline)]'
                    }`}
                  >
                    {connected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {connected ? 'Connected' : 'Connect'}
                  </button>

                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-primary)] hover:underline whitespace-nowrap"
                  >
                    Open
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Connected AI URLs List */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">
              Your Connected AI Links ({connectedLinks.length})
            </h2>
            <p className="text-xs text-[var(--md-on-surface-muted)]">
              Enabled AIs appear right inside your AI Council for 1-click prompt launch and side-by-side comparison in Master Reports.
            </p>
          </div>
        </div>

        {connectedLinks.length === 0 ? (
          <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-6 text-center text-xs text-[var(--md-on-surface-muted)]">
            No external AI URLs connected yet. Add any URL above or tap Connect on any popular AI platform.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {connectedLinks.map((link) => (
              <div
                key={link.id}
                className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[var(--md-primary)] shrink-0" />
                      <h3 className="text-sm font-semibold truncate">{link.name}</h3>
                    </div>
                    <p className="text-xs text-[var(--md-on-surface-muted)] truncate mt-0.5 font-mono">
                      {link.url}
                    </p>
                    <p className="text-xs text-[var(--md-on-surface-muted)] mt-1">
                      {link.specialty}
                    </p>
                  </div>
                  <button
                    onClick={() => onRemoveLink(link.id)}
                    title="Disconnect AI"
                    className="p-1.5 text-[var(--md-on-surface-muted)] hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--md-outline)]">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onToggleLinkCouncil(link.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                        link.enabledInCouncil
                          ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                          : 'border border-[var(--md-outline)] text-[var(--md-on-surface-muted)]'
                      }`}
                    >
                      {link.enabledInCouncil ? 'In Council' : 'Hidden'}
                    </button>
                    <button
                      onClick={() => onToggleLinkUrlContext(link.id)}
                      className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
                        link.readUrlContext
                          ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                          : 'border border-[var(--md-outline)] text-[var(--md-on-surface-muted)]'
                      }`}
                    >
                      {link.readUrlContext ? 'URL Context On' : 'URL Context Off'}
                    </button>
                  </div>

                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold"
                  >
                    Launch AI
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
