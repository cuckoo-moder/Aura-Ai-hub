import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Mic, Volume2, Loader2, Search } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../shared/aiEngines';

interface TranslatorViewProps {
  defaultTargetLanguage: string;
  onTriggerVoiceOnce: (onTranscript: (text: string) => void) => void;
  speakText: (text: string) => void;
}

export const TranslatorView: React.FC<TranslatorViewProps> = ({
  defaultTargetLanguage,
  onTriggerVoiceOnce,
  speakText,
}) => {
  const [sourceLang, setSourceLang] = useState('Auto-detect');
  const [targetLang, setTargetLang] = useState(
    defaultTargetLanguage === 'English' ? 'Spanish' : defaultTargetLanguage
  );
  const [langFilter, setLangFilter] = useState('');
  const [inputText, setInputText] = useState('');
  const [translating, setTranslating] = useState(false);
  const [output, setOutput] = useState<{
    detectedLanguage: string;
    translatedText: string;
    pronunciation: string;
    culturalNote: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredLanguages = useMemo(() => {
    const q = langFilter.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter((l) => l.toLowerCase().includes(q));
  }, [langFilter]);

  const handleTranslate = async (textOverride?: string) => {
    const textToUse = (textOverride ?? inputText).trim();
    if (!textToUse) return;
    setTranslating(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToUse,
          sourceLanguage: sourceLang,
          targetLanguage: targetLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Translation failed.');
      setOutput(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation unavailable offline.');
    } finally {
      setTranslating(false);
    }
  };

  const handleSwap = () => {
    if (sourceLang === 'Auto-detect') return;
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
    if (output?.translatedText) {
      setInputText(output.translatedText);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              100+ Languages Real-Time Translator
            </h2>
            <p className="text-xs text-[var(--md-on-surface-muted)]">
              Speak or type across {SUPPORTED_LANGUAGES.length} supported global and regional languages.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--md-on-surface-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              placeholder="Filter 100+ languages..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-[1fr_auto_1fr] items-center gap-3">
          <select
            value={sourceLang}
            onChange={(e) => setSourceLang(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm font-medium"
          >
            <option value="Auto-detect">Auto-detect language</option>
            {filteredLanguages.map((lang) => (
              <option key={`src-${lang}`} value={lang}>
                {lang}
              </option>
            ))}
          </select>

          <button
            onClick={handleSwap}
            disabled={sourceLang === 'Auto-detect'}
            title="Swap languages"
            className="min-h-[44px] min-w-[44px] rounded-full border border-[var(--md-outline)] flex items-center justify-center hover:bg-[var(--md-surface-tonal)] disabled:opacity-40 cursor-pointer mx-auto"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm font-medium"
          >
            {filteredLanguages.map((lang) => (
              <option key={`tgt-${lang}`} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 flex flex-col gap-3">
            <textarea
              rows={5}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type or tap the mic to translate in real time..."
              className="w-full bg-transparent text-sm resize-none focus:outline-none leading-relaxed"
            />
            <div className="flex items-center justify-between pt-2 border-t border-[var(--md-outline)]">
              <button
                onClick={() =>
                  onTriggerVoiceOnce((text) => {
                    setInputText(text);
                    handleTranslate(text);
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[var(--md-outline)] text-xs font-medium hover:bg-[var(--md-surface-container)] cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                Speak to Translate
              </button>
              <button
                onClick={() => handleTranslate()}
                disabled={translating || !inputText.trim()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {translating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Translate
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--md-surface)] border border-[var(--md-outline)] p-4 flex flex-col justify-between gap-3 min-h-[180px]">
            {output ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[var(--md-on-surface-muted)]">
                    <span>Detected: {output.detectedLanguage}</span>
                    <button
                      onClick={() => speakText(output.translatedText)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Speak
                    </button>
                  </div>
                  <p className="text-base font-medium leading-relaxed whitespace-pre-wrap">
                    {output.translatedText}
                  </p>
                  {output.pronunciation && (
                    <p className="text-xs text-[var(--md-on-surface-muted)] font-mono">
                      Pronunciation: {output.pronunciation}
                    </p>
                  )}
                </div>
                {output.culturalNote && (
                  <p className="text-xs text-[var(--md-on-surface-muted)] pt-2 border-t border-[var(--md-outline)]">
                    {output.culturalNote}
                  </p>
                )}
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-[var(--md-on-surface-muted)]">
                Translation, pronunciation, and context appear here.
              </div>
            )}
          </div>
        </div>

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
};
