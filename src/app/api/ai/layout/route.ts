import { NextRequest, NextResponse } from "next/server";
import type { AIProviderConfig } from "@/lib/ai-providers";
import { callAIProvider } from "@/lib/ai-provider-server";

const templateInstructions: Record<string, string> = {
  "minimal-bw":
    "极简黑白：结构简洁、留白充足、标题短而准确，少量加粗，不添加装饰性符号。",
  magazine:
    "杂志风：开头有导语，段落节奏丰富，二级标题具有刊物感，可提炼一处克制的引用。",
  lively:
    "活泼多彩：语气轻快，段落短，列表清楚，可少量使用自然的 Emoji，但不得堆砌。",
  academic:
    "学术严谨：保留论证顺序和事实限定，标题清晰，术语准确，适合知识与研究内容。",
  "night-reading":
    "夜读情感：短句和停顿较多，情绪克制，适合故事和随笔，不虚构细节。",
};

const systemPrompt = [
  "你是一名专业的中文公众号编辑。你的任务是把用户原稿整理成可以继续编辑的公众号文章。",
  "",
  "必须遵守：",
  "1. 不改变原意，不杜撰事实、数据、案例、人物或结论。",
  "2. 可以修正明显错别字、标点和病句，可以拆分长段落、增加准确的小标题。",
  "3. 保留全部有信息价值的内容，不要把长文擅自缩成摘要。",
  "4. 输出干净的语义 HTML，只允许：p、h2、h3、strong、em、blockquote、ul、ol、li、hr、a、br。",
  "5. 不输出 h1、style、class、script、iframe、图片或 Markdown 代码块。",
  "6. 强调内容不超过全文 15%，二级标题不超过 12 个。",
  "7. 只输出 JSON，不要解释，不要使用 markdown 围栏。",
  "",
  "JSON 格式：",
  '{ "title": "准确、克制的文章标题", "html": "<p>排版后的正文</p>", "summary": "一句话说明本次排版策略", "changes": ["调整项1", "调整项2"] }',
].join("\n");

function stripUnsafeHtml(html: string) {
  return html
    .replace(/<(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed|form)[^>]*\/?>/gi, "")
    .replace(/\son\w+\s*=\s*(["']).*?\1/gi, "")
    .replace(/\s(href|src)\s*=\s*(["'])\s*javascript:.*?\2/gi, "");
}

function parseModelResult(rawText: string, fallbackTitle: string) {
  const cleaned = rawText
    .replace(/^\x60{3}(?:json|html)?\s*/i, "")
    .replace(/\s*\x60{3}$/i, "")
    .trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
      return {
        title: String(parsed.title || fallbackTitle || "未命名文章").slice(0, 120),
        html: stripUnsafeHtml(String(parsed.html || "")),
        summary: String(parsed.summary || "已按所选版式整理文章").slice(0, 240),
        changes: Array.isArray(parsed.changes)
          ? parsed.changes.map((item: unknown) => String(item)).slice(0, 8)
          : [],
      };
    } catch {
      // 部分兼容服务会忽略 JSON 指令，下面尝试直接接收 HTML。
    }
  }

  if (/<(?:p|h2|h3|blockquote|ul|ol)\b/i.test(cleaned)) {
    return {
      title: fallbackTitle || "未命名文章",
      html: stripUnsafeHtml(cleaned),
      summary: "服务商返回了 HTML，已按兼容模式接收",
      changes: ["兼容 HTML 响应格式"],
    };
  }
  throw new Error("AI 返回格式无法解析，请更换模型或兼容协议");
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      title?: string;
      content?: string;
      templateId?: string;
      provider?: AIProviderConfig;
    };
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    const templateId = String(body.templateId || "minimal-bw");

    if (!content || content.replace(/<[^>]+>/g, "").trim().length < 10) {
      return NextResponse.json({ error: "请至少输入 10 个字的正文" }, { status: 400 });
    }
    if (content.length > 60000) {
      return NextResponse.json({ error: "单次排版最多支持 60000 个字符" }, { status: 400 });
    }
    if (!body.provider) {
      return NextResponse.json({ error: "缺少 AI 服务商配置" }, { status: 400 });
    }

    const startedAt = Date.now();
    const template =
      templateInstructions[templateId] || templateInstructions["minimal-bw"];
    const result = await callAIProvider(body.provider, [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content:
          "目标版式：" +
          template +
          "\n\n当前标题：" +
          (title || "未提供，请根据正文拟定") +
          "\n\n原稿如下：\n" +
          content,
      },
    ]);
    const parsed = parseModelResult(result.text, title);
    if (!parsed.html.trim()) throw new Error("AI 未返回正文内容");

    return NextResponse.json({
      ...parsed,
      provider: result.provider,
      model: result.model,
      durationMs: Date.now() - startedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI 排版失败";
    const status = /请填写|不支持|格式无效|不允许|必须使用/.test(message) ? 400 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
