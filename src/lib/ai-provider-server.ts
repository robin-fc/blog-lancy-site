import type {
  AIProtocol,
  AIProviderConfig,
  AIProviderId,
} from "@/lib/ai-providers";
import { getAIProvider } from "@/lib/ai-providers";

interface ProviderMessage {
  role: "system" | "user";
  content: string;
}

interface ProviderCallResult {
  text: string;
  provider: AIProviderId;
  model: string;
}

interface ProviderTextPart {
  text?: string;
  content?: string;
}

interface GenericProviderPayload {
  choices?: Array<{ message?: { content?: string | ProviderTextPart[] } }>;
  output_text?: string;
  output?: string | Array<{ content?: ProviderTextPart[] }>;
  content?: ProviderTextPart[];
  candidates?: Array<{ content?: { parts?: ProviderTextPart[] } }>;
  text?: string;
  response?: string;
}

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, "");
}

function validateBaseUrl(value: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Base URL 格式无效");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Base URL 必须使用 HTTPS");
  }
  if (
    parsed.username ||
    parsed.password ||
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "::1" ||
    /^10\./.test(parsed.hostname) ||
    /^192\.168\./.test(parsed.hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(parsed.hostname)
  ) {
    throw new Error("Base URL 不允许指向本机或私有网络");
  }
}

function joinEndpoint(baseUrl: string, endpoint: string) {
  if (baseUrl.endsWith(endpoint)) return baseUrl;
  return baseUrl + endpoint;
}

function extractText(payload: unknown): string {
  const data = payload as GenericProviderPayload;
  const chatContent = data?.choices?.[0]?.message?.content;
  if (typeof chatContent === "string") return chatContent;
  if (Array.isArray(chatContent)) {
    return chatContent
      .map((part) => part?.text || part?.content || "")
      .filter(Boolean)
      .join("\n");
  }

  if (typeof data?.output_text === "string") return data.output_text;
  if (Array.isArray(data?.output)) {
    return data.output
      .flatMap((item) => item?.content || [])
      .map((part) => part?.text || part?.content || "")
      .filter(Boolean)
      .join("\n");
  }

  if (Array.isArray(data?.content)) {
    return data.content
      .map((part) => part?.text || part?.content || "")
      .filter(Boolean)
      .join("\n");
  }

  const geminiParts = data?.candidates?.[0]?.content?.parts;
  if (Array.isArray(geminiParts)) {
    return geminiParts.map((part) => part?.text || "").filter(Boolean).join("\n");
  }

  if (typeof data?.text === "string") return data.text;
  if (typeof data?.response === "string") return data.response;
  if (typeof data?.output === "string") return data.output;
  return "";
}

function buildRequest(
  protocol: AIProtocol,
  model: string,
  messages: ProviderMessage[],
) {
  const system = messages.find((message) => message.role === "system")?.content || "";
  const user = messages.find((message) => message.role === "user")?.content || "";

  if (protocol === "anthropic") {
    return {
      model,
      max_tokens: 8192,
      temperature: 0.25,
      system,
      messages: [{ role: "user", content: user }],
    };
  }

  if (protocol === "gemini") {
    return {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    };
  }

  if (protocol === "openai-responses") {
    return {
      model,
      input: messages,
      temperature: 0.25,
      max_output_tokens: 8192,
    };
  }

  return {
    model,
    messages,
    temperature: 0.25,
    max_tokens: 8192,
  };
}

export async function callAIProvider(
  requestedConfig: AIProviderConfig,
  messages: ProviderMessage[],
): Promise<ProviderCallResult> {
  const definition = getAIProvider(requestedConfig.providerId);
  if (!definition) throw new Error("不支持的 AI 服务商");

  const protocol =
    requestedConfig.providerId === "custom"
      ? requestedConfig.protocol
      : definition.protocol;
  const apiKey = requestedConfig.apiKey?.trim();
  const baseUrl = normalizeBaseUrl(
    requestedConfig.baseUrl?.trim() || definition.baseUrl,
  );
  const model =
    requestedConfig.model?.trim() || definition.defaultModel;

  if (!apiKey) {
    throw new Error("请填写 " + definition.shortName + " API Key");
  }
  if (!baseUrl) throw new Error("请填写 Base URL");
  if (!model) throw new Error("请填写模型名称");
  validateBaseUrl(baseUrl);

  let url = "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (protocol === "anthropic") {
    url = joinEndpoint(baseUrl, "/messages");
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
  } else if (protocol === "gemini") {
    url =
      baseUrl +
      "/models/" +
      encodeURIComponent(model) +
      ":generateContent";
    headers["x-goog-api-key"] = apiKey;
  } else if (protocol === "openai-responses") {
    url = joinEndpoint(baseUrl, "/responses");
    headers.Authorization = "Bearer " + apiKey;
  } else {
    url = joinEndpoint(baseUrl, "/chat/completions");
    headers.Authorization = "Bearer " + apiKey;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(buildRequest(protocol, model, messages)),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const responseText = await response.text();
      const shortMessage = responseText.replace(/\s+/g, " ").slice(0, 240);
      throw new Error(
        definition.shortName +
          " 请求失败（" +
          response.status +
          "）" +
          (shortMessage ? "：" + shortMessage : ""),
      );
    }

    const payload = await response.json();
    const text = extractText(payload);
    if (!text.trim()) throw new Error(definition.shortName + " 返回了空内容");

    return { text, provider: requestedConfig.providerId, model };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(definition.shortName + " 请求超时，请稍后重试");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
