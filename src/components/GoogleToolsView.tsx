import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Mail,
  HardDrive,
  FileText,
  Table,
  Presentation,
  ClipboardList,
  CheckSquare,
  Users,
  Video,
  GraduationCap,
  RefreshCw,
  ExternalLink,
  Trash2,
  Send,
  Plus,
  Check,
  Sparkles,
  Loader2,
  Search,
  Globe,
  BookOpen,
  Network,
  Languages,
  Pin,
  Bot,
  X,
} from 'lucide-react';
import {
  ECOSYSTEM_CATEGORIES,
  GOOGLE_ECOSYSTEM_SERVICES,
  type GoogleEcosystemCategory,
  type GoogleEcosystemService,
} from '../shared/googleEcosystem';
import type { ConnectedAiLink, GoogleServiceId, PendingWorkspaceAction } from '../types/workspace';

type ActiveToolId =
  | GoogleServiceId
  | 'google_search'
  | 'google_books'
  | 'google_public_dns';

interface GoogleToolsViewProps {
  workspaceToken: string | null;
  connectedLinks: ConnectedAiLink[];
  onConnectWorkspace: () => Promise<void>;
  onExecuteRead: (action: string, params?: Record<string, unknown>) => Promise<unknown>;
  onRequestMutation: (pending: PendingWorkspaceAction) => void;
  onSendContextToCouncil: (promptText: string) => Promise<void>;
  onTogglePinService: (service: GoogleEcosystemService) => void;
  onOpenTranslateTab: () => void;
}

const LIVE_TOOLS: Array<{
  id: ActiveToolId;
  label: string;
  icon: React.FC<{ className?: string }>;
  summary: string;
  requiresAuth: boolean;
}> = [
  { id: 'calendar', label: 'Calendar', icon: Calendar, summary: 'Events & scheduling', requiresAuth: true },
  { id: 'gmail', label: 'Gmail', icon: Mail, summary: 'Inbox & email', requiresAuth: true },
  { id: 'drive', label: 'Drive', icon: HardDrive, summary: 'Cloud files', requiresAuth: true },
  { id: 'docs', label: 'Docs', icon: FileText, summary: 'Documents', requiresAuth: true },
  { id: 'sheets', label: 'Sheets', icon: Table, summary: 'Spreadsheets', requiresAuth: true },
  { id: 'slides', label: 'Slides', icon: Presentation, summary: 'Presentations', requiresAuth: true },
  { id: 'forms', label: 'Forms', icon: ClipboardList, summary: 'Forms & responses', requiresAuth: true },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare, summary: 'Task lists', requiresAuth: true },
  { id: 'contacts', label: 'Contacts', icon: Users, summary: 'People directory', requiresAuth: true },
  { id: 'meet', label: 'Meet', icon: Video, summary: 'Meeting rooms', requiresAuth: true },
  { id: 'classroom', label: 'Classroom', icon: GraduationCap, summary: 'Courses & work', requiresAuth: true },
  { id: 'google_search', label: 'Google Search', icon: Globe, summary: 'Live web grounding', requiresAuth: false },
  { id: 'google_books', label: 'Google Books', icon: BookOpen, summary: 'Live book catalog', requiresAuth: false },
  { id: 'google_public_dns', label: 'Public DNS', icon: Network, summary: 'Live dns.google', requiresAuth: false },
];

export const GoogleToolsView: React.FC<GoogleToolsViewProps> = ({
  workspaceToken,
  connectedLinks,
  onConnectWorkspace,
  onExecuteRead,
  onRequestMutation,
  onSendContextToCouncil,
  onTogglePinService,
  onOpenTranslateTab,
}) => {
  const [activeService, setActiveService] = useState<ActiveToolId>('calendar');
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultData, setResultData] = useState<Record<string, unknown> | null>(null);

  // Inputs across tools
  const [searchQuery, setSearchQuery] = useState('');
  const [targetIdInput, setTargetIdInput] = useState('');
  const [dnsRecordType, setDnsRecordType] = useState('A');

  // Mutation form states
  const [eventTitle, setEventTitle] = useState('');
  const [eventStart, setEventStart] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.toISOString().slice(0, 16);
  });
  const [eventEnd, setEventEnd] = useState(() => {
    const d = new Date(Date.now() + 7200_000);
    return d.toISOString().slice(0, 16);
  });

  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [docBody, setDocBody] = useState('');
  const [sheetRow, setSheetRow] = useState('');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');

  const [contactGiven, setContactGiven] = useState('');
  const [contactFamily, setContactFamily] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  // Complete 186 Google Services Ecosystem filter & Co-Pilot state
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogQueryParam, setCatalogQueryParam] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | GoogleEcosystemCategory>('all');
  const [copilotService, setCopilotService] = useState<GoogleEcosystemService | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResult, setCopilotResult] = useState<{
    answer: string;
    sources: Array<{ uri: string; title: string }>;
  } | null>(null);

  const filteredEcosystem = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return GOOGLE_ECOSYSTEM_SERVICES.filter((svc) => {
      const catOk = selectedCategory === 'all' || svc.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        svc.name.toLowerCase().includes(q) ||
        svc.summary.toLowerCase().includes(q) ||
        svc.category.toLowerCase().includes(q)
      );
    });
  }, [catalogSearch, selectedCategory]);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      await onConnectWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Google services.');
    } finally {
      setConnecting(false);
    }
  };

  const runRead = async (action: string, params: Record<string, unknown> = {}) => {
    setLoading(true);
    setError(null);
    try {
      const res = (await onExecuteRead(action, params)) as Record<string, unknown>;
      setResultData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google service request failed.');
    } finally {
      setLoading(false);
    }
  };

  const runPublicTool = async (
    toolId: 'google_search' | 'google_books' | 'google_public_dns',
    queryText: string,
    extra: Record<string, unknown> = {}
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/google/public-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolId, query: queryText, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Google tool request failed.');
      setResultData(json.data as Record<string, unknown>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google tool request failed.');
    } finally {
      setLoading(false);
    }
  };

  const runServiceCopilot = async (svc: GoogleEcosystemService) => {
    setCopilotService(svc);
    setCopilotLoading(true);
    setCopilotResult(null);
    setError(null);
    try {
      const res = await fetch('/api/google/public-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toolId: 'service_copilot',
          serviceName: svc.name,
          serviceUrl: svc.url,
          query: catalogQueryParam.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || `Failed to inspect ${svc.name}.`);
      setCopilotResult(
        json.data as { answer: string; sources: Array<{ uri: string; title: string }> }
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Service Co-Pilot failed.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const queueMutation = (
    service: GoogleServiceId,
    action: string,
    title: string,
    summary: string,
    params: Record<string, unknown>
  ) => {
    onRequestMutation({
      id: `ui_${Date.now()}`,
      service,
      action,
      title,
      summary,
      params,
    });
  };

  const openDriveItemInTool = (file: { id?: string; mimeType?: string; name?: string }) => {
    const id = file.id || '';
    const mime = file.mimeType || '';
    setTargetIdInput(id);
    if (mime.includes('document')) {
      setActiveService('docs');
      runRead('docs_read_document', { documentId: id });
    } else if (mime.includes('spreadsheet')) {
      setActiveService('sheets');
      runRead('sheets_read_spreadsheet', { spreadsheetId: id });
    } else if (mime.includes('presentation')) {
      setActiveService('slides');
      runRead('slides_read_presentation', { presentationId: id });
    } else if (mime.includes('form')) {
      setActiveService('forms');
      runRead('forms_get_form', { formId: id });
    }
  };

  const GoogleGIcon = () => (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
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
  );

  return (
    <div className="space-y-6">
      {/* Authorization & Overview Card */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="font-display text-lg font-bold">
            Complete Google Ecosystem ({GOOGLE_ECOSYSTEM_SERVICES.length} Services)
          </h2>
          <p className="text-xs text-[var(--md-on-surface-muted)] mt-1 leading-relaxed">
            Run live tools across Workspace, Search, Books, Public DNS, and Translate inside Aura—or search, launch, pin to AI Council, and ask the AI Co-Pilot across every Google Cloud, AI, Android, Maps, Media, and Developer service.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenTranslateTab}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[var(--md-outline)] text-xs font-semibold hover:bg-[var(--md-surface-tonal)] cursor-pointer whitespace-nowrap"
          >
            <Languages className="w-3.5 h-3.5" />
            100+ Translate
          </button>
          <button
            onClick={handleConnect}
            disabled={connecting}
            className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white text-slate-900 border border-slate-300 shadow-sm text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <GoogleGIcon />
            {connecting
              ? 'Connecting...'
              : workspaceToken
              ? 'Refresh Google Access'
              : 'Connect Google Services'}
          </button>
        </div>
      </div>

      {!workspaceToken && (
        <div className="rounded-3xl border border-amber-500/30 bg-amber-500/10 px-5 py-3.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
          Public tools (<strong>Google Search, Google Books, Public DNS, Translate, and the {GOOGLE_ECOSYSTEM_SERVICES.length}-Service Launcher</strong>) work immediately. Click <strong>Connect Google Services</strong> above to authorize your personal Google Workspace session for Calendar, Gmail, Drive, Docs, Sheets, Slides, Forms, Tasks, Contacts, Meet, and Classroom.
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* 14 Live In-App Executable Tool Selectors */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {LIVE_TOOLS.map((svc) => {
          const Icon = svc.icon;
          const active = activeService === svc.id;
          return (
            <button
              key={svc.id}
              onClick={() => {
                setActiveService(svc.id);
                setResultData(null);
                setError(null);
              }}
              className={`rounded-2xl p-3 text-left border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] border-transparent'
                  : 'bg-[var(--md-surface-container)] border-[var(--md-outline)] hover:bg-[var(--md-surface-tonal)]'
              }`}
            >
              <Icon className="w-4 h-4 mb-1.5" />
              <p className="text-xs font-semibold truncate">{svc.label}</p>
              <p className="text-[11px] opacity-75 truncate mt-0.5">{svc.summary}</p>
            </button>
          );
        })}
      </div>

      {/* Active Live Tool Workbench */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-5">
        {/* Calendar */}
        {activeService === 'calendar' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter upcoming events (optional)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || loading}
                onClick={() => runRead('calendar_list_events', { query: searchQuery, maxResults: 12 })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Load Events
              </button>
            </div>

            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 space-y-3">
              <h3 className="text-xs font-semibold">Schedule Calendar Event (Confirm Before Saving)</h3>
              <div className="grid sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="Event title"
                  className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <input
                  type="datetime-local"
                  value={eventStart}
                  onChange={(e) => setEventStart(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <input
                  type="datetime-local"
                  value={eventEnd}
                  onChange={(e) => setEventEnd(e.target.value)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
              </div>
              <button
                disabled={!workspaceToken || !eventTitle.trim()}
                onClick={() =>
                  queueMutation(
                    'calendar',
                    'calendar_create_event',
                    'Create Google Calendar Event',
                    `Schedule "${eventTitle.trim()}" from ${new Date(eventStart).toLocaleString()} to ${new Date(eventEnd).toLocaleString()}`,
                    {
                      summary: eventTitle.trim(),
                      startIso: new Date(eventStart).toISOString(),
                      endIso: new Date(eventEnd).toISOString(),
                    }
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Review & Create Event
              </button>
            </div>

            {Array.isArray(resultData?.events) && (
              <div className="space-y-2">
                {(resultData.events as Array<Record<string, string>>).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-[var(--md-outline)] p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{ev.summary}</p>
                      <p className="text-xs text-[var(--md-on-surface-muted)]">
                        {ev.start ? new Date(ev.start).toLocaleString() : 'All day'}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-xl hover:bg-[var(--md-surface-tonal)]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        onClick={() =>
                          queueMutation(
                            'calendar',
                            'calendar_delete_event',
                            'Delete Calendar Event',
                            `Permanently remove "${ev.summary}" from your Google Calendar?`,
                            { eventId: ev.id, summary: ev.summary }
                          )
                        }
                        className="p-2 rounded-xl text-red-500 hover:bg-red-500/10 cursor-pointer"
                        title="Delete event"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Gmail */}
        {activeService === 'gmail' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Gmail (e.g., is:unread, from:google.com)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || loading}
                onClick={() => runRead('gmail_list_messages', { query: searchQuery, maxResults: 10 })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Read Inbox
              </button>
            </div>

            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 space-y-3">
              <h3 className="text-xs font-semibold">Compose & Send Email (Confirm Before Sending)</h3>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="Recipient email"
                  className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
              </div>
              <textarea
                rows={3}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Write message body..."
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || !emailTo.trim() || !emailSubject.trim()}
                onClick={() =>
                  queueMutation(
                    'gmail',
                    'gmail_send_email',
                    'Send Gmail Message',
                    `Send email to ${emailTo.trim()} with subject "${emailSubject.trim()}"?`,
                    { to: emailTo.trim(), subject: emailSubject.trim(), body: emailBody }
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Review & Send
              </button>
            </div>

            {Array.isArray(resultData?.messages) && (
              <div className="space-y-2">
                {(resultData.messages as Array<{ id: string; subject: string; from: string; snippet: string; unread: boolean }>).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[var(--md-outline)] p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {m.unread ? '● ' : ''}
                        {m.subject}
                      </p>
                      <p className="text-xs text-[var(--md-on-surface-muted)] truncate">{m.from}</p>
                      <p className="text-xs text-[var(--md-on-surface-muted)] mt-1 line-clamp-2">
                        {m.snippet}
                      </p>
                    </div>
                    <button
                      onClick={() =>
                        queueMutation(
                          'gmail',
                          'gmail_trash_message',
                          'Move Email to Trash',
                          `Move "${m.subject}" from ${m.from} to Gmail Trash?`,
                          { messageId: m.id, subject: m.subject }
                        )
                      }
                      className="p-2 rounded-xl text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                      title="Move to trash"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Drive */}
        {activeService === 'drive' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Drive files, Docs, Sheets, Slides, Forms..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || loading}
                onClick={() => runRead('drive_search_files', { query: searchQuery, pageSize: 15 })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Search Drive
              </button>
            </div>

            {Array.isArray(resultData?.files) && (
              <div className="grid md:grid-cols-2 gap-3">
                {(resultData.files as Array<{ id: string; name: string; mimeType: string; webViewLink?: string }>).map((f) => {
                  const canInspectInApp =
                    f.mimeType?.includes('document') ||
                    f.mimeType?.includes('spreadsheet') ||
                    f.mimeType?.includes('presentation') ||
                    f.mimeType?.includes('form');
                  return (
                    <div
                      key={f.id}
                      className="rounded-2xl border border-[var(--md-outline)] p-3.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{f.name}</p>
                        <p className="text-[11px] text-[var(--md-on-surface-muted)] truncate font-mono">
                          {f.id}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {canInspectInApp && (
                          <button
                            onClick={() => openDriveItemInTool(f)}
                            className="px-3 py-1.5 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer"
                          >
                            Read
                          </button>
                        )}
                        {f.webViewLink && (
                          <a
                            href={f.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-xl hover:bg-[var(--md-surface-tonal)]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() =>
                            queueMutation(
                              'drive',
                              'drive_trash_file',
                              'Move Drive File to Trash',
                              `Move "${f.name}" to Google Drive Trash?`,
                              { fileId: f.id, fileName: f.name }
                            )
                          }
                          className="p-2 rounded-xl text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Docs */}
        {activeService === 'docs' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={targetIdInput}
                onChange={(e) => setTargetIdInput(e.target.value)}
                placeholder="Paste Google Doc ID (or pick from Drive)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-mono"
              />
              <button
                disabled={!workspaceToken || loading || !targetIdInput.trim()}
                onClick={() => runRead('docs_read_document', { documentId: targetIdInput.trim() })}
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Read Doc
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 space-y-2.5">
                <h3 className="text-xs font-semibold">Create New Google Doc</h3>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Document title"
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <textarea
                  rows={2}
                  value={docBody}
                  onChange={(e) => setDocBody(e.target.value)}
                  placeholder="Initial text..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <button
                  disabled={!workspaceToken || !newTitle.trim()}
                  onClick={() =>
                    queueMutation(
                      'docs',
                      'docs_create_document',
                      'Create Google Doc',
                      `Create a new Google Doc titled "${newTitle.trim()}"?`,
                      { title: newTitle.trim(), initialText: docBody }
                    )
                  }
                  className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Create Doc
                </button>
              </div>

              <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 space-y-2.5">
                <h3 className="text-xs font-semibold">Append Text to Existing Doc</h3>
                <textarea
                  rows={3}
                  value={docBody}
                  onChange={(e) => setDocBody(e.target.value)}
                  placeholder="Text to append to Document ID above..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <button
                  disabled={!workspaceToken || !targetIdInput.trim() || !docBody.trim()}
                  onClick={() =>
                    queueMutation(
                      'docs',
                      'docs_append_text',
                      'Append Text to Google Doc',
                      `Append text to Google Doc ${targetIdInput.trim()}?`,
                      { documentId: targetIdInput.trim(), text: docBody }
                    )
                  }
                  className="px-4 py-2 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Append to Doc
                </button>
              </div>
            </div>

            {typeof resultData?.text === 'string' && (
              <div className="rounded-2xl border border-[var(--md-outline)] p-4 space-y-2">
                <h4 className="text-sm font-bold">{String(resultData.title || 'Google Doc')}</h4>
                <pre className="text-xs whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                  {resultData.text}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Sheets */}
        {activeService === 'sheets' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={targetIdInput}
                onChange={(e) => setTargetIdInput(e.target.value)}
                placeholder="Paste Spreadsheet ID (or pick from Drive)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-mono"
              />
              <button
                disabled={!workspaceToken || loading || !targetIdInput.trim()}
                onClick={() => runRead('sheets_read_spreadsheet', { spreadsheetId: targetIdInput.trim() })}
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Read Sheet
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 space-y-2.5">
                <h3 className="text-xs font-semibold">Create New Google Sheet</h3>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Spreadsheet title"
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <button
                  disabled={!workspaceToken || !newTitle.trim()}
                  onClick={() =>
                    queueMutation(
                      'sheets',
                      'sheets_create_spreadsheet',
                      'Create Google Sheet',
                      `Create new Google Sheet "${newTitle.trim()}"?`,
                      { title: newTitle.trim() }
                    )
                  }
                  className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Create Sheet
                </button>
              </div>

              <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 space-y-2.5">
                <h3 className="text-xs font-semibold">Append Comma-Separated Row</h3>
                <input
                  type="text"
                  value={sheetRow}
                  onChange={(e) => setSheetRow(e.target.value)}
                  placeholder="e.g., Task 1, In Progress, 2026-12-14"
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
                />
                <button
                  disabled={!workspaceToken || !targetIdInput.trim() || !sheetRow.trim()}
                  onClick={() =>
                    queueMutation(
                      'sheets',
                      'sheets_append_rows',
                      'Append Row to Google Sheet',
                      `Append row [${sheetRow}] to Spreadsheet ${targetIdInput.trim()}?`,
                      {
                        spreadsheetId: targetIdInput.trim(),
                        rows: [sheetRow.split(',').map((c) => c.trim())],
                      }
                    )
                  }
                  className="px-4 py-2 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Append Row
                </button>
              </div>
            </div>

            {Array.isArray(resultData?.values) && (
              <div className="rounded-2xl border border-[var(--md-outline)] p-4 overflow-x-auto">
                <p className="text-xs font-semibold mb-2">
                  {String(resultData.title || '')} · Range: {String(resultData.range || '')}
                </p>
                <table className="w-full text-xs border-collapse">
                  <tbody>
                    {(resultData.values as string[][]).slice(0, 15).map((row, ri) => (
                      <tr key={ri} className="border-b border-[var(--md-outline)]">
                        {row.map((cell, ci) => (
                          <td key={ci} className="py-1.5 px-2 whitespace-nowrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Slides */}
        {activeService === 'slides' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={targetIdInput}
                onChange={(e) => setTargetIdInput(e.target.value)}
                placeholder="Paste Presentation ID (or pick from Drive)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-mono"
              />
              <button
                disabled={!workspaceToken || loading || !targetIdInput.trim()}
                onClick={() => runRead('slides_read_presentation', { presentationId: targetIdInput.trim() })}
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Read Deck
              </button>
            </div>
            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New Google Slides presentation title..."
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || !newTitle.trim()}
                onClick={() =>
                  queueMutation(
                    'slides',
                    'slides_create_presentation',
                    'Create Google Slides Deck',
                    `Create new Google Slides presentation "${newTitle.trim()}"?`,
                    { title: newTitle.trim() }
                  )
                }
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Create Deck
              </button>
            </div>

            {Array.isArray(resultData?.slides) && (
              <div className="space-y-2">
                {(resultData.slides as Array<{ slideNumber: number; text: string }>).map((s) => (
                  <div key={s.slideNumber} className="rounded-2xl border border-[var(--md-outline)] p-3 text-xs">
                    <span className="font-semibold">Slide {s.slideNumber}:</span> {s.text || '(Visual slide)'}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Forms */}
        {activeService === 'forms' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={targetIdInput}
                onChange={(e) => setTargetIdInput(e.target.value)}
                placeholder="Paste Google Form ID (or pick from Drive)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-mono"
              />
              <button
                disabled={!workspaceToken || loading || !targetIdInput.trim()}
                onClick={() => runRead('forms_get_form', { formId: targetIdInput.trim() })}
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Inspect Form
              </button>
            </div>
            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="New Google Form title..."
                className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || !newTitle.trim()}
                onClick={() =>
                  queueMutation(
                    'forms',
                    'forms_create_form',
                    'Create Google Form',
                    `Create new Google Form "${newTitle.trim()}"?`,
                    { title: newTitle.trim() }
                  )
                }
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Create Form
              </button>
            </div>

            {Array.isArray(resultData?.questions) && (
              <div className="rounded-2xl border border-[var(--md-outline)] p-4 space-y-2 text-xs">
                <p className="font-bold text-sm">
                  {String(resultData.title || '')} ({String(resultData.responseCount || 0)} responses)
                </p>
                {(resultData.questions as string[]).map((q, i) => (
                  <p key={i} className="text-[var(--md-on-surface-muted)]">
                    {i + 1}. {q}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tasks */}
        {activeService === 'tasks' && (
          <div className="space-y-4">
            <button
              disabled={!workspaceToken || loading}
              onClick={() => runRead('tasks_list_items', { showCompleted: false })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Load Google Tasks
            </button>

            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 grid sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="New task title"
                className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <input
                type="text"
                value={taskNotes}
                onChange={(e) => setTaskNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="px-3.5 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || !taskTitle.trim()}
                onClick={() =>
                  queueMutation(
                    'tasks',
                    'tasks_create_task',
                    'Create Google Task',
                    `Add "${taskTitle.trim()}" to your Google Tasks?`,
                    { title: taskTitle.trim(), notes: taskNotes.trim() }
                  )
                }
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Add Task
              </button>
            </div>

            {Array.isArray(resultData?.tasks) && (
              <div className="space-y-2">
                {(resultData.tasks as Array<{ id: string; title: string; notes: string; status: string }>).map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[var(--md-outline)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">{t.title}</p>
                      {t.notes && <p className="text-xs text-[var(--md-on-surface-muted)]">{t.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          queueMutation(
                            'tasks',
                            'tasks_complete_task',
                            'Complete Google Task',
                            `Mark "${t.title}" as completed?`,
                            { taskId: t.id, title: t.title }
                          )
                        }
                        className="p-2 rounded-xl text-[var(--md-primary)] hover:bg-[var(--md-surface-tonal)] cursor-pointer"
                        title="Complete task"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          queueMutation(
                            'tasks',
                            'tasks_delete_task',
                            'Delete Google Task',
                            `Delete task "${t.title}"?`,
                            { taskId: t.id, title: t.title }
                          )
                        }
                        className="p-2 rounded-xl text-red-500 hover:bg-red-500/10 cursor-pointer"
                        title="Delete task"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Contacts */}
        {activeService === 'contacts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contacts by name or email (leave blank for recent)..."
                className="flex-1 min-w-[220px] px-4 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || loading}
                onClick={() => runRead('contacts_search', { query: searchQuery })}
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Search Contacts
              </button>
            </div>

            <div className="rounded-2xl bg-[var(--md-surface-tonal)] p-4 grid sm:grid-cols-5 gap-2">
              <input
                type="text"
                value={contactGiven}
                onChange={(e) => setContactGiven(e.target.value)}
                placeholder="First name"
                className="px-3 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <input
                type="text"
                value={contactFamily}
                onChange={(e) => setContactFamily(e.target.value)}
                placeholder="Last name"
                className="px-3 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Email"
                className="px-3 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Phone"
                className="px-3 py-2 rounded-xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={!workspaceToken || !contactGiven.trim()}
                onClick={() =>
                  queueMutation(
                    'contacts',
                    'contacts_create_contact',
                    'Create Google Contact',
                    `Add ${contactGiven.trim()} ${contactFamily.trim()} to Google Contacts?`,
                    {
                      givenName: contactGiven.trim(),
                      familyName: contactFamily.trim(),
                      email: contactEmail.trim(),
                      phone: contactPhone.trim(),
                    }
                  )
                }
                className="px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Add Contact
              </button>
            </div>

            {Array.isArray(resultData?.contacts) && (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {(resultData.contacts as Array<{ resourceName: string; name: string; email: string; phone: string }>).map((c, idx) => (
                  <div key={c.resourceName || idx} className="rounded-2xl border border-[var(--md-outline)] p-3 text-xs">
                    <p className="font-semibold text-sm">{c.name}</p>
                    <p className="text-[var(--md-on-surface-muted)]">
                      {[c.email, c.phone].filter(Boolean).join(' · ') || 'No email/phone listed'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Meet */}
        {activeService === 'meet' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                disabled={!workspaceToken}
                onClick={() =>
                  queueMutation(
                    'meet',
                    'meet_create_space',
                    'Create Google Meet Space',
                    'Create an instant Google Meet room link in your Google account?',
                    { label: 'Aura Instant Meeting' }
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Video className="w-3.5 h-3.5" />
                Create Instant Meet Link
              </button>
              <button
                disabled={!workspaceToken || loading}
                onClick={() => runRead('meet_list_recent_conferences', { pageSize: 10 })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--md-outline)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Load Recent Conferences
              </button>
            </div>

            {Array.isArray(resultData?.conferences) && (
              <div className="space-y-2">
                {(resultData.conferences as Array<{ name: string; startTime?: string }>).map((c) => (
                  <div key={c.name} className="rounded-2xl border border-[var(--md-outline)] p-3 text-xs">
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-[var(--md-on-surface-muted)]">
                      {c.startTime ? new Date(c.startTime).toLocaleString() : 'Recorded conference'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Classroom */}
        {activeService === 'classroom' && (
          <div className="space-y-4">
            <button
              disabled={!workspaceToken || loading}
              onClick={() => runRead('classroom_list_courses', { pageSize: 12 })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Load Active Courses
            </button>

            {Array.isArray(resultData?.courses) && (
              <div className="grid md:grid-cols-2 gap-3">
                {(resultData.courses as Array<{ id: string; name: string; section: string; link: string; courseworkCount: number; latestAnnouncement: string }>).map((course) => (
                  <div key={course.id} className="rounded-2xl border border-[var(--md-outline)] p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold">{course.name}</p>
                      {course.link && (
                        <a href={course.link} target="_blank" rel="noopener noreferrer" className="text-[var(--md-primary)]">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-[var(--md-on-surface-muted)]">
                      {course.section || 'Active'} · {course.courseworkCount} recent coursework item(s)
                    </p>
                    {course.latestAnnouncement && (
                      <p className="text-xs text-[var(--md-on-surface)] pt-1 line-clamp-2">
                        {course.latestAnnouncement}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Google Search Grounding (Live Public Tool) */}
        {activeService === 'google_search' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask Google Search anything live (news, prices, docs, sports, research)..."
                className="flex-1 min-w-[220px] px-4 py-2.5 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={loading || !searchQuery.trim()}
                onClick={() => runPublicTool('google_search', searchQuery)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Search Live Web
              </button>
            </div>

            {typeof resultData?.answer === 'string' && (
              <div className="rounded-2xl border border-[var(--md-outline)] p-4 space-y-3">
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{resultData.answer}</p>
                {Array.isArray(resultData.sources) && resultData.sources.length > 0 && (
                  <div className="pt-2 border-t border-[var(--md-outline)] flex flex-wrap gap-2">
                    {(resultData.sources as Array<{ uri: string; title: string }>).map((s, i) => (
                      <a
                        key={i}
                        href={s.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--md-surface-tonal)] text-xs text-[var(--md-primary)] hover:underline"
                      >
                        {s.title.slice(0, 38)}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Google Books (Live Public Tool) */}
        {activeService === 'google_books' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Google Books by title, author, subject, or ISBN..."
                className="flex-1 min-w-[220px] px-4 py-2.5 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
              />
              <button
                disabled={loading || !searchQuery.trim()}
                onClick={() => runPublicTool('google_books', searchQuery)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BookOpen className="w-3.5 h-3.5" />}
                Search Books
              </button>
            </div>

            {Array.isArray(resultData?.books) && (
              <div className="grid md:grid-cols-2 gap-3">
                {(resultData.books as Array<{ id: string; title: string; authors: string; publishedDate: string; description: string; infoLink: string }>).map((b) => (
                  <div key={b.id} className="rounded-2xl border border-[var(--md-outline)] p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{b.title}</p>
                      {b.infoLink && (
                        <a href={b.infoLink} target="_blank" rel="noopener noreferrer" className="text-[var(--md-primary)] shrink-0">
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    <p className="text-xs text-[var(--md-on-surface-muted)]">
                      {b.authors} {b.publishedDate ? `· ${b.publishedDate}` : ''}
                    </p>
                    {b.description && <p className="text-xs line-clamp-3">{b.description}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Google Public DNS (Live Public Tool) */}
        {activeService === 'google_public_dns' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter domain name (e.g., google.com, cloud.google.com)..."
                className="flex-1 min-w-[200px] px-4 py-2.5 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-mono"
              />
              <select
                value={dnsRecordType}
                onChange={(e) => setDnsRecordType(e.target.value)}
                className="px-3.5 py-2.5 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs font-semibold"
              >
                {['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <button
                disabled={loading || !searchQuery.trim()}
                onClick={() =>
                  runPublicTool('google_public_dns', searchQuery, { recordType: dnsRecordType })
                }
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Network className="w-3.5 h-3.5" />}
                Resolve DNS
              </button>
            </div>

            {Array.isArray(resultData?.Answer) && (
              <div className="rounded-2xl border border-[var(--md-outline)] p-4 space-y-2 text-xs font-mono">
                {(resultData.Answer as Array<{ name: string; TTL: number; data: string }>).map((ans, idx) => (
                  <div key={idx} className="flex flex-wrap justify-between gap-2 border-b border-[var(--md-outline)] pb-1.5 last:border-0">
                    <span>{ans.name}</span>
                    <span className="text-[var(--md-primary)]">{ans.data}</span>
                    <span className="text-[var(--md-on-surface-muted)]">TTL {ans.TTL}s</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {resultData && (
          <div className="pt-3 border-t border-[var(--md-outline)] flex justify-end">
            <button
              onClick={() =>
                onSendContextToCouncil(
                  `Analyze and help me act on this ${activeService.toUpperCase()} data:\n${JSON.stringify(
                    resultData,
                    null,
                    2
                  ).slice(0, 6000)}`
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Send to AI Council
            </button>
          </div>
        )}
      </div>

      {/* Complete 186 Google Services Directory + Co-Pilot */}
      <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              All {GOOGLE_ECOSYSTEM_SERVICES.length} Google Services & Tools Directory
            </h2>
            <p className="text-xs text-[var(--md-on-surface-muted)] mt-0.5">
              Search any Google product—Cloud, AI, Android, Maps, Media, Workspace, Developer, or Ads—launch with an optional query, pin to AI Council, or ask the AI Co-Pilot.
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--md-on-surface-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              placeholder={`Search all ${GOOGLE_ECOSYSTEM_SERVICES.length} services (e.g., BigQuery, Waymo, Veo, Fitbit, AlloyDB)...`}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
          </div>
          <input
            type="text"
            value={catalogQueryParam}
            onChange={(e) => setCatalogQueryParam(e.target.value)}
            placeholder="Optional task/query (e.g., 'quantum computing' for Scholar/Patents/YouTube or Co-Pilot)..."
            className="w-full px-4 py-2.5 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
          />
        </div>

        {/* Category Filter Bar */}
        <div className="flex flex-wrap gap-2">
          {ECOSYSTEM_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            const count =
              cat.id === 'all'
                ? GOOGLE_ECOSYSTEM_SERVICES.length
                : GOOGLE_ECOSYSTEM_SERVICES.filter((s) => s.category === cat.id).length;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                    : 'bg-[var(--md-surface-tonal)] text-[var(--md-on-surface-muted)] hover:text-[var(--md-on-surface)]'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        {/* Service Co-Pilot Response Panel */}
        {copilotService && (
          <div className="rounded-2xl border border-[var(--md-primary)]/40 bg-[var(--md-surface-tonal)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-[var(--md-primary)]" />
                <h3 className="text-sm font-bold">
                  AI Co-Pilot · {copilotService.name}
                </h3>
              </div>
              <button
                onClick={() => {
                  setCopilotService(null);
                  setCopilotResult(null);
                }}
                className="p-1 rounded-lg hover:bg-[var(--md-surface-container)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {copilotLoading ? (
              <div className="flex items-center gap-2 text-xs text-[var(--md-on-surface-muted)] py-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Grounding on {copilotService.name} with live Google Search...
              </div>
            ) : (
              copilotResult && (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed whitespace-pre-wrap">
                    {copilotResult.answer}
                  </p>
                  {copilotResult.sources.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {copilotResult.sources.map((src, i) => (
                        <a
                          key={i}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--md-surface-container)] text-[11px] text-[var(--md-primary)] hover:underline"
                        >
                          {src.title.slice(0, 32)}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}

        {/* Services Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredEcosystem.map((svc) => {
            const pinned = connectedLinks.some(
              (l) => l.url.toLowerCase() === svc.url.toLowerCase()
            );
            const launchHref =
              catalogQueryParam.trim() && svc.searchUrlTemplate
                ? svc.searchUrlTemplate.replace('{q}', encodeURIComponent(catalogQueryParam.trim()))
                : svc.url;

            return (
              <div
                key={svc.id}
                className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold truncate">{svc.name}</h3>
                    {(svc.workspaceToolId || svc.publicToolId) && (
                      <span className="text-[11px] font-semibold text-[var(--md-primary)] shrink-0">
                        In-App Tool
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--md-on-surface-muted)] mt-1 leading-relaxed">
                    {svc.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--md-outline)]">
                  <div className="flex items-center gap-1.5">
                    {svc.workspaceToolId && (
                      <button
                        onClick={() => {
                          setActiveService(svc.workspaceToolId!);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-[11px] font-semibold cursor-pointer"
                      >
                        Use Tool
                      </button>
                    )}
                    {svc.publicToolId === 'google_translate' && (
                      <button
                        onClick={onOpenTranslateTab}
                        className="px-2.5 py-1 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-[11px] font-semibold cursor-pointer"
                      >
                        Use Tool
                      </button>
                    )}
                    {(svc.publicToolId === 'google_search' ||
                      svc.publicToolId === 'google_books' ||
                      svc.publicToolId === 'google_public_dns') && (
                      <button
                        onClick={() => {
                          setActiveService(svc.publicToolId as ActiveToolId);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-[11px] font-semibold cursor-pointer"
                      >
                        Use Tool
                      </button>
                    )}
                    <button
                      onClick={() => runServiceCopilot(svc)}
                      title={`Ask AI Co-Pilot about ${svc.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--md-surface-container)] border border-[var(--md-outline)] text-[11px] font-medium hover:opacity-85 cursor-pointer"
                    >
                      <Bot className="w-3 h-3" />
                      Co-Pilot
                    </button>
                    <button
                      onClick={() => onTogglePinService(svc)}
                      title={pinned ? 'Unpin from AI Council' : 'Pin to AI Council'}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        pinned
                          ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)]'
                          : 'bg-[var(--md-surface-container)] border border-[var(--md-outline)]'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                      {pinned ? 'Pinned' : 'Pin'}
                    </button>
                  </div>

                  <a
                    href={launchHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-primary)] hover:underline whitespace-nowrap"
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
    </div>
  );
};
