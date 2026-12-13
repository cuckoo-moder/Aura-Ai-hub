import http from 'http';
import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  Behavior,
  GoogleGenAI,
  InteractionStatus,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';
import { AI_ENGINES, type AiEngineDefinition } from './src/shared/aiEngines.ts';
import {
  describePendingAction,
  executeWorkspaceAction,
  WORKSPACE_FUNCTION_DECLARATIONS,
  WORKSPACE_TOOL_META,
  type PendingWorkspaceAction,
} from './server-workspace.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

let cachedAiClient: GoogleGenAI | null = null;
let cachedTtsAiClient: GoogleGenAI | null = null;
let cachedLiveAiClient: GoogleGenAI | null = null;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function getTtsAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  if (!cachedTtsAiClient) {
    cachedTtsAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAiClient;
}

function getLiveAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  if (!cachedLiveAiClient) {
    cachedLiveAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedLiveAiClient;
}

function mapThinkingLevel(level?: 'LOW' | 'MEDIUM' | 'HIGH'): ThinkingLevel | undefined {
  if (!level) return undefined;
  switch (level) {
    case 'LOW':
      return ThinkingLevel.LOW;
    case 'MEDIUM':
      return ThinkingLevel.MEDIUM;
    case 'HIGH':
      return ThinkingLevel.HIGH;
  }
}

async function queryEngine(
  ai: GoogleGenAI,
  engine: AiEngineDefinition,
  prompt: string,
  historyText: string,
  preferredLanguage: string,
  attachment?: { mimeType: string; data: string; name?: string },
  customDirective?: string,
  contextUrls: string[] = []
) {
  const start = Date.now();
  const sysParts = [
    engine.systemPrompt,
    preferredLanguage && preferredLanguage !== 'English'
      ? `Respond in ${preferredLanguage} unless the user explicitly asks for another language.`
      : '',
    customDirective ? `Additional user instruction: ${customDirective}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const urlSuffix =
    contextUrls.length > 0
      ? `\n\nReference these connected URLs if relevant:\n${contextUrls.join('\n')}`
      : '';

  const fullPrompt = historyText
    ? `Recent conversation context:\n${historyText}\n\nCurrent request:\n${prompt}${urlSuffix}`
    : `${prompt}${urlSuffix}`;

  const contents =
    attachment && attachment.data && attachment.mimeType
      ? {
          parts: [
            { inlineData: { mimeType: attachment.mimeType, data: attachment.data } },
            { text: fullPrompt },
          ],
        }
      : fullPrompt;

  const config: Record<string, unknown> = {
    systemInstruction: sysParts,
  };

  if (engine.model === 'gemini-4-hydrogen' && engine.thinkingLevel) {
    config.thinkingConfig = {
      thinkingLevel: mapThinkingLevel(engine.thinkingLevel),
    };
  }

  const tools: Array<Record<string, unknown>> = [];
  if (engine.useGoogleSearch && engine.model === 'gemini-4-hydrogen') {
    tools.push({ googleSearch: {} });
  }
  if (contextUrls.length > 0 && engine.model === 'gemini-4-hydrogen') {
    tools.push({ urlContext: {} });
  }
  if (tools.length > 0) {
    config.tools = tools;
  }

  const response = await ai.models.generateContent({
    model: engine.model,
    contents,
    config,
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as
    | Array<{ web?: { uri?: string; title?: string } }>
    | undefined;
  const sources = (chunks || [])
    .map((c) => (c.web?.uri ? { uri: c.web.uri, title: c.web.title || c.web.uri } : null))
    .filter((s): s is { uri: string; title: string } => s !== null)
    .slice(0, 5);

  const sourceFooter =
    sources.length > 0
      ? `\n\nSources:\n${sources.map((s) => `• ${s.title} (${s.uri})`).join('\n')}`
      : '';

  return {
    engineId: engine.id,
    engineName: engine.name,
    text: ((response.text ?? '').trim() || 'No response generated.') + sourceFooter,
    latencyMs: Date.now() - start,
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'aura-ai-hub' });
});

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

// Direct Google Workspace tool execution endpoint (enforces confirmation for mutations)
app.post('/api/workspace/execute', async (req, res) => {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Google Workspace authorization token is missing or expired.' });
      return;
    }

    const { action, params = {}, confirmed = false } = req.body as {
      action?: string;
      params?: Record<string, unknown>;
      confirmed?: boolean;
    };

    if (!action || !WORKSPACE_TOOL_META[action]) {
      res.status(400).json({ error: 'Invalid or unsupported Google Workspace action.' });
      return;
    }

    const meta = WORKSPACE_TOOL_META[action];
    if (meta.mutating && !confirmed) {
      res.json({
        requiresConfirmation: true,
        pendingAction: describePendingAction(action, params),
      });
      return;
    }

    const result = await executeWorkspaceAction(action, params, token);
    res.json({ ok: true, action, service: meta.service, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google Workspace request failed.';
    res.status(502).json({ error: message });
  }
});

// Live public Google tools (Google Search grounding, Google Books API, Google Public DNS, Service Co-Pilot)
app.post('/api/google/public-tool', async (req, res) => {
  try {
    const {
      toolId,
      query = '',
      recordType = 'A',
      serviceName = '',
      serviceUrl = '',
    } = req.body as {
      toolId?: 'google_search' | 'google_books' | 'google_public_dns' | 'service_copilot';
      query?: string;
      recordType?: string;
      serviceName?: string;
      serviceUrl?: string;
    };

    const cleanQuery = query.trim();

    if (toolId === 'google_public_dns') {
      if (!cleanQuery) {
        res.status(400).json({ error: 'Enter a domain name such as google.com.' });
        return;
      }
      const allowedTypes = ['A', 'AAAA', 'MX', 'TXT', 'NS', 'CNAME'];
      const safeType = allowedTypes.includes(recordType.toUpperCase())
        ? recordType.toUpperCase()
        : 'A';
      const dnsRes = await fetch(
        `https://dns.google/resolve?name=${encodeURIComponent(cleanQuery)}&type=${safeType}`
      );
      const dnsJson = await dnsRes.json();
      res.json({ ok: true, toolId, data: dnsJson });
      return;
    }

    if (toolId === 'google_books') {
      if (!cleanQuery) {
        res.status(400).json({ error: 'Enter a book title, author, or ISBN.' });
        return;
      }
      const booksRes = await fetch(
        `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
          cleanQuery
        )}&maxResults=10`
      );
      const booksJson = (await booksRes.json()) as {
        items?: Array<{
          id: string;
          volumeInfo?: {
            title?: string;
            authors?: string[];
            publishedDate?: string;
            description?: string;
            infoLink?: string;
          };
        }>;
      };
      const books = (booksJson.items || []).map((item) => ({
        id: item.id,
        title: item.volumeInfo?.title || 'Untitled Book',
        authors: (item.volumeInfo?.authors || []).join(', ') || 'Unknown Author',
        publishedDate: item.volumeInfo?.publishedDate || '',
        description: (item.volumeInfo?.description || '').slice(0, 220),
        infoLink: item.volumeInfo?.infoLink || '',
      }));
      res.json({ ok: true, toolId, data: { books } });
      return;
    }

    if (toolId === 'google_search' || toolId === 'service_copilot') {
      const ai = getAiClient();
      const tools: Array<Record<string, unknown>> = [{ googleSearch: {} }];
      if (toolId === 'service_copilot' && serviceUrl && /^https?:\/\//i.test(serviceUrl)) {
        tools.push({ urlContext: {} });
      }

      const prompt =
        toolId === 'service_copilot'
          ? `Help the user with the Google service "${serviceName}" (${serviceUrl}). ${
              cleanQuery
                ? `User request/question: ${cleanQuery}`
                : 'Give a concise, practical guide on what this service does, key features, and how to connect or automate it in daily workflow.'
            }`
          : cleanQuery || 'Latest technology news summary';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          tools,
        },
      });

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks as
        | Array<{ web?: { uri?: string; title?: string } }>
        | undefined;
      const sources = (chunks || [])
        .map((c) => (c.web?.uri ? { uri: c.web.uri, title: c.web.title || c.web.uri } : null))
        .filter((s): s is { uri: string; title: string } => s !== null)
        .slice(0, 6);

      res.json({
        ok: true,
        toolId,
        data: {
          answer: (response.text ?? '').trim(),
          sources,
        },
      });
      return;
    }

    res.status(400).json({ error: 'Unsupported public Google tool.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google public tool query failed.';
    res.status(502).json({ error: message });
  }
});

async function gatherWorkspaceToolContext(
  ai: GoogleGenAI,
  prompt: string,
  historyText: string,
  accessToken: string
): Promise<{
  workspaceSummary: string;
  usedTools: string[];
  pendingActions: PendingWorkspaceAction[];
}> {
  const pendingActions: PendingWorkspaceAction[] = [];
  const usedTools: string[] = [];
  const toolOutputs: Array<{ tool: string; data: unknown }> = [];

  const contents: Content[] = [
    {
      role: 'user',
      parts: [
        {
          text: historyText
            ? `Recent context:\n${historyText}\n\nUser request:\n${prompt}`
            : prompt,
        },
      ],
    },
  ];

  for (let round = 0; round < 3; round++) {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction:
          'You are the Google Workspace tool router for Aura AI Hub. Inspect if the user request relates to Google Calendar, Gmail, Google Drive, Docs, Sheets, Slides, Forms, Tasks, Contacts, Google Meet, or Google Classroom. Call relevant read tools to fetch real user data, or call write/create/send/delete tools to queue them for user confirmation. If the request does not need any Google service, respond concisely without calling tools.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        tools: [{ functionDeclarations: WORKSPACE_FUNCTION_DECLARATIONS }],
      },
    });

    const candidateContent = response.candidates?.[0]?.content;
    const calls = response.functionCalls;
    if (!calls || calls.length === 0 || !candidateContent) {
      break;
    }

    contents.push(candidateContent);
    const responseParts: Array<{
      functionResponse: { id?: string; name: string; response: Record<string, unknown> };
    }> = [];

    for (const call of calls) {
      const fnName = call.name || '';
      const fnArgs = (call.args || {}) as Record<string, unknown>;
      const meta = WORKSPACE_TOOL_META[fnName];

      if (!meta) {
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: fnName,
            response: { error: `Unknown tool ${fnName}` },
          },
        });
        continue;
      }

      usedTools.push(fnName);

      if (meta.mutating) {
        const pending = describePendingAction(fnName, fnArgs);
        pendingActions.push(pending);
        responseParts.push({
          functionResponse: {
            id: call.id,
            name: fnName,
            response: {
              status: 'AWAITING_USER_CONFIRMATION',
              summary: pending.summary,
              note: 'Explain clearly to the user that a confirmation card has been queued for their explicit approval before any change is made.',
            },
          },
        });
      } else {
        try {
          const data = await executeWorkspaceAction(fnName, fnArgs, accessToken);
          toolOutputs.push({ tool: fnName, data });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: fnName,
              response: { result: data },
            },
          });
        } catch (toolErr) {
          const errMsg = toolErr instanceof Error ? toolErr.message : 'Workspace API call failed';
          toolOutputs.push({ tool: fnName, data: { error: errMsg } });
          responseParts.push({
            functionResponse: {
              id: call.id,
              name: fnName,
              response: { error: errMsg },
            },
          });
        }
      }
    }

    contents.push({ role: 'user', parts: responseParts });
  }

  if (toolOutputs.length === 0 && pendingActions.length === 0) {
    return { workspaceSummary: '', usedTools: [], pendingActions: [] };
  }

  const summaryParts: string[] = [];
  if (toolOutputs.length > 0) {
    summaryParts.push(
      `Live Google Workspace Tool Results (fetched with user permission):\n${JSON.stringify(
        toolOutputs,
        null,
        2
      ).slice(0, 14000)}`
    );
  }
  if (pendingActions.length > 0) {
    summaryParts.push(
      `Queued Mutating Actions Awaiting Explicit User Confirmation:\n${pendingActions
        .map((a) => `- ${a.title}: ${a.summary}`)
        .join('\n')}`
    );
  }

  return {
    workspaceSummary: summaryParts.join('\n\n'),
    usedTools: Array.from(new Set(usedTools)),
    pendingActions,
  };
}

// Multi-AI or Single-AI chat endpoint
app.post('/api/ai/chat', async (req, res) => {
  try {
    const {
      prompt,
      engineIds,
      history = [],
      preferredLanguage = 'English',
      attachment,
      customAssistants = [],
      contextUrls = [],
      useWorkspaceTools = false,
    } = req.body as {
      prompt?: string;
      engineIds?: string[];
      history?: Array<{ engineName: string; role: string; content: string }>;
      preferredLanguage?: string;
      attachment?: { mimeType: string; data: string; name?: string };
      customAssistants?: Array<{ id: string; name: string; directive: string }>;
      contextUrls?: string[];
      useWorkspaceTools?: boolean;
    };

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'A prompt is required.' });
      return;
    }

    const ai = getAiClient();
    const requestedIds =
      Array.isArray(engineIds) && engineIds.length > 0
        ? engineIds.slice(0, 6)
        : ['gemini-hydrogen'];

    const safeContextUrls = Array.isArray(contextUrls)
      ? contextUrls
          .filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u))
          .slice(0, 5)
      : [];

    const historyText = Array.isArray(history)
      ? history
          .slice(-8)
          .map((m) => `[${m.role === 'user' ? 'User' : m.engineName}]: ${m.content.slice(0, 800)}`)
          .join('\n')
      : '';

    const selectedEngines: Array<{ def: AiEngineDefinition; directive?: string }> = [];

    for (const id of requestedIds) {
      const builtIn = AI_ENGINES.find((e) => e.id === id);
      if (builtIn) {
        selectedEngines.push({ def: builtIn });
      } else {
        const custom = customAssistants.find((c) => c.id === id);
        if (custom) {
          selectedEngines.push({
            def: {
              id: custom.id,
              name: custom.name,
              shortName: custom.name.slice(0, 14),
              specialty: 'Connected custom assistant',
              model: 'gemini-4-hydrogen',
              thinkingLevel: 'MEDIUM',
              accentHue: '#0F766E',
              systemPrompt: `You are ${custom.name}, a specialized assistant connected by the user.`,
            },
            directive: custom.directive,
          });
        }
      }
    }

    if (selectedEngines.length === 0) {
      selectedEngines.push({ def: AI_ENGINES[0] });
    }

    const workspaceToken = extractBearerToken(req);
    let workspaceSummary = '';
    let usedTools: string[] = [];
    let pendingActions: PendingWorkspaceAction[] = [];

    if (useWorkspaceTools && workspaceToken) {
      const wsContext = await gatherWorkspaceToolContext(
        ai,
        prompt.trim(),
        historyText,
        workspaceToken
      );
      workspaceSummary = wsContext.workspaceSummary;
      usedTools = wsContext.usedTools;
      pendingActions = wsContext.pendingActions;
    }

    const enrichedPrompt = workspaceSummary
      ? `${prompt.trim()}\n\n${workspaceSummary}`
      : prompt.trim();

    const settled = await Promise.allSettled(
      selectedEngines.map((item) =>
        queryEngine(
          ai,
          item.def,
          enrichedPrompt,
          historyText,
          preferredLanguage,
          attachment,
          item.directive,
          safeContextUrls
        )
      )
    );

    const responses = settled.map((result, idx) => {
      const eng = selectedEngines[idx].def;
      if (result.status === 'fulfilled') {
        return { ...result.value, ok: true };
      }
      return {
        engineId: eng.id,
        engineName: eng.name,
        text: `Unable to reach ${eng.name}: ${
          result.reason instanceof Error ? result.reason.message : 'Upstream error'
        }`,
        latencyMs: 0,
        ok: false,
      };
    });

    const anyOk = responses.some((r) => r.ok);
    if (!anyOk) {
      res.status(502).json({ error: responses[0]?.text || 'All AI engines failed to respond.' });
      return;
    }

    res.json({ responses, usedTools, pendingActions });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to process AI chat request.';
    res.status(500).json({ error: message });
  }
});

// Master Summarizer Bot endpoint
app.post('/api/ai/summarize', async (req, res) => {
  try {
    const {
      question,
      answers,
      summarizerId = 'analytical-critic',
      preferredLanguage = 'English',
    } = req.body as {
      question?: string;
      answers?: Array<{ engineName: string; text: string }>;
      summarizerId?: string;
      preferredLanguage?: string;
    };

    if (!question || !Array.isArray(answers) || answers.length === 0) {
      res.status(400).json({ error: 'Question and AI answers are required to synthesize a master report.' });
      return;
    }

    const ai = getAiClient();
    const summarizer = AI_ENGINES.find((e) => e.id === summarizerId) || AI_ENGINES[1];

    const compiled = answers
      .map((a, i) => `--- AI ${i + 1}: ${a.engineName} ---\n${a.text}`)
      .join('\n\n');

    const prompt = `You are ${summarizer.name} acting as the Master Summarizer Bot for Aura AI Hub.
Compare every AI response below to the user's question, identify consensus and disagreements, determine which AI gave the strongest answer, and synthesize one definitive Master Report in ${preferredLanguage}.

User Question:
${question}

AI Responses:
${compiled}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bestEngine: {
              type: Type.STRING,
              description: 'Name of the AI engine that provided the strongest answer and a brief reason.',
            },
            consensusPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Key points where all or most AIs agree.',
            },
            keyDifferences: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Notable nuances, contradictions, or unique insights between AIs.',
            },
            masterVerdict: {
              type: Type.STRING,
              description: 'The single best synthesized answer combining the strongest parts of every AI.',
            },
            actionSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Concrete, prioritized next steps for the user.',
            },
          },
          required: ['bestEngine', 'consensusPoints', 'keyDifferences', 'masterVerdict', 'actionSteps'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({
      summarizerName: summarizer.name,
      report: parsed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate master report.';
    res.status(500).json({ error: message });
  }
});

// Real-time 100+ language translator endpoint
app.post('/api/ai/translate', async (req, res) => {
  try {
    const {
      text,
      sourceLanguage = 'Auto-detect',
      targetLanguage = 'Spanish',
    } = req.body as {
      text?: string;
      sourceLanguage?: string;
      targetLanguage?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Text to translate is required.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Translate the following text from ${sourceLanguage} to ${targetLanguage}. Provide natural, fluent phrasing plus phonetic/romanized reading if helpful.\n\nText:\n${text.trim()}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguage: { type: Type.STRING },
            translatedText: { type: Type.STRING },
            pronunciation: { type: Type.STRING },
            culturalNote: { type: Type.STRING },
          },
          required: ['detectedLanguage', 'translatedText', 'pronunciation', 'culturalNote'],
        },
      },
    });

    res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Translation failed.';
    res.status(500).json({ error: message });
  }
});

// Neural Text-to-Speech (Gemini 3.8 Flash Lite TTS -> unary 24kHz WAV)
app.post('/api/ai/tts', async (req, res) => {
  try {
    const {
      text,
      voiceName = 'Zephyr',
      style = 'Clear, warm, natural AI assistant',
    } = req.body as {
      text?: string;
      voiceName?: string;
      style?: string;
    };

    if (!text || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    const allowedVoices = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'];
    const safeVoice = allowedVoices.includes(voiceName) ? voiceName : 'Zephyr';

    const ttsAi = getTtsAiClient();
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.trim().slice(0, 1200),
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioBase64) {
      res.status(502).json({ error: 'No audio returned by TTS model.' });
      return;
    }

    res.json({ audioBase64, mimeType: 'audio/wav', voiceName: safeVoice });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS generation failed.';
    res.status(500).json({ error: message });
  }
});

// High-accuracy audio transcription (Gemini 3.5 Transcribe fallback when Web Speech API is unavailable)
app.post('/api/ai/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm' } = req.body as {
      audioBase64?: string;
      mimeType?: string;
    };

    if (!audioBase64) {
      res.status(400).json({ error: 'Audio data is required for transcription.' });
      return;
    }

    const ai = getAiClient();
    const cleanData = audioBase64.replace(/^data:[^;]+;base64,/, '');

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          { inlineData: { mimeType, data: cleanData } },
          { text: 'Transcribe this spoken audio accurately. Output only the spoken transcript.' },
        ],
      },
    });

    res.json({ transcript: (response.text ?? '').trim() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audio transcription failed.';
    res.status(500).json({ error: message });
  }
});

// Camera, Sign Language, OCR, AR HUD & Screen Vision interpreter endpoint
app.post('/api/ai/vision', async (req, res) => {
  try {
    const {
      imageBase64,
      mimeType = 'image/jpeg',
      mode = 'sign_language',
      prompt = '',
      targetLanguage = 'English',
    } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      mode?: 'sign_language' | 'screen_context' | 'ocr_document' | 'ar_hud' | 'general_vision';
      prompt?: string;
      targetLanguage?: string;
    };

    if (!imageBase64) {
      res.status(400).json({ error: 'An image frame is required.' });
      return;
    }

    const ai = getAiClient();
    const cleanData = imageBase64.replace(/^data:[^;]+;base64,/, '');

    let instruction = '';
    if (mode === 'sign_language') {
      instruction = `Analyze this camera frame carefully for Sign Language (ASL, ISL, BSL, or common hand gestures). Identify any visible handshape, fingerspelling, facial/body posture cue, or gesture meaning, translate it into natural ${targetLanguage}, and note any ambiguity if partially occluded. ${prompt}`;
    } else if (mode === 'screen_context') {
      instruction = `Analyze this shared screen capture. Summarize what the user is working on, detect any UI/code/form errors or key numbers, and suggest concrete next steps in ${targetLanguage}. ${prompt}`;
    } else if (mode === 'ocr_document') {
      instruction = `Extract and organize all readable text, tables, receipts, handwriting, or labels from this image cleanly, then provide a concise summary and translation if needed in ${targetLanguage}. ${prompt}`;
    } else if (mode === 'ar_hud') {
      instruction = `Act as a smart heads-up AR vision assistant. Identify the key objects, landmarks, products, or tools visible in the frame, list practical specs or actions for each, and answer any user question in ${targetLanguage}. ${prompt}`;
    } else {
      instruction = `Analyze this visual input thoroughly and answer in ${targetLanguage}: ${prompt || 'Describe what you see and provide helpful context.'}`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType, data: cleanData } },
          {
            text: `${instruction}\n\nReturn structured JSON with:
- "analysis": detailed formatted analysis
- "spokenSummary": a crisp 1-2 sentence spoken readout in ${targetLanguage}
- "detectedTags": up to 5 short keyword tags`,
          },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            analysis: { type: Type.STRING },
            spokenSummary: { type: Type.STRING },
            detectedTags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['analysis', 'spokenSummary', 'detectedTags'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      analysis?: string;
      spokenSummary?: string;
      detectedTags?: string[];
    };

    res.json({
      analysis: parsed.analysis || 'No visual interpretation returned.',
      spokenSummary: parsed.spokenSummary || parsed.analysis || '',
      detectedTags: Array.isArray(parsed.detectedTags) ? parsed.detectedTags : [],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Vision analysis failed.';
    res.status(500).json({ error: message });
  }
});

// Specialized Live Screen Game Coach (Minecraft, Fortnite, Roblox, Call of Duty, Chess & more)
app.post('/api/ai/game-coach', async (req, res) => {
  try {
    const {
      imageBase64,
      gameTitle = 'Chess',
      question = '',
      preferredLanguage = 'English',
    } = req.body as {
      imageBase64?: string;
      gameTitle?: string;
      question?: string;
      preferredLanguage?: string;
    };

    if (!imageBase64) {
      res.status(400).json({ error: 'A game screen frame is required.' });
      return;
    }

    const ai = getAiClient();
    const cleanData = imageBase64.replace(/^data:[^;]+;base64,/, '');

    const prompt = `You are a sharp, zero-fluff Live Screen Game Coach watching the user's ${gameTitle} screen frame.
Respond in ${preferredLanguage}.
${question ? `Player question: ${question}` : ''}

Instructions by game:
- If Chess: read the visible board/turn/threats carefully and give the strongest tactical move or plan.
- If Minecraft: read health/hunger/hotbar/coordinates/biome/mobs and advise immediate crafting, combat, or survival action.
- If Fortnite / Call of Duty / FPS: read storm/minimap/ammo/shield/cover and call out rotation, healing, positioning, or loadout optimization.
- If Roblox / Other: read current objective, hazards, UI clues, and optimal next move.

Note clearly that you provide real-time visual coaching while the player controls mouse/keyboard.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: cleanData } },
          { text: prompt },
        ],
      },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'Short 3-6 word tactical status.' },
            bestAction: { type: Type.STRING, description: 'Immediate recommended move or play.' },
            dangerAlert: { type: Type.STRING, description: 'Any immediate threat or warning, or None.' },
            spokenCallout: { type: Type.STRING, description: 'Crisp 1-sentence voice callout under 22 words.' },
          },
          required: ['headline', 'bestAction', 'dangerAlert', 'spokenCallout'],
        },
      },
    });

    res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Game coach analysis failed.';
    res.status(500).json({ error: message });
  }
});

// Voice intent parser for Jarvis 2.0 universal device, smart-home, and workflow automation
app.post('/api/ai/voice-intent', async (req, res) => {
  try {
    const {
      transcript,
      devices = [],
      workflows = [],
    } = req.body as {
      transcript?: string;
      devices?: Array<{ id: string; name: string; category: string; state: string; room: string }>;
      workflows?: Array<{ id: string; name: string; triggerPhrase: string }>;
    };

    if (!transcript || !transcript.trim()) {
      res.status(400).json({ error: 'Voice transcript is required.' });
      return;
    }

    const ai = getAiClient();
    const prompt = `Parse this spoken user command for Aura AI Hub (Jarvis-style universal assistant).
Available smart home & device settings:
${JSON.stringify(devices)}
Available workflow routines:
${JSON.stringify(workflows)}

User voice command: "${transcript.trim()}"

Choose the best actionType:
- "control_device": toggle/set a matching device or OS setting (return targetId, newState, optional newValue)
- "run_workflow": run a matching workflow routine (return targetId)
- "navigate": switch app view ("chat", "connect", "tools", "games", "vision", "translate", "devices", "privacy")
- "workspace_tool": query or perform an action in Google Calendar, Gmail, Drive, Docs, Sheets, Slides, Forms, Tasks, Contacts, Meet, or Classroom
- "toggle_theme": switch light/dark mode ("light" or "dark")
- "lock_vault": lock the user vault
- "translate": translate text (return textToTranslate, targetLanguage)
- "ask_ai": send the spoken query directly to the AI council`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            actionType: {
              type: Type.STRING,
              enum: [
                'control_device',
                'run_workflow',
                'navigate',
                'workspace_tool',
                'toggle_theme',
                'lock_vault',
                'translate',
                'ask_ai',
              ],
            },
            targetId: { type: Type.STRING },
            newState: { type: Type.STRING },
            newValue: { type: Type.NUMBER },
            destinationTab: { type: Type.STRING },
            themeMode: { type: Type.STRING },
            textToTranslate: { type: Type.STRING },
            targetLanguage: { type: Type.STRING },
            spokenReply: { type: Type.STRING },
          },
          required: ['actionType', 'spokenReply'],
        },
      },
    });

    res.json(JSON.parse((response.text ?? '{}').trim()));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Voice intent parsing failed.';
    res.status(500).json({ error: message });
  }
});

type LiveSessionHandle = Awaited<ReturnType<GoogleGenAI['live']['connect']>>;

const LIVE_CONTROL_DEVICE_TOOL: FunctionDeclaration = {
  name: 'control_device',
  description: 'Toggle or adjust one of the user smart home devices or OS settings.',
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      deviceId: { type: Type.STRING, description: 'Exact ID of the target device.' },
      newState: { type: Type.STRING, description: 'on, off, active, locked, or unlocked' },
      newValue: { type: Type.NUMBER, description: 'Optional numeric level such as brightness % or temperature.' },
    },
    required: ['deviceId', 'newState'],
  },
};

const LIVE_NAVIGATE_TOOL: FunctionDeclaration = {
  name: 'navigate_view',
  description: 'Navigate Aura AI Hub to another tab on screen.',
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      tab: {
        type: Type.STRING,
        description: 'One of: chat, connect, tools, games, vision, translate, devices, privacy',
      },
    },
    required: ['tab'],
  },
};

const LIVE_WORKSPACE_READ_TOOL: FunctionDeclaration = {
  name: 'read_workspace',
  description:
    'Read upcoming Calendar events, recent Gmail messages, Drive files, or Google Tasks when the user asks about their Google Workspace data.',
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description:
          'One of: calendar_list_events, gmail_list_messages, drive_search_files, tasks_list_items',
      },
      query: { type: Type.STRING, description: 'Optional search filter string.' },
    },
    required: ['action'],
  },
};

function attachLiveWebSocketServer(httpServer: http.Server) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let session: LiveSessionHandle | null = null;
    let sessionWorkspaceToken = '';
    let isClosed = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          text?: string;
          voiceName?: string;
          preferredLanguage?: string;
          proactiveVideo?: boolean;
          workspaceToken?: string;
          devices?: Array<{ id: string; name: string; state: string; room: string; value?: number }>;
          workflows?: Array<{ id: string; name: string; triggerPhrase: string }>;
        };

        if (msg.type === 'init') {
          if (session) return;
          const liveAi = getLiveAiClient();
          sessionWorkspaceToken = msg.workspaceToken || '';
          const allowedVoices = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'];
          const voiceName = allowedVoices.includes(msg.voiceName || '')
            ? msg.voiceName!
            : 'Zephyr';
          const lang = msg.preferredLanguage || 'English';
          const deviceContext = Array.isArray(msg.devices)
            ? msg.devices.map((d) => `${d.id}: ${d.name} (${d.room}, state=${d.state})`).join('; ')
            : 'None';

          const liveTools: FunctionDeclaration[] = [LIVE_CONTROL_DEVICE_TOOL, LIVE_NAVIGATE_TOOL];
          if (sessionWorkspaceToken) {
            liveTools.push(LIVE_WORKSPACE_READ_TOOL);
          }

          const config: Record<string, unknown> = {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            tools: [{ functionDeclarations: liveTools }],
            systemInstruction: `You are Aura Live, a responsive real-time multimodal voice and vision assistant inside Aura AI Hub. Speak naturally and concisely in ${lang}. If the user streams camera or screen frames, observe sign language gestures, objects, documents, or screen UI clearly. Available smart devices: ${deviceContext}.`,
          };

          if (msg.proactiveVideo) {
            config.proactivity = {
              proactiveAudio: true,
              proactiveVideo: true,
            };
          }

          session = await liveAi.live.connect({
            model: 'gemini-4-live',
            config,
            callbacks: {
              onopen: () => {
                safeSend({ type: 'ready', voiceName });
              },
              onmessage: async (message: LiveServerMessage) => {
                if (isClosed) return;
                const content = message.serverContent;

                if (content?.inputTranscription?.text) {
                  safeSend({
                    type: 'inputTranscript',
                    text: content.inputTranscription.text,
                  });
                }

                if (content?.outputTranscription?.text) {
                  safeSend({
                    type: 'outputTranscript',
                    text: content.outputTranscription.text,
                  });
                }

                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({ type: 'audio', data: part.inlineData.data });
                  }
                }

                if (content?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }

                if (content?.interactionStatus) {
                  safeSend({
                    type: 'status',
                    status:
                      content.interactionStatus === InteractionStatus.IN_PROGRESS
                        ? 'thinking'
                        : 'idle',
                  });
                }

                for (const call of message.toolCall?.functionCalls ?? []) {
                  const fnName = call.name || '';
                  const fnArgs = (call.args || {}) as Record<string, unknown>;
                  let toolResult: Record<string, unknown> = { ok: true };

                  if (fnName === 'control_device') {
                    safeSend({
                      type: 'clientAction',
                      actionType: 'control_device',
                      deviceId: fnArgs.deviceId,
                      newState: fnArgs.newState,
                      newValue: fnArgs.newValue,
                    });
                    toolResult = {
                      ok: true,
                      message: `Updated device ${String(fnArgs.deviceId || '')} to ${String(fnArgs.newState || '')}.`,
                    };
                  } else if (fnName === 'navigate_view') {
                    safeSend({
                      type: 'clientAction',
                      actionType: 'navigate',
                      tab: fnArgs.tab,
                    });
                    toolResult = { ok: true, navigatedTo: fnArgs.tab };
                  } else if (fnName === 'read_workspace') {
                    const wsAction = String(fnArgs.action || '');
                    const allowedReads = [
                      'calendar_list_events',
                      'gmail_list_messages',
                      'drive_search_files',
                      'tasks_list_items',
                    ];
                    if (!sessionWorkspaceToken || !allowedReads.includes(wsAction)) {
                      toolResult = { error: 'Google Workspace session is not connected or unsupported read action.' };
                    } else {
                      try {
                        const data = await executeWorkspaceAction(
                          wsAction,
                          fnArgs.query ? { q: fnArgs.query } : {},
                          sessionWorkspaceToken
                        );
                        toolResult = { result: data };
                      } catch (err) {
                        toolResult = {
                          error: err instanceof Error ? err.message : 'Workspace read failed.',
                        };
                      }
                    }
                  }

                  session?.sendToolResponse({
                    functionResponses: [
                      {
                        id: call.id,
                        name: fnName,
                        response: toolResult,
                      },
                    ],
                  });
                }
              },
              onerror: (err: unknown) => {
                safeSend({
                  type: 'error',
                  message: err instanceof Error ? err.message : 'Live session error occurred.',
                });
              },
              onclose: () => {
                safeSend({ type: 'closed' });
              },
            },
          });
          return;
        }

        if (!session) return;

        if (msg.type === 'audio' && msg.data) {
          session.sendRealtimeInput({
            audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.type === 'video' && msg.data) {
          const clean = msg.data.replace(/^data:[^;]+;base64,/, '');
          session.sendRealtimeInput({
            video: { data: clean, mimeType: 'image/jpeg' },
          });
        } else if (msg.type === 'text' && msg.text) {
          session.sendRealtimeInput({ text: msg.text });
        }
      } catch (err) {
        safeSend({
          type: 'error',
          message: err instanceof Error ? err.message : 'Failed to process live stream message.',
        });
      }
    });

    const cleanup = () => {
      isClosed = true;
      if (session) {
        try {
          session.close();
        } catch {
          // Ignore close cleanup errors
        }
        session = null;
      }
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });
}

async function startServer() {
  const httpServer = http.createServer(app);
  attachLiveWebSocketServer(httpServer);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aura AI Hub server listening on http://localhost:${PORT}`);
  });
}

startServer();
