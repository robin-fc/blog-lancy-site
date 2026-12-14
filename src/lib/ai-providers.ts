export type AIProviderId = "openai" | "deepseek" | "custom";
export type AIProtocol = "openai";
export interface AIProviderConfig {
  providerId: AIProviderId;
  protocol: AIProtocol;
  baseUrl: string;
  model: string;
  apiKey?: string;
  localDirect?: boolean;
}
export const AI_PROVIDERS = [
  { id: "openai" as const, shortName: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  { id: "deepseek" as const, shortName: "DeepSeek", baseUrl: "https://api.deepseek.com" },
  { id: "custom" as const, shortName: "自定义兼容服务", baseUrl: "" },
];
export const DEFAULT_AI_PROVIDER_CONFIG: AIProviderConfig = { providerId: "custom", protocol: "openai", baseUrl: "", model: "" };
export function getAIProvider(id: AIProviderId) { return AI_PROVIDERS.find((item) => item.id === id); }

export function validateAIConfig(config: AIProviderConfig): string {
  if (!getAIProvider(config.providerId) || config.protocol !== "openai") return "仅支持 OpenAI Chat Completions 兼容协议";
  if (!config.model.trim()) return "请填写模型名称";
  let url: URL;
  try { url = new URL(config.baseUrl); } catch { return "请填写有效的 Base URL"; }
  if (url.username || url.password || url.search || url.hash) return "Base URL 不得包含凭据、查询参数或片段";
  const host = url.hostname.toLowerCase();
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(host);
  if (config.localDirect) {
    if (!loopback || !["http:", "https:"].includes(url.protocol)) return "本地直连仅支持 localhost、127.0.0.1 或 [::1]";
  } else {
    if (url.protocol !== "https:") return "公开接口必须使用 HTTPS";
    if (loopback || !host.includes(".") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost") || host.includes(":") || /^(0|10|127|169\.254|192\.168|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(host)) return "公开接口不允许私有或本机地址；本地模型请选择本地直连";
    if (!config.apiKey?.trim()) return "请填写 API Key（仅保留在页面内存中）";
  }
  if (/[\r\n]/.test(config.apiKey || "")) return "API Key 格式无效";
  return "";
}
