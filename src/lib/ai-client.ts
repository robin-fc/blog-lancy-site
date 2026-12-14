import { plainText, sanitizeContent } from "@/lib/content";
import { validateAIConfig, type AIProviderConfig } from "@/lib/ai-providers";

export async function readLimitedJson(response: Response, maxBytes = 256000): Promise<unknown> {
  if (Number(response.headers.get("content-length")) > maxBytes) throw new Error("接口响应过大，已停止接收");
  if (!response.body) throw new Error("接口返回了空响应");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new Error("接口响应过大，已停止接收"); }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    try { return JSON.parse(text); } catch { throw new Error("接口返回的内容不是有效 JSON"); }
  } finally { reader.releaseLock(); }
}

export async function requestLayout(config: AIProviderConfig, content: string, signal: AbortSignal): Promise<string> {
  const invalid = validateAIConfig(config);
  if (invalid) throw new Error(invalid);
  if (/data-moko-video/i.test(content)) throw new Error("含视频稿件暂不支持全文 AI 辅助，避免丢失素材位置；请先整理文字再插入视频");
  if (/<img\b/i.test(content)) throw new Error("含图片稿件暂不支持全文 AI 辅助，以免改变图片位置。请先整理文字再插入图片；本地排版和导出照常可用");
  if (content.length > 60000) throw new Error("单次辅助最多支持 60000 个字符");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey?.trim()) headers.Authorization = "Bearer " + config.apiKey.trim();
  let response: Response;
  try {
    response = await fetch(config.baseUrl.trim().replace(/\/+$/, "") + "/chat/completions", {
      method: "POST", headers, signal, redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
      body: JSON.stringify({
        model: config.model.trim(),
        messages: [
          { role: "system", content: "你是中文公众号编辑。整理原稿段落、修正错字、增加准确小标题，不删减信息、不添加原稿之外的事实。只返回 HTML 正文，允许 p h2 h3 strong em blockquote ul ol li a br pre code，不返回标题、样式、脚本或解释。" },
          { role: "user", content: sanitizeContent(content) },
        ],
      }),
    });
  } catch {
    if (signal.aborted) throw new Error("已取消请求，原稿保持不变");
    throw new Error("连接失败：请检查地址、网络和接口的 CORS 许可；可修改配置后重试");
  }
  // Do not reflect upstream bodies: they may echo credentials or private content.
  if (!response.ok) throw new Error("接口返回 HTTP " + response.status + "，请检查模型、密钥与余额后重试");
  const data = await readLimitedJson(response) as { choices?: { message?: { content?: unknown } }[] };
  const raw = data.choices?.[0]?.message?.content;
  if (typeof raw !== "string" || !raw.trim()) throw new Error("接口未返回有效文本，请确认支持 Chat Completions");
  if (raw.length > 60000) throw new Error("模型正文超过 60000 字符，请缩小原稿后重试");
  if (config.apiKey && raw.includes(config.apiKey)) throw new Error("接口响应包含敏感配置，已丢弃结果");
  const html = sanitizeContent(raw.replace(/^`{3}(?:html)?\s*/i, "").replace(/\s*`{3}$/i, ""));
  if (config.apiKey && (html.includes(config.apiKey) || plainText(html).includes(config.apiKey))) throw new Error("接口响应包含敏感配置，已丢弃结果");
  if (!html.replace(/<[^>]*>/g, "").trim()) throw new Error("接口返回的正文为空，请重试");
  return html;
}
