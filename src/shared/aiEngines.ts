export interface AiEngineDefinition {
  id: string;
  name: string;
  shortName: string;
  specialty: string;
  model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  useGoogleSearch?: boolean;
  accentHue: string;
  systemPrompt: string;
}

export interface PopularAiDirectoryItem {
  id: string;
  name: string;
  url: string;
  specialty: string;
  provider: string;
}

export const POPULAR_AI_CONNECTORS: PopularAiDirectoryItem[] = [
  {
    id: 'ext_google_gemini',
    name: 'Google Gemini',
    url: 'https://gemini.google.com/app',
    specialty: 'Google ecosystem, Workspace & multimodal assistant',
    provider: 'Google',
  },
  {
    id: 'ext_chatgpt',
    name: 'ChatGPT',
    url: 'https://chatgpt.com/',
    specialty: 'General reasoning, coding & conversational synthesis',
    provider: 'OpenAI',
  },
  {
    id: 'ext_claude',
    name: 'Claude',
    url: 'https://claude.ai/new',
    specialty: 'Long-context writing, analysis & nuanced critique',
    provider: 'Anthropic',
  },
  {
    id: 'ext_perplexity',
    name: 'Perplexity',
    url: 'https://www.perplexity.ai/',
    specialty: 'Live web research & cited answers',
    provider: 'Perplexity',
  },
  {
    id: 'ext_notebooklm',
    name: 'NotebookLM',
    url: 'https://notebooklm.google.com/',
    specialty: 'Source-grounded notebooks & study synthesis',
    provider: 'Google',
  },
  {
    id: 'ext_copilot',
    name: 'Microsoft Copilot',
    url: 'https://copilot.microsoft.com/',
    specialty: 'Microsoft 365 & Windows companion workflows',
    provider: 'Microsoft',
  },
  {
    id: 'ext_mistral',
    name: 'Mistral Le Chat',
    url: 'https://chat.mistral.ai/',
    specialty: 'Fast European open-weight & multilingual reasoning',
    provider: 'Mistral',
  },
  {
    id: 'ext_deepseek',
    name: 'DeepSeek',
    url: 'https://chat.deepseek.com/',
    specialty: 'Step-by-step math, code & technical logic',
    provider: 'DeepSeek',
  },
];

export const AI_ENGINES: AiEngineDefinition[] = [
  {
    id: 'gemini-hydrogen',
    name: 'Gemini Core',
    shortName: 'Gemini',
    specialty: 'General synthesis & Google context',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    accentHue: '#0F766E',
    systemPrompt:
      'You are Gemini Core inside Aura AI Hub. Deliver accurate, well-structured, directly actionable answers grounded in clear reasoning.',
  },
  {
    id: 'web-researcher',
    name: 'Google Search Grounded',
    shortName: 'Web Search',
    specialty: 'Live Google Search citations & current facts',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    useGoogleSearch: true,
    accentHue: '#0284C7',
    systemPrompt:
      'You are a live web-grounded research AI inside Aura AI Hub. Use Google Search to verify current facts and provide crisp, well-cited answers.',
  },
  {
    id: 'analytical-critic',
    name: 'Deep Reasoner',
    shortName: 'Reasoner',
    specialty: 'First-principles logic & edge cases',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'HIGH',
    accentHue: '#1D4ED8',
    systemPrompt:
      'You are Deep Reasoner inside Aura AI Hub. Analyze the prompt from first principles, surface hidden assumptions, compare trade-offs, and provide a rigorous conclusion.',
  },
  {
    id: 'systems-architect',
    name: 'Systems & Code',
    shortName: 'Systems',
    specialty: 'Engineering, OS workflows & automation',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'MEDIUM',
    accentHue: '#4338CA',
    systemPrompt:
      'You are Systems & Code inside Aura AI Hub. Prioritize technical precision, clean implementation details, security, and practical workflow automation.',
  },
  {
    id: 'creative-strategist',
    name: 'Executive Strategist',
    shortName: 'Strategist',
    specialty: 'Concise action plans & communication',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'MEDIUM',
    accentHue: '#B45309',
    systemPrompt:
      'You are Executive Strategist inside Aura AI Hub. Distill complex questions into crisp priorities, clear framing, and immediate next steps.',
  },
  {
    id: 'polyglot-accessibility',
    name: 'Polyglot & Vision',
    shortName: 'Polyglot',
    specialty: '100+ languages & accessibility clarity',
    model: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    accentHue: '#6D28D9',
    systemPrompt:
      'You are Polyglot & Vision inside Aura AI Hub. Respond with global cultural awareness, plain-language clarity, and inclusive accessibility.',
  },
  {
    id: 'flash-lite',
    name: 'Instant Pulse',
    shortName: 'Pulse',
    specialty: 'Rapid direct facts & concise answers',
    model: 'gemini-3.5-flash-lite',
    accentHue: '#334155',
    systemPrompt:
      'You are Instant Pulse inside Aura AI Hub. Be extraordinarily concise, accurate, and fast to scan in under 120 words whenever possible.',
  },
];

export const SUPPORTED_LANGUAGES: string[] = [
  'English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch', 'Russian',
  'Chinese (Simplified)', 'Chinese (Traditional)', 'Japanese', 'Korean', 'Hindi', 'Bengali',
  'Telugu', 'Tamil', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam', 'Punjabi', 'Urdu',
  'Arabic', 'Turkish', 'Persian (Farsi)', 'Hebrew', 'Vietnamese', 'Thai', 'Indonesian',
  'Malay', 'Filipino (Tagalog)', 'Burmese', 'Khmer', 'Lao', 'Nepali', 'Sinhala',
  'Swahili', 'Amharic', 'Yoruba', 'Igbo', 'Hausa', 'Zulu', 'Xhosa', 'Somali',
  'Afrikaans', 'Polish', 'Ukrainian', 'Czech', 'Slovak', 'Hungarian', 'Romanian',
  'Bulgarian', 'Greek', 'Swedish', 'Norwegian', 'Danish', 'Finnish', 'Icelandic',
  'Estonian', 'Latvian', 'Lithuanian', 'Croatian', 'Serbian', 'Slovenian', 'Bosnian',
  'Albanian', 'Macedonian', 'Georgian', 'Armenian', 'Azerbaijani', 'Kazakh', 'Uzbek',
  'Kyrgyz', 'Tajik', 'Turkmen', 'Mongolian', 'Tibetan', 'Pashto', 'Kurdish', 'Sindhi',
  'Assamese', 'Odia', 'Sanskrit', 'Maithili', 'Santali', 'Kashmiri', 'Konkani',
  'Catalan', 'Basque', 'Galician', 'Welsh', 'Irish', 'Scottish Gaelic', 'Maltese',
  'Luxembourgish', 'Belarusian', 'Moldovan', 'Yiddish', 'Esperanto', 'Latin',
  'Hawaiian', 'Maori', 'Samoan', 'Tongan', 'Fijian', 'Cebuano', 'Javanese', 'Sundanese',
  'Hmong', 'Malagasy', 'Kinyarwanda', 'Shona', 'Chichewa', 'Tigrinya', 'Oromo',
  'Guarani', 'Quechua', 'Aymara', 'Nahuatl', 'Haitian Creole', 'Jamaican Patois',
];

export interface MasterReportData {
  bestEngine: string;
  consensusPoints: string[];
  keyDifferences: string[];
  masterVerdict: string;
  actionSteps: string[];
}
