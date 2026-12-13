import type { MasterReportData } from '../shared/aiEngines';

export type ThemeSeed = 'sage' | 'cobalt' | 'terracotta' | 'violet' | 'graphite';

export type AppTab =
  | 'chat'
  | 'connect'
  | 'tools'
  | 'games'
  | 'vision'
  | 'translate'
  | 'devices'
  | 'privacy';

export type GoogleServiceId =
  | 'calendar'
  | 'gmail'
  | 'drive'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'forms'
  | 'tasks'
  | 'contacts'
  | 'meet'
  | 'classroom';

export interface PendingWorkspaceAction {
  id: string;
  service: GoogleServiceId;
  action: string;
  title: string;
  summary: string;
  params: Record<string, unknown>;
}

export interface ConnectedAiLink {
  id: string;
  name: string;
  url: string;
  specialty: string;
  enabledInCouncil: boolean;
  readUrlContext: boolean;
}

export interface UserWorkspace {
  ownerId: string;
  themeSeed: ThemeSeed;
  darkMode: boolean;
  vaultHash?: string;
  vaultSalt?: string;
  e2eeEnabled: boolean;
  connectedAiIds: string[];
  defaultSummarizerId: string;
  preferredLanguage: string;
  privacyCamera: boolean;
  privacyMic: boolean;
  privacyScreenContext: boolean;
  privacyDirectoryOptIn: boolean;
  voiceAlwaysActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomAssistant {
  id: string;
  name: string;
  directive: string;
}

export interface Conversation {
  id: string;
  ownerId: string;
  title: string;
  mode: 'single' | 'group';
  participantIds: string[];
  summarizerId: string;
  isEncrypted: boolean;
  masterReport?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  ownerId: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'summarizer';
  engineId: string;
  engineName: string;
  content: string;
  decryptedContent?: string;
  isEncrypted: boolean;
  turnGroupId?: string;
  language?: string;
  createdAt?: unknown;
  parsedReport?: MasterReportData;
}

export interface SmartDevice {
  id: string;
  ownerId: string;
  name: string;
  category: 'light' | 'climate' | 'security' | 'media' | 'device_setting';
  state: 'on' | 'off' | 'active' | 'locked' | 'unlocked' | 'standby';
  value: number;
  unit: string;
  room: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkflowRoutine {
  id: string;
  ownerId: string;
  name: string;
  triggerPhrase: string;
  steps: string[];
  enabled: boolean;
  runCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SharedInsight {
  id: string;
  ownerId: string;
  authorName: string;
  title: string;
  summary: string;
  bestEngine: string;
  isPublic: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}
