import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  ScanEye,
  Languages,
  Cpu,
  ShieldCheck,
  Mic,
  MicOff,
  Lock,
  LogOut,
  Download,
  WifiOff,
  Sun,
  Moon,
  Link2,
  Wrench,
  Radio,
  Gamepad2,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  clearWorkspaceAccessToken,
  connectGoogleWorkspace,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  subscribeWorkspaceToken,
  testConnection,
} from './lib/firebase';
import {
  decryptText,
  encryptText,
  generateSalt,
  hashPasscode,
  isEncryptedPayload,
} from './lib/crypto';
import {
  clearOfflineQueue,
  enqueueOfflineAction,
  readOfflineCache,
  readOfflineQueue,
  writeOfflineCache,
} from './lib/offlineCache';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { AI_ENGINES, POPULAR_AI_CONNECTORS, type MasterReportData } from './shared/aiEngines';
import type {
  AppTab,
  ChatMessage,
  ConnectedAiLink,
  Conversation,
  CustomAssistant,
  PendingWorkspaceAction,
  SharedInsight,
  SmartDevice,
  UserWorkspace,
  WorkflowRoutine,
} from './types/workspace';
import { SignInScreen } from './components/SignInScreen';
import { VaultGate } from './components/VaultGate';
import { ChatCouncilView } from './components/ChatCouncilView';
import { ConnectAIsView } from './components/ConnectAIsView';
import { GoogleToolsView } from './components/GoogleToolsView';
import { WorkspaceConfirmModal } from './components/WorkspaceConfirmModal';
import { VisionSignView } from './components/VisionSignView';
import { TranslatorView } from './components/TranslatorView';
import { DevicesWorkflowsView } from './components/DevicesWorkflowsView';
import { PrivacyDirectoryView } from './components/PrivacyDirectoryView';
import { LiveMultimodalStudio, type LiveVoiceName } from './components/LiveMultimodalStudio';
import { GameArenaView } from './components/GameArenaView';

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_WORKSPACE = (uid: string): UserWorkspace => ({
  ownerId: uid,
  themeSeed: 'sage',
  darkMode: false,
  e2eeEnabled: true,
  connectedAiIds: ['gemini-hydrogen', 'analytical-critic', 'systems-architect'],
  defaultSummarizerId: 'analytical-critic',
  preferredLanguage: 'English',
  privacyCamera: false,
  privacyMic: false,
  privacyScreenContext: false,
  privacyDirectoryOptIn: false,
  voiceAlwaysActive: false,
});

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<UserWorkspace | null>(null);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
  const [unlockedPasscode, setUnlockedPasscode] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('chat');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [rawMessages, setRawMessages] = useState<ChatMessage[]>([]);
  const [decryptedMessages, setDecryptedMessages] = useState<ChatMessage[]>([]);
  const [devices, setDevices] = useState<SmartDevice[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRoutine[]>([]);
  const [sharedInsights, setSharedInsights] = useState<SharedInsight[]>([]);

  const [customAssistants, setCustomAssistants] = useState<CustomAssistant[]>(() => {
    try {
      const saved = localStorage.getItem('aura_custom_assistants');
      return saved ? (JSON.parse(saved) as CustomAssistant[]) : [];
    } catch {
      return [];
    }
  });

  const [connectedLinks, setConnectedLinks] = useState<ConnectedAiLink[]>(() => {
    try {
      const saved = localStorage.getItem('aura_connected_ai_urls');
      if (saved) return JSON.parse(saved) as ConnectedAiLink[];
    } catch {
      // Fall through to defaults
    }
    return POPULAR_AI_CONNECTORS.slice(0, 5).map((item) => ({
      id: item.id,
      name: item.name,
      url: item.url,
      specialty: item.specialty,
      enabledInCouncil: true,
      readUrlContext: false,
    }));
  });

  const [sending, setSending] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);
  const [useGoogleTools, setUseGoogleTools] = useState(true);
  const [pendingActions, setPendingActions] = useState<PendingWorkspaceAction[]>([]);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);
  const [liveStudioOpen, setLiveStudioOpen] = useState(false);
  const [liveInitialVideo, setLiveInitialVideo] = useState<'off' | 'camera' | 'screen'>('off');
  const [voiceName, setVoiceName] = useState<LiveVoiceName>(() => {
    try {
      const saved = localStorage.getItem('aura_voice_name') as LiveVoiceName | null;
      return saved || 'Zephyr';
    } catch {
      return 'Zephyr';
    }
  });

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const seededRef = useRef<string | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Boot connection test + Firebase Auth & in-memory Workspace token listener
  useEffect(() => {
    testConnection();
    const unsubToken = subscribeWorkspaceToken((tok) => setWorkspaceToken(tok));
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setWorkspace(null);
        setWorkspaceLoaded(false);
        setUnlockedPasscode(null);
        setConversations([]);
        setRawMessages([]);
        setDevices([]);
        setWorkflows([]);
        setPendingActions([]);
      }
    });
    return () => {
      unsub();
      unsubToken();
    };
  }, []);

  // Apply Material You seed & Light/Dark mode on <html>
  useEffect(() => {
    const seed = workspace?.themeSeed || 'sage';
    const dark = workspace?.darkMode || false;
    document.documentElement.setAttribute('data-seed', seed);
    document.documentElement.classList.toggle('dark', dark);
  }, [workspace?.themeSeed, workspace?.darkMode]);

  // Persist custom assistants & connected AI URLs locally
  useEffect(() => {
    try {
      localStorage.setItem('aura_custom_assistants', JSON.stringify(customAssistants));
    } catch {
      // Ignore
    }
  }, [customAssistants]);

  useEffect(() => {
    try {
      localStorage.setItem('aura_connected_ai_urls', JSON.stringify(connectedLinks));
    } catch {
      // Ignore
    }
  }, [connectedLinks]);

  useEffect(() => {
    try {
      localStorage.setItem('aura_voice_name', voiceName);
    } catch {
      // Ignore
    }
  }, [voiceName]);

  const speakText = useCallback(
    async (text: string) => {
      const clean = text.trim().slice(0, 900);
      if (!clean) return;

      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
        audioPlayerRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }

      if (navigator.onLine) {
        try {
          const res = await fetch('/api/ai/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: clean, voiceName }),
          });
          if (res.ok) {
            const data = (await res.json()) as { audioBase64?: string };
            if (data.audioBase64) {
              const player = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
              audioPlayerRef.current = player;
              await player.play();
              return;
            }
          }
        } catch {
          // Fall back cleanly to Web Speech synthesis
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(clean);
        window.speechSynthesis.speak(utterance);
      }
    },
    [voiceName]
  );

  // Seed initial starter workspace, devices, and workflows once on first sign-in
  const seedInitialAccount = useCallback(async (u: User) => {
    if (seededRef.current === u.uid) return;
    seededRef.current = u.uid;
    const def = DEFAULT_WORKSPACE(u.uid);

    try {
      await setDoc(doc(db, 'users', u.uid), {
        ...def,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', u.uid, 'private', 'profile'), {
        ownerId: u.uid,
        email: (u.email || 'user@example.com').slice(0, 254),
        displayName: (u.displayName || 'Aura User').slice(0, 120),
        ...(u.photoURL ? { photoURL: u.photoURL.slice(0, 512) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const starterDevices: Array<Omit<SmartDevice, 'createdAt' | 'updatedAt'>> = [
        {
          id: 'dev_living_light',
          ownerId: u.uid,
          name: 'Living Room Lights',
          category: 'light',
          state: 'on',
          value: 75,
          unit: '%',
          room: 'Living Room',
        },
        {
          id: 'dev_thermostat',
          ownerId: u.uid,
          name: 'Home Thermostat',
          category: 'climate',
          state: 'active',
          value: 22,
          unit: '°C',
          room: 'Hallway',
        },
        {
          id: 'dev_front_lock',
          ownerId: u.uid,
          name: 'Front Door Lock',
          category: 'security',
          state: 'locked',
          value: 1,
          unit: '',
          room: 'Entry',
        },
        {
          id: 'dev_dnd_setting',
          ownerId: u.uid,
          name: 'Do Not Disturb',
          category: 'device_setting',
          state: 'off',
          value: 0,
          unit: '',
          room: 'This Device',
        },
      ];

      for (const d of starterDevices) {
        const { id, ...fields } = d;
        await setDoc(doc(db, 'users', u.uid, 'devices', id), {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const starterWorkflows: Array<Omit<WorkflowRoutine, 'createdAt' | 'updatedAt'>> = [
        {
          id: 'wf_morning',
          ownerId: u.uid,
          name: 'Morning Briefing',
          triggerPhrase: 'Start my morning routine',
          steps: [
            'Turn on Living Room Lights to 80%',
            'Set Home Thermostat to 22°C',
            'Disable Do Not Disturb across devices',
          ],
          enabled: true,
          runCount: 0,
        },
        {
          id: 'wf_focus',
          ownerId: u.uid,
          name: 'Deep Focus Mode',
          triggerPhrase: 'Activate deep focus',
          steps: [
            'Enable Do Not Disturb on synced devices',
            'Dim Living Room Lights to 40%',
            'Switch assistant to Group Council mode',
          ],
          enabled: true,
          runCount: 0,
        },
      ];

      for (const w of starterWorkflows) {
        const { id, ...fields } = w;
        await setDoc(doc(db, 'users', u.uid, 'workflows', id), {
          ...fields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${u.uid}`);
    }
  }, []);

  // Load workspace & live sync listeners
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;

    // Pre-hydrate from offline cache immediately for zero-latency offline continuity
    const cached = readOfflineCache(uid);
    if (cached.workspace) {
      setWorkspace(cached.workspace as unknown as UserWorkspace);
      setWorkspaceLoaded(true);
    }
    if (cached.conversations) {
      setConversations(cached.conversations as unknown as Conversation[]);
    }
    if (cached.devices) {
      setDevices(cached.devices as unknown as SmartDevice[]);
    }
    if (cached.workflows) {
      setWorkflows(cached.workflows as unknown as WorkflowRoutine[]);
    }

    const unsubWorkspace = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserWorkspace;
          setWorkspace(data);
          setWorkspaceLoaded(true);
          writeOfflineCache(uid, { workspace: data as unknown as Record<string, unknown> });
        } else if (navigator.onLine) {
          seedInitialAccount(user);
        }
      },
      (err) => {
        if (!navigator.onLine) return;
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    );

    const convQuery = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      limit(40)
    );
    const unsubConvs = onSnapshot(
      convQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Conversation)
          .sort((a, b) => {
            const ta = (a.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
            const tb = (b.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setConversations(list);
        writeOfflineCache(uid, {
          conversations: list as unknown as Array<Record<string, unknown>>,
        });
        setActiveConversationId((prev) => prev || list[0]?.id || null);
      },
      (err) => {
        if (!navigator.onLine) return;
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/conversations`);
      }
    );

    const devQuery = query(
      collection(db, 'users', uid, 'devices'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const unsubDevs = onSnapshot(
      devQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SmartDevice);
        setDevices(list);
        writeOfflineCache(uid, {
          devices: list as unknown as Array<Record<string, unknown>>,
        });
      },
      (err) => {
        if (!navigator.onLine) return;
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/devices`);
      }
    );

    const wfQuery = query(
      collection(db, 'users', uid, 'workflows'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const unsubWfs = onSnapshot(
      wfQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as WorkflowRoutine);
        setWorkflows(list);
        writeOfflineCache(uid, {
          workflows: list as unknown as Array<Record<string, unknown>>,
        });
      },
      (err) => {
        if (!navigator.onLine) return;
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/workflows`);
      }
    );

    const insightsQuery = query(
      collection(db, 'shared_insights'),
      where('isPublic', '==', true),
      limit(25)
    );
    const unsubInsights = onSnapshot(
      insightsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SharedInsight);
        setSharedInsights(list);
      },
      () => {
        // Non-blocking if offline
      }
    );

    return () => {
      unsubWorkspace();
      unsubConvs();
      unsubDevs();
      unsubWfs();
      unsubInsights();
    };
  }, [authReady, user, seedInitialAccount]);

  // Subscribe to messages of active conversation (or offline cache)
  useEffect(() => {
    if (!authReady || !user || !activeConversationId) {
      setRawMessages([]);
      return;
    }
    const uid = user.uid;
    const cached = readOfflineCache(uid);
    if (cached.messagesByConv?.[activeConversationId]) {
      setRawMessages(cached.messagesByConv[activeConversationId] as unknown as ChatMessage[]);
    }

    const msgQuery = query(
      collection(db, 'users', uid, 'conversations', activeConversationId, 'messages'),
      where('ownerId', '==', uid),
      limit(120)
    );

    const unsub = onSnapshot(
      msgQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ChatMessage)
          .sort((a, b) => {
            const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
            if (ta !== tb) return ta - tb;
            return a.id.localeCompare(b.id);
          });
        setRawMessages(list);
        const prevCache = readOfflineCache(uid);
        writeOfflineCache(uid, {
          messagesByConv: {
            ...(prevCache.messagesByConv || {}),
            [activeConversationId]: list as unknown as Array<Record<string, unknown>>,
          },
        });
      },
      (err) => {
        if (!navigator.onLine) return;
        handleFirestoreError(
          err,
          OperationType.LIST,
          `users/${uid}/conversations/${activeConversationId}/messages`
        );
      }
    );
    return unsub;
  }, [authReady, user, activeConversationId]);

  // Decrypt E2EE messages whenever rawMessages or unlockedPasscode changes
  useEffect(() => {
    let cancelled = false;
    async function processDecrypt() {
      const salt = workspace?.vaultSalt || '';
      const pass = unlockedPasscode || '';
      const out = await Promise.all(
        rawMessages.map(async (m) => {
          let plain = m.content;
          if (m.isEncrypted || isEncryptedPayload(m.content)) {
            plain = await decryptText(m.content, pass, salt);
          }
          let parsedReport: MasterReportData | undefined;
          if (m.role === 'summarizer') {
            try {
              parsedReport = JSON.parse(plain) as MasterReportData;
            } catch {
              // Keep undefined if unreadable while locked
            }
          }
          return {
            ...m,
            decryptedContent: plain,
            parsedReport,
          };
        })
      );
      if (!cancelled) {
        setDecryptedMessages(out);
      }
    }
    processDecrypt();
    return () => {
      cancelled = true;
    };
  }, [rawMessages, unlockedPasscode, workspace?.vaultSalt]);

  // Replay queued offline actions when connection returns
  useEffect(() => {
    if (!isOnline || !user) return;
    const uid = user.uid;
    const queue = readOfflineQueue(uid);
    if (queue.length === 0) return;

    async function flushQueue() {
      for (const item of queue) {
        try {
          if (item.type === 'toggle_device') {
            const devId = item.payload.id as string;
            await updateDoc(doc(db, 'users', uid, 'devices', devId), {
              state: item.payload.state,
              value: item.payload.value,
              updatedAt: serverTimestamp(),
            });
          } else if (item.type === 'run_workflow') {
            const wfId = item.payload.id as string;
            await updateDoc(doc(db, 'users', uid, 'workflows', wfId), {
              runCount: item.payload.runCount,
              updatedAt: serverTimestamp(),
            });
          } else if (item.type === 'save_note_message') {
            const convId = item.payload.conversationId as string;
            const msgId = item.payload.messageId as string;
            await setDoc(
              doc(db, 'users', uid, 'conversations', convId, 'messages', msgId),
              {
                ownerId: uid,
                conversationId: convId,
                role: 'user',
                engineId: 'user',
                engineName: 'You (Synced from Offline)',
                content: item.payload.content,
                isEncrypted: Boolean(item.payload.isEncrypted),
                turnGroupId: item.payload.turnGroupId,
                createdAt: serverTimestamp(),
              }
            );
          }
        } catch {
          // Skip broken items
        }
      }
      clearOfflineQueue(uid);
    }
    flushQueue();
  }, [isOnline, user]);

  // Workspace mutation helpers
  const updateWorkspace = useCallback(
    async (patch: Partial<UserWorkspace>) => {
      if (!user || !workspace) return;
      const next = { ...workspace, ...patch };
      setWorkspace(next);
      writeOfflineCache(user.uid, { workspace: next as unknown as Record<string, unknown> });
      if (!isOnline) return;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user, workspace, isOnline]
  );

  const handleSetupPasscode = async (passcode: string) => {
    if (!user || !workspace) return;
    const salt = generateSalt();
    const hash = await hashPasscode(passcode, salt);
    await updateWorkspace({ vaultHash: hash, vaultSalt: salt });
    setUnlockedPasscode(passcode);
  };

  const handleUnlockPasscode = async (passcode: string): Promise<boolean> => {
    if (!workspace?.vaultHash || !workspace?.vaultSalt) return false;
    const computed = await hashPasscode(passcode, workspace.vaultSalt);
    if (computed === workspace.vaultHash) {
      setUnlockedPasscode(passcode);
      return true;
    }
    return false;
  };

  const createConversation = useCallback(
    async (mode: 'single' | 'group', initialTitle = 'New AI Session'): Promise<string | null> => {
      if (!user || !workspace) return null;
      const convId = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const participantIds =
        mode === 'single'
          ? [workspace.connectedAiIds[0] || 'gemini-hydrogen']
          : workspace.connectedAiIds.length > 0
          ? workspace.connectedAiIds.slice(0, 6)
          : ['gemini-hydrogen', 'analytical-critic', 'systems-architect'];

      const payload: Conversation = {
        id: convId,
        ownerId: user.uid,
        title: initialTitle.slice(0, 120),
        mode,
        participantIds,
        summarizerId: workspace.defaultSummarizerId,
        isEncrypted: workspace.e2eeEnabled,
      };
      if (!isOnline) {
        setConversations((prev) => [payload, ...prev]);
        setActiveConversationId(convId);
        return convId;
      }
      try {
        await setDoc(doc(db, 'users', user.uid, 'conversations', convId), {
          ownerId: payload.ownerId,
          title: payload.title,
          mode: payload.mode,
          participantIds: payload.participantIds,
          summarizerId: payload.summarizerId,
          isEncrypted: payload.isEncrypted,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setConversations((prev) => [payload, ...prev.filter((c) => c.id !== convId)]);
        setActiveConversationId(convId);
        return convId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/conversations/${convId}`);
      }
    },
    [user, workspace, isOnline]
  );

  const encodeContent = useCallback(
    async (plain: string): Promise<{ content: string; isEncrypted: boolean }> => {
      if (workspace?.e2eeEnabled && unlockedPasscode && workspace.vaultSalt) {
        const cipher = await encryptText(plain, unlockedPasscode, workspace.vaultSalt);
        return { content: cipher, isEncrypted: true };
      }
      return { content: plain, isEncrypted: false };
    },
    [workspace?.e2eeEnabled, workspace?.vaultSalt, unlockedPasscode]
  );

  const handleSendPrompt = useCallback(
    async (
      promptText: string,
      attachment?: { mimeType: string; data: string; name: string }
    ) => {
      if (!user || !workspace) return;
      setBannerError(null);
      setSending(true);
      try {
        let convId = activeConversationId;
        let activeConv = conversations.find((c) => c.id === convId);
        if (!convId || !activeConv) {
          convId = await createConversation('group', promptText.slice(0, 60));
          if (!convId) return;
          activeConv = {
            id: convId,
            ownerId: user.uid,
            title: promptText.slice(0, 60),
            mode: 'group',
            participantIds: workspace.connectedAiIds,
            summarizerId: workspace.defaultSummarizerId,
            isEncrypted: workspace.e2eeEnabled,
          };
        } else if (activeConv.title === 'New AI Session') {
          const cleanTitle = promptText.slice(0, 60);
          if (isOnline) {
            await updateDoc(doc(db, 'users', user.uid, 'conversations', convId), {
              title: cleanTitle,
              updatedAt: serverTimestamp(),
            });
          }
        }

        const turnGroupId = `turn_${Date.now()}`;
        const userMsgId = `msg_u_${Date.now()}`;
        const encodedUser = await encodeContent(promptText);

        if (!isOnline) {
          const offlineMsg: ChatMessage = {
            id: userMsgId,
            ownerId: user.uid,
            conversationId: convId,
            role: 'user',
            engineId: 'user',
            engineName: 'You',
            content: encodedUser.content,
            decryptedContent: promptText,
            isEncrypted: encodedUser.isEncrypted,
            turnGroupId,
          };
          setRawMessages((prev) => [...prev, offlineMsg]);
          enqueueOfflineAction(user.uid, {
            type: 'save_note_message',
            payload: {
              conversationId: convId,
              messageId: userMsgId,
              content: encodedUser.content,
              isEncrypted: encodedUser.isEncrypted,
              turnGroupId,
            },
          });
          setBannerError('Saved offline — your note will sync and can be sent to AIs once reconnected.');
          return;
        }

        await setDoc(doc(db, 'users', user.uid, 'conversations', convId, 'messages', userMsgId), {
          ownerId: user.uid,
          conversationId: convId,
          role: 'user',
          engineId: 'user',
          engineName: 'You',
          content: encodedUser.content,
          isEncrypted: encodedUser.isEncrypted,
          turnGroupId,
          createdAt: serverTimestamp(),
        });

        const historyPayload = decryptedMessages.slice(-8).map((m) => ({
          engineName: m.engineName,
          role: m.role,
          content: m.decryptedContent ?? m.content,
        }));

        const contextUrls = connectedLinks
          .filter((l) => l.readUrlContext)
          .map((l) => l.url);

        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (useGoogleTools && workspaceToken) {
          headers.Authorization = `Bearer ${workspaceToken}`;
        }

        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            prompt: promptText,
            engineIds: activeConv.participantIds,
            history: historyPayload,
            preferredLanguage: workspace.preferredLanguage,
            attachment,
            customAssistants,
            contextUrls,
            useWorkspaceTools: Boolean(useGoogleTools && workspaceToken),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'AI engines could not be reached.');
        }

        if (Array.isArray(data.pendingActions) && data.pendingActions.length > 0) {
          setPendingActions((prev) => [...prev, ...(data.pendingActions as PendingWorkspaceAction[])]);
        }

        const responses = data.responses as Array<{
          engineId: string;
          engineName: string;
          text: string;
        }>;

        for (let i = 0; i < responses.length; i++) {
          const r = responses[i];
          const msgId = `msg_a_${Date.now()}_${i}`;
          const encodedReply = await encodeContent(r.text);
          await setDoc(doc(db, 'users', user.uid, 'conversations', convId, 'messages', msgId), {
            ownerId: user.uid,
            conversationId: convId,
            role: 'assistant',
            engineId: r.engineId,
            engineName: r.engineName,
            content: encodedReply.content,
            isEncrypted: encodedReply.isEncrypted,
            turnGroupId,
            createdAt: serverTimestamp(),
          });
        }
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Failed to send prompt.');
      } finally {
        setSending(false);
      }
    },
    [
      user,
      workspace,
      activeConversationId,
      conversations,
      createConversation,
      encodeContent,
      isOnline,
      decryptedMessages,
      customAssistants,
      connectedLinks,
      useGoogleTools,
      workspaceToken,
    ]
  );

  const executeWorkspaceActionCall = useCallback(
    async (action: string, params: Record<string, unknown> = {}, confirmed = false) => {
      if (!workspaceToken) {
        throw new Error('Connect Google Services first to authorize this session.');
      }
      const res = await fetch('/api/workspace/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${workspaceToken}`,
        },
        body: JSON.stringify({ action, params, confirmed }),
      });
      const data = await res.json();
      if (res.status === 401) {
        clearWorkspaceAccessToken();
        throw new Error('Google session expired. Click Connect Google Services to reconnect.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Google Workspace action failed.');
      }
      return data.result;
    },
    [workspaceToken]
  );

  const handleAddExternalReply = useCallback(
    async (turnGroupId: string, engineId: string, engineName: string, text: string) => {
      if (!user || !activeConversationId || !text.trim()) return;
      const encoded = await encodeContent(text.trim());
      const msgId = `msg_ext_${Date.now()}`;
      if (!isOnline) {
        const offlineMsg: ChatMessage = {
          id: msgId,
          ownerId: user.uid,
          conversationId: activeConversationId,
          role: 'assistant',
          engineId,
          engineName,
          content: encoded.content,
          decryptedContent: text.trim(),
          isEncrypted: encoded.isEncrypted,
          turnGroupId,
        };
        setRawMessages((prev) => [...prev, offlineMsg]);
        return;
      }
      await setDoc(
        doc(db, 'users', user.uid, 'conversations', activeConversationId, 'messages', msgId),
        {
          ownerId: user.uid,
          conversationId: activeConversationId,
          role: 'assistant',
          engineId,
          engineName,
          content: encoded.content,
          isEncrypted: encoded.isEncrypted,
          turnGroupId,
          createdAt: serverTimestamp(),
        }
      );
    },
    [user, activeConversationId, encodeContent, isOnline]
  );

  const handleGenerateMasterReport = async (turnGroupId?: string) => {
    if (!user || !workspace || !activeConversationId) return;
    const conv = conversations.find((c) => c.id === activeConversationId);
    if (!conv) return;
    const turnMsgs = decryptedMessages.filter((m) =>
      turnGroupId ? m.turnGroupId === turnGroupId : true
    );
    const question =
      turnMsgs.find((m) => m.role === 'user')?.decryptedContent || conv.title;
    const answers = turnMsgs
      .filter((m) => m.role === 'assistant')
      .map((m) => ({
        engineName: m.engineName,
        text: m.decryptedContent ?? m.content,
      }));

    if (answers.length === 0) return;

    setSummarizing(true);
    setBannerError(null);
    try {
      const res = await fetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          answers,
          summarizerId: conv.summarizerId || workspace.defaultSummarizerId,
          preferredLanguage: workspace.preferredLanguage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to synthesize Master Report.');

      const reportJson = JSON.stringify(data.report);
      const encoded = await encodeContent(reportJson);
      const msgId = `msg_s_${Date.now()}`;
      await setDoc(
        doc(db, 'users', user.uid, 'conversations', activeConversationId, 'messages', msgId),
        {
          ownerId: user.uid,
          conversationId: activeConversationId,
          role: 'summarizer',
          engineId: conv.summarizerId || workspace.defaultSummarizerId,
          engineName: data.summarizerName || 'Master Summarizer',
          content: encoded.content,
          isEncrypted: encoded.isEncrypted,
          turnGroupId: turnGroupId || `turn_${Date.now()}`,
          createdAt: serverTimestamp(),
        }
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Master Report generation failed.');
    } finally {
      setSummarizing(false);
    }
  };

  // Smart device & workflow handlers
  const handleToggleDevice = useCallback(
    async (dev: SmartDevice) => {
      if (!user) return;
      const nextState: SmartDevice['state'] =
        dev.category === 'security'
          ? dev.state === 'locked'
            ? 'unlocked'
            : 'locked'
          : dev.state === 'on' || dev.state === 'active'
          ? 'off'
          : 'on';

      setDevices((prev) =>
        prev.map((d) => (d.id === dev.id ? { ...d, state: nextState } : d))
      );

      if (!isOnline) {
        enqueueOfflineAction(user.uid, {
          type: 'toggle_device',
          payload: { id: dev.id, state: nextState, value: dev.value },
        });
        return;
      }
      try {
        await updateDoc(doc(db, 'users', user.uid, 'devices', dev.id), {
          state: nextState,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/devices/${dev.id}`);
      }
    },
    [user, isOnline]
  );

  const handleChangeDeviceValue = async (dev: SmartDevice, newValue: number) => {
    if (!user) return;
    setDevices((prev) => prev.map((d) => (d.id === dev.id ? { ...d, value: newValue } : d)));
    if (!isOnline) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'devices', dev.id), {
        value: newValue,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/devices/${dev.id}`);
    }
  };

  const handleRunWorkflow = useCallback(
    async (wf: WorkflowRoutine) => {
      if (!user) return;
      const nextCount = wf.runCount + 1;
      setWorkflows((prev) =>
        prev.map((w) => (w.id === wf.id ? { ...w, runCount: nextCount } : w))
      );

      if (!isOnline) {
        enqueueOfflineAction(user.uid, {
          type: 'run_workflow',
          payload: { id: wf.id, runCount: nextCount },
        });
        return;
      }
      try {
        await updateDoc(doc(db, 'users', user.uid, 'workflows', wf.id), {
          runCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/workflows/${wf.id}`);
      }
    },
    [user, isOnline]
  );

  // Voice Command Execution ("Jarvis 2.0")
  const handleVoiceCommand = useCallback(
    async (transcript: string) => {
      if (!transcript.trim()) return;
      setVoiceStatus(`Heard: "${transcript}"`);
      try {
        const res = await fetch('/api/ai/voice-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript,
            devices: devices.map((d) => ({
              id: d.id,
              name: d.name,
              category: d.category,
              state: d.state,
              room: d.room,
            })),
            workflows: workflows.map((w) => ({
              id: w.id,
              name: w.name,
              triggerPhrase: w.triggerPhrase,
            })),
          }),
        });
        const intent = await res.json();
        if (!res.ok) throw new Error(intent.error || 'Voice command failed.');

        if (intent.spokenReply) {
          speakText(intent.spokenReply);
          setVoiceStatus(intent.spokenReply);
        }

        if (intent.actionType === 'control_device' && intent.targetId && user) {
          const dev = devices.find((d) => d.id === intent.targetId);
          if (dev) {
            const targetState = (intent.newState || (dev.state === 'on' ? 'off' : 'on')) as SmartDevice['state'];
            const targetValue = typeof intent.newValue === 'number' ? intent.newValue : dev.value;
            setDevices((prev) =>
              prev.map((d) =>
                d.id === dev.id ? { ...d, state: targetState, value: targetValue } : d
              )
            );
            if (isOnline) {
              await updateDoc(doc(db, 'users', user.uid, 'devices', dev.id), {
                state: targetState,
                value: targetValue,
                updatedAt: serverTimestamp(),
              });
            }
          }
        } else if (intent.actionType === 'run_workflow' && intent.targetId) {
          const wf = workflows.find((w) => w.id === intent.targetId);
          if (wf) await handleRunWorkflow(wf);
        } else if (intent.actionType === 'navigate' && intent.destinationTab) {
          setActiveTab(intent.destinationTab as AppTab);
        } else if (intent.actionType === 'toggle_theme') {
          await updateWorkspace({ darkMode: intent.themeMode === 'dark' });
        } else if (intent.actionType === 'lock_vault') {
          setUnlockedPasscode(null);
        } else if (intent.actionType === 'translate') {
          setActiveTab('translate');
        } else if (intent.actionType === 'workspace_tool') {
          if (!workspaceToken) {
            setActiveTab('tools');
            setWorkspaceNotice('Connect Google Services to run voice commands across your Google account.');
          } else {
            setActiveTab('chat');
            setUseGoogleTools(true);
            await handleSendPrompt(transcript);
          }
        } else if (intent.actionType === 'ask_ai') {
          setActiveTab('chat');
          await handleSendPrompt(transcript);
        }
      } catch (err) {
        setVoiceStatus(err instanceof Error ? err.message : 'Voice command unavailable offline.');
      }
    },
    [
      devices,
      workflows,
      user,
      isOnline,
      workspaceToken,
      speakText,
      handleRunWorkflow,
      updateWorkspace,
      handleSendPrompt,
    ]
  );

  const startSpeechRecognition = useCallback(
    async (onFinal: (text: string) => void, continuous = false) => {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (SpeechRec) {
        if (recognitionRef.current) {
          recognitionRef.current.stop();
          recognitionRef.current = null;
        }

        const rec = new SpeechRec();
        rec.continuous = continuous;
        rec.interimResults = false;
        rec.lang = 'en-US';
        rec.onresult = (event) => {
          const lastIdx = event.results.length - 1;
          const transcript = event.results[lastIdx]?.[0]?.transcript?.trim();
          if (transcript) {
            onFinal(transcript);
          }
        };
        rec.onerror = () => {
          setVoiceListening(false);
        };
        rec.onend = () => {
          if (!continuous) setVoiceListening(false);
        };
        recognitionRef.current = rec;
        setVoiceListening(true);
        rec.start();
        return;
      }

      // Universal fallback: MediaRecorder + Gemini 3.5 Transcribe
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setVoiceStatus('Voice input is unavailable in this browser. Use Live Call or type your prompt.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
        const recorder = new MediaRecorder(stream, { mimeType });
        const chunks: BlobPart[] = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          setVoiceListening(false);
          mediaRecorderRef.current = null;
          setVoiceStatus('Transcribing voice...');
          const blob = new Blob(chunks, { type: mimeType });
          const reader = new FileReader();
          reader.onloadend = async () => {
            try {
              const res = await fetch('/api/ai/transcribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  audioBase64: reader.result,
                  mimeType,
                }),
              });
              const data = (await res.json()) as { transcript?: string };
              if (data.transcript) {
                onFinal(data.transcript);
              } else {
                setVoiceStatus('Could not hear speech clearly.');
              }
            } catch {
              setVoiceStatus('Voice transcription unavailable.');
            }
          };
          reader.readAsDataURL(blob);
        };

        mediaRecorderRef.current = recorder;
        setVoiceListening(true);
        setVoiceStatus('Recording... tap Voice Command again when finished.');
        recorder.start();
      } catch {
        setVoiceStatus('Microphone permission denied.');
        setVoiceListening(false);
      }
    },
    []
  );

  // Always-active voice listener sync
  useEffect(() => {
    if (!workspace?.voiceAlwaysActive || !unlockedPasscode) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
        setVoiceListening(false);
      }
      return;
    }
    startSpeechRecognition((txt) => handleVoiceCommand(txt), true);
    return () => {
      recognitionRef.current?.stop();
    };
  }, [workspace?.voiceAlwaysActive, unlockedPasscode, startSpeechRecognition, handleVoiceCommand]);

  const navItems = useMemo(
    () => [
      { id: 'chat' as const, label: 'AI Council', icon: MessageSquare },
      { id: 'connect' as const, label: 'Connect AIs', icon: Link2 },
      { id: 'tools' as const, label: 'Google Tools', icon: Wrench },
      { id: 'games' as const, label: 'Game Arena', icon: Gamepad2 },
      { id: 'vision' as const, label: 'Sign & Vision', icon: ScanEye },
      { id: 'translate' as const, label: '100+ Translate', icon: Languages },
      { id: 'devices' as const, label: 'Devices & Flows', icon: Cpu },
      { id: 'privacy' as const, label: 'Privacy & Vault', icon: ShieldCheck },
    ],
    []
  );

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--md-surface)] text-[var(--md-on-surface)]">
        <p className="text-sm text-[var(--md-on-surface-muted)]">Loading Aura AI Hub...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <SignInScreen
        error={authError}
        onSignIn={async () => {
          setAuthError(null);
          try {
            await signInWithGoogle();
          } catch (err) {
            setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
          }
        }}
      />
    );
  }

  if (!workspaceLoaded || !workspace) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--md-surface)] text-[var(--md-on-surface)]">
        <p className="text-sm text-[var(--md-on-surface-muted)]">
          Syncing encrypted workspace...
        </p>
      </div>
    );
  }

  if (!workspace.vaultHash || !unlockedPasscode) {
    return (
      <VaultGate
        mode={!workspace.vaultHash ? 'setup' : 'unlock'}
        userEmail={user.email || 'Google Account'}
        onSetupPasscode={handleSetupPasscode}
        onUnlock={handleUnlockPasscode}
        onSignOut={signOutUser}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] flex flex-col lg:flex-row">
      {/* Desktop Navigation Rail */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:justify-between border-r border-[var(--md-outline)] bg-[var(--md-surface-container)] p-5 shrink-0">
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 px-2">
            <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap">
              Aura AI Hub
            </span>
            <button
              onClick={() => updateWorkspace({ darkMode: !workspace.darkMode })}
              title="Toggle Light/Dark theme"
              className="p-2 rounded-full hover:bg-[var(--md-surface-tonal)] cursor-pointer"
            >
              {workspace.darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] font-semibold'
                      : 'text-[var(--md-on-surface-muted)] hover:bg-[var(--md-surface-tonal)] hover:text-[var(--md-on-surface)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-[var(--md-outline)]">
          {!isInstalled && isInstallable && (
            <button
              onClick={install}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Install Desktop / Mobile App
            </button>
          )}

          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{user.displayName || 'User'}</p>
              <p className="text-[11px] text-[var(--md-on-surface-muted)] truncate">
                {workspace.e2eeEnabled ? 'AES-256 Encrypted' : 'Standard Sync'}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setUnlockedPasscode(null)}
                title="Lock Vault"
                className="p-2 rounded-xl hover:bg-[var(--md-surface-tonal)] text-[var(--md-on-surface-muted)] cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
              <button
                onClick={signOutUser}
                title="Sign out"
                className="p-2 rounded-xl hover:bg-[var(--md-surface-tonal)] text-[var(--md-on-surface-muted)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Compact Top Bar (Workspace Voice & Status) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-[var(--md-outline)] bg-[var(--md-surface)]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold whitespace-nowrap">
              Aura AI Hub
            </span>
            <span className="hidden lg:inline text-sm font-semibold text-[var(--md-on-surface-muted)] whitespace-nowrap">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap">
                <WifiOff className="w-3.5 h-3.5" />
                Offline Cache Active
              </span>
            )}
            {voiceStatus && (
              <span className="hidden md:inline text-xs text-[var(--md-on-surface-muted)] truncate max-w-md">
                · {voiceStatus}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('privacy')}
              title="Privacy & Vault"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-full bg-[var(--md-surface-tonal)] flex items-center justify-center cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setLiveInitialVideo('off');
                setLiveStudioOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Radio className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Live Call</span>
            </button>
            <button
              onClick={() => {
                if (voiceListening && recognitionRef.current) {
                  recognitionRef.current.stop();
                  setVoiceListening(false);
                } else if (voiceListening && mediaRecorderRef.current) {
                  mediaRecorderRef.current.stop();
                } else {
                  startSpeechRecognition((txt) => handleVoiceCommand(txt), false);
                }
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                voiceListening
                  ? 'bg-red-600 text-white'
                  : 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
              }`}
            >
              {voiceListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              {voiceListening ? 'Listening...' : 'Voice Command'}
            </button>
          </div>
        </header>

        {bannerError && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3">
            <span>{bannerError}</span>
            <button
              onClick={() => setBannerError(null)}
              className="underline font-medium cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {workspaceNotice && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-2xl border border-[var(--md-outline)] bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-4 py-2.5 text-xs flex items-center justify-between gap-3">
            <span>{workspaceNotice}</span>
            <button
              onClick={() => setWorkspaceNotice(null)}
              className="underline font-semibold cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto min-h-0">
          {activeTab === 'chat' && (
            <ChatCouncilView
              workspace={workspace}
              conversations={conversations}
              activeConversationId={activeConversationId}
              messages={decryptedMessages}
              isOnline={isOnline}
              customAssistants={customAssistants}
              connectedLinks={connectedLinks}
              onSelectConversation={(id) => setActiveConversationId(id)}
              onNewConversation={async (mode) => {
                await createConversation(mode);
              }}
              onDeleteConversation={async (id) => {
                if (!user) return;
                setConversations((prev) => prev.filter((c) => c.id !== id));
                if (activeConversationId === id) setActiveConversationId(null);
                if (isOnline) {
                  await deleteDoc(doc(db, 'users', user.uid, 'conversations', id));
                }
              }}
              onUpdateWorkspace={updateWorkspace}
              onUpdateConversationConfig={async (convId, patch) => {
                if (!user) return;
                setConversations((prev) =>
                  prev.map((c) => (c.id === convId ? { ...c, ...patch } : c))
                );
                if (isOnline) {
                  await updateDoc(doc(db, 'users', user.uid, 'conversations', convId), {
                    ...patch,
                    updatedAt: serverTimestamp(),
                  });
                }
              }}
              onSendPrompt={handleSendPrompt}
              onAddExternalReply={handleAddExternalReply}
              onGenerateMasterReport={handleGenerateMasterReport}
              onShareMasterReport={async (title, report) => {
                if (!user || !workspace.privacyDirectoryOptIn || !isOnline) return;
                const insId = `ins_${Date.now()}`;
                await setDoc(doc(db, 'shared_insights', insId), {
                  ownerId: user.uid,
                  authorName: user.displayName || 'Aura User',
                  title: title.slice(0, 150),
                  summary: report.masterVerdict.slice(0, 20000),
                  bestEngine: report.bestEngine.slice(0, 80),
                  isPublic: true,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }}
              onAddCustomAssistant={(name, directive) => {
                const id = `custom_${Date.now()}`;
                setCustomAssistants((prev) => [...prev, { id, name, directive }]);
              }}
              onRemoveCustomAssistant={(id) => {
                setCustomAssistants((prev) => prev.filter((c) => c.id !== id));
              }}
              onOpenConnectTab={() => setActiveTab('connect')}
              onOpenToolsTab={() => setActiveTab('tools')}
              workspaceToken={workspaceToken}
              useGoogleTools={useGoogleTools}
              onToggleGoogleTools={() => setUseGoogleTools((v) => !v)}
              onTriggerVoiceOnce={(cb) => startSpeechRecognition(cb, false)}
              speakText={speakText}
              sending={sending}
              summarizing={summarizing}
            />
          )}

          {activeTab === 'connect' && (
            <ConnectAIsView
              connectedLinks={connectedLinks}
              onAddLink={(link) => setConnectedLinks((prev) => [link, ...prev])}
              onToggleLinkCouncil={(id) =>
                setConnectedLinks((prev) =>
                  prev.map((l) =>
                    l.id === id ? { ...l, enabledInCouncil: !l.enabledInCouncil } : l
                  )
                )
              }
              onToggleLinkUrlContext={(id) =>
                setConnectedLinks((prev) =>
                  prev.map((l) =>
                    l.id === id ? { ...l, readUrlContext: !l.readUrlContext } : l
                  )
                )
              }
              onRemoveLink={(id) =>
                setConnectedLinks((prev) => prev.filter((l) => l.id !== id))
              }
              onGoToCouncil={() => setActiveTab('chat')}
            />
          )}

          {activeTab === 'tools' && (
            <GoogleToolsView
              workspaceToken={workspaceToken}
              connectedLinks={connectedLinks}
              onConnectWorkspace={async () => {
                await connectGoogleWorkspace();
                setWorkspaceNotice('All 11 Google Workspace services are connected for this session.');
              }}
              onExecuteRead={(action, params) => executeWorkspaceActionCall(action, params, false)}
              onRequestMutation={(pending) => setPendingActions((prev) => [...prev, pending])}
              onSendContextToCouncil={async (contextPrompt) => {
                setActiveTab('chat');
                await handleSendPrompt(contextPrompt);
              }}
              onTogglePinService={(svc) => {
                setConnectedLinks((prev) => {
                  const exists = prev.find(
                    (l) => l.url.toLowerCase() === svc.url.toLowerCase()
                  );
                  if (exists) {
                    return prev.filter((l) => l.id !== exists.id);
                  }
                  return [
                    {
                      id: `gsvc_${svc.id}`,
                      name: svc.name,
                      url: svc.url,
                      specialty: svc.summary,
                      enabledInCouncil: true,
                      readUrlContext: true,
                    },
                    ...prev,
                  ];
                });
              }}
              onOpenTranslateTab={() => setActiveTab('translate')}
            />
          )}

          {activeTab === 'games' && (
            <GameArenaView
              workspace={workspace}
              speakText={speakText}
              onEnableScreenPermission={async () => {
                await updateWorkspace({ privacyScreenContext: true });
              }}
              onOpenLiveScreenCall={() => {
                setLiveInitialVideo('screen');
                setLiveStudioOpen(true);
              }}
              onAskCouncil={async (prompt) => {
                setActiveTab('chat');
                await handleSendPrompt(prompt);
              }}
            />
          )}

          {activeTab === 'vision' && (
            <VisionSignView
              workspace={workspace}
              speakText={speakText}
              onEnablePermission={async (key) => {
                await updateWorkspace({ [key]: true });
              }}
              onOpenLiveStudio={(videoSource) => {
                setLiveInitialVideo(videoSource);
                setLiveStudioOpen(true);
              }}
              onSendVisionToCouncil={async (promptText, imageDataUrl) => {
                setActiveTab('chat');
                const attachment = imageDataUrl
                  ? {
                      mimeType: 'image/jpeg',
                      data: imageDataUrl.replace(/^data:[^;]+;base64,/, ''),
                      name: 'vision-capture.jpg',
                    }
                  : undefined;
                await handleSendPrompt(promptText, attachment);
              }}
            />
          )}

          {activeTab === 'translate' && (
            <TranslatorView
              defaultTargetLanguage={workspace.preferredLanguage}
              onTriggerVoiceOnce={(cb) => startSpeechRecognition(cb, false)}
              speakText={speakText}
            />
          )}

          {activeTab === 'devices' && (
            <DevicesWorkflowsView
              devices={devices}
              workflows={workflows}
              onToggleDevice={handleToggleDevice}
              onChangeDeviceValue={handleChangeDeviceValue}
              onAddDevice={async (name, category, room, unit, value) => {
                if (!user || !isOnline) return;
                const devId = `dev_${Date.now()}`;
                await setDoc(doc(db, 'users', user.uid, 'devices', devId), {
                  ownerId: user.uid,
                  name,
                  category,
                  state: category === 'security' ? 'locked' : 'off',
                  value,
                  unit,
                  room,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }}
              onRunWorkflow={handleRunWorkflow}
              onAddWorkflow={async (name, triggerPhrase, steps) => {
                if (!user || !isOnline) return;
                const wfId = `wf_${Date.now()}`;
                await setDoc(doc(db, 'users', user.uid, 'workflows', wfId), {
                  ownerId: user.uid,
                  name,
                  triggerPhrase,
                  steps: steps.slice(0, 10),
                  enabled: true,
                  runCount: 0,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }}
            />
          )}

          {activeTab === 'privacy' && (
            <PrivacyDirectoryView
              workspace={workspace}
              currentUid={user.uid}
              sharedInsights={sharedInsights}
              onUpdateWorkspace={updateWorkspace}
              onChangePasscode={handleSetupPasscode}
              onLockVault={() => setUnlockedPasscode(null)}
              onDeleteSharedInsight={async (id) => {
                if (!isOnline) return;
                await deleteDoc(doc(db, 'shared_insights', id));
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (<= 15% mobile viewport height) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--md-surface-container)]/95 backdrop-blur-md border-t border-[var(--md-outline)] flex items-center overflow-x-auto px-1">
        {navItems.slice(0, 7).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] min-w-[60px] flex-1 flex flex-col items-center justify-center gap-1 cursor-pointer shrink-0 ${
                active ? 'text-[var(--md-primary)]' : 'text-[var(--md-on-surface-muted)]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium tracking-tight truncate max-w-[56px]">
                {item.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Mandatory Confirmation Dialog for Mutating Google Workspace Actions */}
      {pendingActions.length > 0 && (
        <WorkspaceConfirmModal
          action={pendingActions[0]}
          remainingCount={pendingActions.length}
          onCancel={() => setPendingActions((prev) => prev.slice(1))}
          onConfirm={async () => {
            const current = pendingActions[0];
            try {
              const res = (await executeWorkspaceActionCall(
                current.action,
                current.params,
                true
              )) as Record<string, unknown>;
              const link =
                (res?.meetingUri as string) ||
                (res?.url as string) ||
                (res?.editUrl as string) ||
                (res?.htmlLink as string) ||
                '';
              setWorkspaceNotice(
                link
                  ? `Completed: ${current.title} (${link})`
                  : `Completed: ${current.title}`
              );
            } catch (err) {
              setBannerError(
                err instanceof Error ? err.message : `Failed to execute ${current.title}`
              );
            } finally {
              setPendingActions((prev) => prev.slice(1));
            }
          }}
        />
      )}

      {/* Real-Time Bidirectional Voice & Camera/Screen Studio */}
      <LiveMultimodalStudio
        isOpen={liveStudioOpen}
        initialVideoSource={liveInitialVideo}
        preferredLanguage={workspace.preferredLanguage}
        voiceName={voiceName}
        onChangeVoiceName={setVoiceName}
        devices={devices}
        workflows={workflows}
        workspaceToken={workspaceToken}
        onControlDevice={async (deviceId, newState, newValue) => {
          const dev = devices.find((d) => d.id === deviceId);
          if (!dev || !user) return;
          const targetState = newState as SmartDevice['state'];
          const targetValue = typeof newValue === 'number' ? newValue : dev.value;
          setDevices((prev) =>
            prev.map((d) =>
              d.id === dev.id ? { ...d, state: targetState, value: targetValue } : d
            )
          );
          if (isOnline) {
            await updateDoc(doc(db, 'users', user.uid, 'devices', dev.id), {
              state: targetState,
              value: targetValue,
              updatedAt: serverTimestamp(),
            });
          }
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onSaveTranscriptToCouncil={async (summaryPrompt) => {
          setActiveTab('chat');
          await handleSendPrompt(summaryPrompt);
        }}
        onClose={() => setLiveStudioOpen(false)}
      />
    </div>
  );
}
