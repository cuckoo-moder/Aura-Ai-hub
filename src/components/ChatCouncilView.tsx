import React, { useMemo, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Users,
  User,
  FileText,
  Monitor,
  Paperclip,
  Volume2,
  Download,
  Share2,
  Check,
  Trash2,
  X,
  Lock,
  Mic,
  Loader2,
  ExternalLink,
  Globe,
  ClipboardPaste,
  Wrench,
} from 'lucide-react';
import { AI_ENGINES, type MasterReportData } from '../shared/aiEngines';
import type {
  ChatMessage,
  ConnectedAiLink,
  Conversation,
  CustomAssistant,
  UserWorkspace,
} from '../types/workspace';

interface ChatCouncilViewProps {
  workspace: UserWorkspace;
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: ChatMessage[];
  isOnline: boolean;
  customAssistants: CustomAssistant[];
  connectedLinks: ConnectedAiLink[];
  onSelectConversation: (id: string) => void;
  onNewConversation: (mode: 'single' | 'group') => Promise<void>;
  onDeleteConversation: (id: string) => Promise<void>;
  onUpdateWorkspace: (patch: Partial<UserWorkspace>) => Promise<void>;
  onUpdateConversationConfig: (
    convId: string,
    patch: Partial<Pick<Conversation, 'mode' | 'participantIds' | 'summarizerId' | 'title'>>
  ) => Promise<void>;
  onSendPrompt: (
    prompt: string,
    attachment?: { mimeType: string; data: string; name: string }
  ) => Promise<void>;
  onAddExternalReply: (
    turnGroupId: string,
    engineId: string,
    engineName: string,
    text: string
  ) => Promise<void>;
  onGenerateMasterReport: (turnGroupId?: string) => Promise<void>;
  onShareMasterReport: (title: string, report: MasterReportData) => Promise<void>;
  onAddCustomAssistant: (name: string, directive: string) => void;
  onRemoveCustomAssistant: (id: string) => void;
  onOpenConnectTab: () => void;
  onOpenToolsTab: () => void;
  workspaceToken: string | null;
  useGoogleTools: boolean;
  onToggleGoogleTools: () => void;
  onTriggerVoiceOnce: (onTranscript: (text: string) => void) => void;
  speakText: (text: string) => void;
  sending: boolean;
  summarizing: boolean;
}

export const ChatCouncilView: React.FC<ChatCouncilViewProps> = ({
  workspace,
  conversations,
  activeConversationId,
  messages,
  isOnline,
  customAssistants,
  connectedLinks,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onUpdateConversationConfig,
  onSendPrompt,
  onAddExternalReply,
  onGenerateMasterReport,
  onShareMasterReport,
  onAddCustomAssistant,
  onRemoveCustomAssistant,
  onOpenConnectTab,
  onOpenToolsTab,
  workspaceToken,
  useGoogleTools,
  onToggleGoogleTools,
  onTriggerVoiceOnce,
  speakText,
  sending,
  summarizing,
}) => {
  const [prompt, setPrompt] = useState('');
  const [attachment, setAttachment] = useState<{
    mimeType: string;
    data: string;
    name: string;
  } | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customDirective, setCustomDirective] = useState('');
  const [sharedTurnId, setSharedTurnId] = useState<string | null>(null);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [pasteTarget, setPasteTarget] = useState<{
    turnId: string;
    link: ConnectedAiLink;
  } | null>(null);
  const [pastedReply, setPastedReply] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const allAvailableEngines = useMemo(
    () => [
      ...AI_ENGINES.map((e) => ({
        id: e.id,
        name: e.name,
        shortName: e.shortName,
        specialty: e.specialty,
        isCustom: false,
      })),
      ...customAssistants.map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.name,
        specialty: c.directive.slice(0, 48),
        isCustom: true,
      })),
    ],
    [customAssistants]
  );

  const activeParticipants = activeConv?.participantIds?.length
    ? activeConv.participantIds
    : workspace.connectedAiIds;

  const activeMode = activeConv?.mode || 'group';
  const activeSummarizerId = activeConv?.summarizerId || workspace.defaultSummarizerId;

  // Group messages by turnGroupId for clean comparison rows
  const groupedTurns = useMemo(() => {
    const turns: Array<{
      id: string;
      userMsg?: ChatMessage;
      aiMsgs: ChatMessage[];
      reportMsg?: ChatMessage;
    }> = [];
    const map = new Map<string, number>();

    for (const m of messages) {
      const key = m.turnGroupId || m.id;
      let idx = map.get(key);
      if (idx === undefined) {
        idx = turns.length;
        map.set(key, idx);
        turns.push({ id: key, aiMsgs: [] });
      }
      if (m.role === 'user') {
        turns[idx].userMsg = m;
      } else if (m.role === 'summarizer') {
        turns[idx].reportMsg = m;
      } else {
        turns[idx].aiMsgs.push(m);
      }
    }
    return turns;
  }, [messages]);

  const handleToggleEngine = async (engineId: string) => {
    if (!activeConv) return;
    if (activeMode === 'single') {
      await onUpdateConversationConfig(activeConv.id, { participantIds: [engineId] });
      return;
    }
    const exists = activeParticipants.includes(engineId);
    const next = exists
      ? activeParticipants.filter((id) => id !== engineId)
      : [...activeParticipants, engineId].slice(0, 6);
    if (next.length === 0) return;
    await onUpdateConversationConfig(activeConv.id, { participantIds: next });
  };

  const handleModeSwitch = async (mode: 'single' | 'group') => {
    if (!activeConv) {
      await onNewConversation(mode);
      return;
    }
    const nextIds =
      mode === 'single'
        ? [activeParticipants[0] || 'gemini-hydrogen']
        : workspace.connectedAiIds.length >= 2
        ? workspace.connectedAiIds
        : ['gemini-hydrogen', 'analytical-critic', 'systems-architect'];
    await onUpdateConversationConfig(activeConv.id, {
      mode,
      participantIds: nextIds,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || '';
      setAttachment({
        mimeType: file.type || 'text/plain',
        data: base64,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCaptureScreen = async () => {
    setScreenError(null);
    if (!workspace.privacyScreenContext) {
      setScreenError('Enable Screen Context permission in Privacy Controls first.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' } as MediaTrackConstraints,
        audio: false,
      });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(video.videoWidth || 1280, 1280);
      canvas.height = Math.round(
        (canvas.width / (video.videoWidth || 1280)) * (video.videoHeight || 720)
      );
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      stream.getTracks().forEach((t) => t.stop());
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      setAttachment({
        mimeType: 'image/jpeg',
        data: dataUrl.split(',')[1],
        name: 'screen-capture.jpg',
      });
    } catch {
      setScreenError('Screen capture was cancelled or denied by browser.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !attachment) return;
    const currentPrompt = prompt.trim() || `Analyze attached file: ${attachment?.name}`;
    const currentAttachment = attachment || undefined;
    setPrompt('');
    setAttachment(null);
    await onSendPrompt(currentPrompt, currentAttachment);
  };

  const downloadReportMarkdown = (title: string, report: MasterReportData) => {
    const md = `# ${title} — Master Report

## Best Answer Verdict
**Top Engine:** ${report.bestEngine}

${report.masterVerdict}

## Consensus Points
${report.consensusPoints.map((p) => `- ${p}`).join('\n')}

## Key Differences
${report.keyDifferences.map((d) => `- ${d}`).join('\n')}

## Recommended Action Steps
${report.actionSteps.map((s, i) => `${i + 1}. ${s}`).join('\n')}
`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-master-report.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full min-h-0">
      {/* Left Conversation Thread List */}
      <aside className="lg:w-64 shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-[var(--md-on-surface-muted)]">
            Synced Threads
          </h2>
          <button
            onClick={() => onNewConversation(activeMode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Chat
          </button>
        </div>

        <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-y-auto pb-2 lg:pb-0 lg:max-h-[calc(100vh-14rem)]">
          {conversations.length === 0 ? (
            <div className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface-container)] p-4 text-xs text-[var(--md-on-surface-muted)]">
              No chats yet. Start a prompt below to sync across devices.
            </div>
          ) : (
            conversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 border transition-colors shrink-0 lg:shrink min-w-[180px] lg:min-w-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border-transparent'
                      : 'bg-[var(--md-surface-container)] border-[var(--md-outline)] hover:bg-[var(--md-surface-tonal)]'
                  }`}
                  onClick={() => onSelectConversation(conv.id)}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {conv.isEncrypted && <Lock className="w-3 h-3 shrink-0 opacity-70" />}
                      <p className="text-xs font-semibold truncate">{conv.title}</p>
                    </div>
                    <p className="text-[11px] opacity-70 truncate mt-0.5">
                      {conv.mode === 'group' ? 'Group Council' : '1-on-1'} · {conv.participantIds.length} AI
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteConversation(conv.id);
                    }}
                    title="Delete thread"
                    className="opacity-60 hover:opacity-100 p-1 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Council Workspace */}
      <div className="flex-1 flex flex-col min-w-0 rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] overflow-hidden">
        {/* Top Council Control Strip */}
        <div className="p-4 border-b border-[var(--md-outline)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 bg-[var(--md-surface-tonal)] p-1 rounded-full">
            <button
              onClick={() => handleModeSwitch('group')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeMode === 'group'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Group Council
            </button>
            <button
              onClick={() => handleModeSwitch('single')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeMode === 'single'
                  ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                  : 'text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              1-on-1 Direct
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-xs text-[var(--md-on-surface-muted)] whitespace-nowrap">
              Master Summarizer:
            </label>
            <select
              value={activeSummarizerId}
              onChange={(e) =>
                activeConv &&
                onUpdateConversationConfig(activeConv.id, { summarizerId: e.target.value })
              }
              className="text-xs font-medium bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
            >
              {AI_ENGINES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
            <button
              onClick={onOpenConnectTab}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-1.5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              Connect AI URL
            </button>
            <button
              onClick={() => setShowCustomModal(true)}
              className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full border border-[var(--md-outline)] hover:bg-[var(--md-surface-tonal)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Persona
            </button>
          </div>
        </div>

        {/* Participating AI Selector Bar */}
        <div className="px-4 py-2.5 border-b border-[var(--md-outline)] bg-[var(--md-surface)]/50 flex items-center gap-2 overflow-x-auto">
          <span className="text-xs text-[var(--md-on-surface-muted)] whitespace-nowrap mr-1">
            {activeMode === 'group' ? 'Active AIs:' : 'Selected AI:'}
          </span>
          {allAvailableEngines.map((eng) => {
            const active = activeParticipants.includes(eng.id);
            return (
              <div key={eng.id} className="inline-flex items-center shrink-0">
                <button
                  onClick={() => handleToggleEngine(eng.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border-transparent'
                      : 'bg-transparent border-[var(--md-outline)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {eng.shortName}
                </button>
                {eng.isCustom && (
                  <button
                    onClick={() => onRemoveCustomAssistant(eng.id)}
                    title="Disconnect custom assistant"
                    className="ml-0.5 p-1 text-[var(--md-on-surface-muted)] hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {groupedTurns.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4">
              <h3 className="font-display text-xl font-semibold mb-2">
                Ask once, compare every perspective
              </h3>
              <p className="text-sm text-[var(--md-on-surface-muted)] max-w-md mb-6 leading-relaxed">
                Send a question to your connected AIs in Group Council mode, compare their reasoning side by side, and let your chosen Master Summarizer write the definitive report.
              </p>
              <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                {[
                  'Compare Python vs Rust for a cross-platform CLI tool',
                  'Plan a focused 5-day productivity sprint for mobile launch',
                  'Explain quantum error correction clearly for a product manager',
                ].map((sample) => (
                  <button
                    key={sample}
                    onClick={() => setPrompt(sample)}
                    className="text-left text-xs px-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] hover:opacity-85 transition-opacity cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            groupedTurns.map((turn) => (
              <div key={turn.id} className="space-y-4">
                {turn.userMsg && (
                  <div className="flex justify-end">
                    <div className="max-w-2xl rounded-3xl rounded-br-lg bg-[var(--md-primary)] text-[var(--md-on-primary)] px-5 py-3.5 text-sm leading-relaxed">
                      <p className="whitespace-pre-wrap">
                        {turn.userMsg.decryptedContent ?? turn.userMsg.content}
                      </p>
                    </div>
                  </div>
                )}

                {turn.aiMsgs.length > 0 && (
                  <div
                    className={`grid gap-4 ${
                      turn.aiMsgs.length === 1
                        ? 'grid-cols-1'
                        : turn.aiMsgs.length === 2
                        ? 'grid-cols-1 md:grid-cols-2'
                        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                    }`}
                  >
                    {turn.aiMsgs.map((msg) => {
                      const body = msg.decryptedContent ?? msg.content;
                      return (
                        <div
                          key={msg.id}
                          className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 flex flex-col justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[var(--md-outline)]">
                              <span className="text-xs font-semibold">
                                {msg.engineName}
                              </span>
                              <button
                                onClick={() => speakText(body)}
                                title="Read response aloud"
                                className="p-1.5 rounded-lg hover:bg-[var(--md-surface-container)] text-[var(--md-on-surface-muted)] cursor-pointer"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-sm leading-relaxed whitespace-pre-wrap text-[var(--md-on-surface)]">
                              {body}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Connected External AI URLs Bar for this Turn */}
                {turn.userMsg && connectedLinks.some((l) => l.enabledInCouncil) && (
                  <div className="rounded-2xl border border-[var(--md-outline)] bg-[var(--md-surface)]/70 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--md-on-surface-muted)]">
                        Run prompt on connected AI URLs & paste answers to compare:
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {connectedLinks
                          .filter((l) => l.enabledInCouncil)
                          .map((link) => {
                            const questionText =
                              turn.userMsg?.decryptedContent ?? turn.userMsg?.content ?? '';
                            return (
                              <div
                                key={`${turn.id}_${link.id}`}
                                className="inline-flex items-center rounded-full border border-[var(--md-outline)] bg-[var(--md-surface-container)] overflow-hidden"
                              >
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(questionText).catch(() => {});
                                    setCopiedId(`${turn.id}_${link.id}`);
                                    setTimeout(() => setCopiedId(null), 2500);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium hover:bg-[var(--md-surface-tonal)] whitespace-nowrap"
                                  title={`Copies prompt & opens ${link.url}`}
                                >
                                  <span>
                                    {copiedId === `${turn.id}_${link.id}`
                                      ? `Copied! ${link.name}`
                                      : link.name}
                                  </span>
                                  <ExternalLink className="w-3 h-3 opacity-70" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPasteTarget({ turnId: turn.id, link });
                                    setPastedReply('');
                                  }}
                                  title={`Paste ${link.name}'s answer into this comparison`}
                                  className="px-2.5 py-1.5 border-l border-[var(--md-outline)] text-xs font-semibold text-[var(--md-primary)] hover:bg-[var(--md-surface-tonal)] cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <ClipboardPaste className="w-3 h-3" />
                                  Add Reply
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    </div>

                    {pasteTarget && pasteTarget.turnId === turn.id && (
                      <div className="pt-2 border-t border-[var(--md-outline)] space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold">
                            Paste response from {pasteTarget.link.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPasteTarget(null)}
                            className="text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          value={pastedReply}
                          onChange={(e) => setPastedReply(e.target.value)}
                          placeholder={`Paste ${pasteTarget.link.name}'s answer here to include it in the Master Report...`}
                          className="w-full px-3.5 py-2 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={!pastedReply.trim()}
                            onClick={async () => {
                              await onAddExternalReply(
                                turn.id,
                                pasteTarget.link.id,
                                pasteTarget.link.name,
                                pastedReply.trim()
                              );
                              setPasteTarget(null);
                              setPastedReply('');
                            }}
                            className="px-4 py-1.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            Save to Comparison
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Synthesize Master Report Action */}
                {turn.aiMsgs.length >= 2 && !turn.reportMsg && isOnline && (
                  <div className="flex justify-start">
                    <button
                      onClick={() => onGenerateMasterReport(turn.id)}
                      disabled={summarizing}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 cursor-pointer"
                    >
                      {summarizing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileText className="w-3.5 h-3.5" />
                      )}
                      {summarizing ? 'Synthesizing Master Report...' : 'Generate Master Report'}
                    </button>
                  </div>
                )}

                {/* Master Report Card */}
                {turn.reportMsg && turn.reportMsg.parsedReport && (
                  <div className="rounded-3xl border border-[var(--md-outline)] bg-[var(--md-surface)] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--md-outline)]">
                      <div>
                        <p className="text-xs font-medium text-[var(--md-primary)]">
                          Master Report · Synthesized by {turn.reportMsg.engineName}
                        </p>
                        <h3 className="font-display text-base font-bold mt-0.5">
                          Best Answer: {turn.reportMsg.parsedReport.bestEngine}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => speakText(turn.reportMsg!.parsedReport!.masterVerdict)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--md-outline)] text-xs font-medium hover:bg-[var(--md-surface-tonal)] cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Listen
                        </button>
                        <button
                          onClick={() =>
                            downloadReportMarkdown(
                              activeConv?.title || 'aura-report',
                              turn.reportMsg!.parsedReport!
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--md-outline)] text-xs font-medium hover:bg-[var(--md-surface-tonal)] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export .md
                        </button>
                        {workspace.privacyDirectoryOptIn && (
                          <button
                            onClick={async () => {
                              await onShareMasterReport(
                                activeConv?.title || 'Shared Master Report',
                                turn.reportMsg!.parsedReport!
                              );
                              setSharedTurnId(turn.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-medium cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            {sharedTurnId === turn.id ? 'Shared' : 'Share Insight'}
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {turn.reportMsg.parsedReport.masterVerdict}
                    </p>

                    <div className="grid md:grid-cols-3 gap-4 pt-2">
                      <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-3.5">
                        <h4 className="text-xs font-semibold mb-2">Consensus</h4>
                        <ul className="space-y-1.5 text-xs text-[var(--md-on-surface-muted)]">
                          {turn.reportMsg.parsedReport.consensusPoints.map((pt, i) => (
                            <li key={i}>• {pt}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-3.5">
                        <h4 className="text-xs font-semibold mb-2">Key Differences</h4>
                        <ul className="space-y-1.5 text-xs text-[var(--md-on-surface-muted)]">
                          {turn.reportMsg.parsedReport.keyDifferences.map((diff, i) => (
                            <li key={i}>• {diff}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-3.5">
                        <h4 className="text-xs font-semibold mb-2">Next Steps</h4>
                        <ul className="space-y-1.5 text-xs text-[var(--md-on-surface-muted)]">
                          {turn.reportMsg.parsedReport.actionSteps.map((step, i) => (
                            <li key={i}>
                              {i + 1}. {step}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 border-t border-[var(--md-outline)] bg-[var(--md-surface-container)] space-y-2"
        >
          {screenError && (
            <div className="text-xs text-amber-600 dark:text-amber-400 px-2">{screenError}</div>
          )}
          {attachment && (
            <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs">
              <span className="truncate">Attached: {attachment.name}</span>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="p-0.5 hover:opacity-75 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileChange}
              className="hidden"
              accept="image/*,.txt,.md,.json,.csv,.pdf"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Attach device file or image"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[var(--md-surface-tonal)] flex items-center justify-center text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)] cursor-pointer shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCaptureScreen}
              title="Capture screen activity for context"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[var(--md-surface-tonal)] flex items-center justify-center text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)] cursor-pointer shrink-0"
            >
              <Monitor className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onTriggerVoiceOnce((text) => setPrompt((p) => (p ? `${p} ${text}` : text)))}
              title="Dictate prompt"
              className="min-h-[44px] min-w-[44px] rounded-2xl bg-[var(--md-surface-tonal)] flex items-center justify-center text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)] cursor-pointer shrink-0"
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!workspaceToken) {
                  onOpenToolsTab();
                } else {
                  onToggleGoogleTools();
                }
              }}
              title={
                workspaceToken
                  ? 'Toggle live Google Workspace tools for this prompt'
                  : 'Connect Google Workspace tools'
              }
              className={`min-h-[44px] px-3 rounded-2xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap ${
                workspaceToken && useGoogleTools
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                  : 'bg-[var(--md-surface-tonal)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {workspaceToken
                  ? useGoogleTools
                    ? 'Google Tools On'
                    : 'Google Tools Off'
                  : 'Connect Google Tools'}
              </span>
            </button>

            <textarea
              rows={1}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder={
                isOnline
                  ? `Ask ${activeParticipants.length} AI${activeParticipants.length > 1 ? 's' : ''} (${workspace.preferredLanguage})...`
                  : 'Offline mode: Save a local encrypted note to sync later...'
              }
              className="flex-1 min-h-[44px] max-h-32 py-3 px-4 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
            />

            <button
              type="submit"
              disabled={sending || (!prompt.trim() && !attachment)}
              className="min-h-[44px] px-5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50 cursor-pointer shrink-0"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="hidden sm:inline">{isOnline ? 'Send' : 'Save Offline'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Connect Custom AI Modal */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6">
            <h3 className="font-display text-lg font-bold mb-1">Connect Custom AI Persona</h3>
            <p className="text-xs text-[var(--md-on-surface-muted)] mb-4">
              Add a specialized assistant directly to your council with zero API keys required.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Assistant Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Medical Literature Reviewer"
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Role & Expertise Directive</label>
                <textarea
                  rows={3}
                  value={customDirective}
                  onChange={(e) => setCustomDirective(e.target.value)}
                  placeholder="Describe how this connected AI should analyze questions..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setShowCustomModal(false)}
                className="px-4 py-2 rounded-full text-xs font-medium hover:bg-[var(--md-surface-tonal)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!customName.trim()) return;
                  onAddCustomAssistant(customName.trim(), customDirective.trim());
                  setCustomName('');
                  setCustomDirective('');
                  setShowCustomModal(false);
                }}
                className="px-5 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer"
              >
                Connect to Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
