export type AIProviderId =
  | "agnes"
  | "openai"
  | "deepseek"
  | "anthropic"
  | "gemini"
  | "custom";

export type AIProtocol = "openai" | "openai-responses" | "anthropic" | "gemini";

export interface AIProviderDefinition {
  id: AIProviderId;
  name: string;
  shortName: string;
  description: string;
  protocol: AIProtocol;
  baseUrl: string;
  defaultModel: string;
  models: Array<{ id: string; label: string }>;
}

export interface AIProviderConfig {
  providerId: AIProviderId;
  protocol: AIProtocol;
  baseUrl: string;
  model: string;
  apiKey?: string;
}

export const AI_PROVIDERS: AIProviderDefinition[] = [
  {
    id: "agnes",
    name: "Agnes AI",
    shortName: "Agnes",
    description: "默认服务，OpenAI Chat Completions 兼容",
    protocol: "openai",
    baseUrl: "https://api.agnes.ai/v1",
    defaultModel: "agnes-2.0-flash",
    models: [
      { id: "agnes-2.0-flash", label: "Agnes 2.0 Flash" },
      { id: "agnes-2.0", label: "Agnes 2.0" },
    ],
  },
  {
    id: "openai",
    name: "OpenAI",
    shortName: "OpenAI",
    description: "OpenAI 官方 Chat Completions 接口",
    protocol: "openai",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o mini" },
      { id: "gpt-4o", label: "GPT-4o" },
    ],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    shortName: "DeepSeek",
    description: "DeepSeek 官方 OpenAI 兼容接口",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-chat",
    models: [
      { id: "deepseek-chat", label: "DeepSeek Chat" },
      { id: "deepseek-reasoner", label: "DeepSeek Reasoner" },
    ],
  },
  {
    id: "anthropic",
    name: "Anthropic",
    shortName: "Claude",
    description: "Anthropic Messages 原生格式",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-haiku-latest",
    models: [
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku" },
      { id: "claude-3-5-sonnet-latest", label: "Claude 3.5 Sonnet" },
    ],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    shortName: "Gemini",
    description: "Gemini generateContent 原生格式",
    protocol: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-2.0-flash",
    models: [
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" },
      { id: "gemini-1.5-pro", label: "Gemini 1.5 Pro" },
    ],
  },
  {
    id: "custom",
    name: "自定义兼容服务",
    shortName: "自定义",
    description: "支持自定义 Base URL、模型和协议",
    protocol: "openai",
    baseUrl: "",
    defaultModel: "",
    models: [],
  },
];

export const DEFAULT_AI_PROVIDER_CONFIG: AIProviderConfig = {
  providerId: "agnes",
  protocol: "openai",
  baseUrl: "https://api.agnes.ai/v1",
  model: "agnes-2.0-flash",
};

export function getAIProvider(providerId: AIProviderId) {
  return AI_PROVIDERS.find((provider) => provider.id === providerId);
}
