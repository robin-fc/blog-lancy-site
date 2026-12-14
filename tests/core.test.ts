import type { JSONContent } from "@tiptap/react";
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { test } from "node:test";
async function run() {
const dom = new JSDOM("<!DOCTYPE html><body></body>");
Object.assign(globalThis, { window: dom.window, document: dom.window.document, DOMParser: dom.window.DOMParser });
const { sanitizeContent, markdownToHtml, htmlToMarkdown, plainText } = await import("../src/lib/content");
const { exportToWechatHTML, exportToStandaloneHTML, copyToClipboard } = await import("../src/lib/export");
const { builtInStylePacks } = await import("../src/lib/styles");
const { readLimitedJson, requestLayout } = await import("../src/lib/ai-client");
const { generateJSON, generateHTML } = await import("@tiptap/react");
const { default: StarterKit } = await import("@tiptap/starter-kit");
const { ArticleImage, ArticleVideo } = await import("../src/components/editor/media-nodes");
const { validateAIConfig } = await import("../src/lib/ai-providers");

test("清理恶意导入、事件、SVG、协议与 CSS，保留正文及安全链接", () => {
  const html = sanitizeContent('<p style="background:url(https://tracker.example);text-align:center" onclick=alert(1)>保留<strong>重点</strong></p><script>alert(1)</script><svg onload=alert(1)></svg><iframe src=https://bad.example></iframe><a href="jav&#x61;script:alert(1)">危险链接</a><img src=x onerror=alert(1)><a href="https://example.com">来源</a>');
  const doc = new DOMParser().parseFromString(html, "text/html");
  assert.equal(doc.querySelectorAll("script,iframe,svg,[onclick],[onerror]").length, 0);
  assert.equal(doc.querySelectorAll("img").length, 0);
  assert.equal(doc.querySelectorAll("a[href]").length, 1);
  assert.equal(doc.querySelector("p")?.style.textAlign, "center");
  assert.ok(!html.includes("tracker.example"));
  assert.ok(html.includes("<strong>重点</strong>"));
});

test("Markdown 列表、引用、链接与代码结构可导入导出", () => {
  const source = '# 标题\n\n## 小节\n\n- 第一项\n- **重点**\n\n> 引用\n\n[来源](https://example.com)\n\n```js\nconst x = 1;\n```';
  const html = markdownToHtml(source);
  const doc = new DOMParser().parseFromString(html, "text/html");
  assert.equal(doc.querySelectorAll("li").length, 2);
  assert.equal(doc.querySelectorAll("blockquote").length, 1);
  assert.equal(doc.querySelectorAll("pre code").length, 1);
  const restored = htmlToMarkdown(html);
  assert.match(restored, /## 小节/);
  assert.match(restored, /\*\*重点\*\*/);
  assert.match(restored, /\[来源\]\(https:\/\/example.com\)/);
  assert.match(restored, /```/);
  assert.ok(plainText(html).includes("第一项"));
});

test("全部版式的微信导出内联样式非空，无脚本和外部 CSS 依赖", () => {
  for (const pack of builtInStylePacks) {
    const output = exportToWechatHTML('<h1>标题 &lt;安全&gt;</h1><h2>小节</h2><p>正文<strong>重点</strong></p><ul><li>步骤</li></ul><img src="javascript:alert(1)">', pack.id);
    const doc = new DOMParser().parseFromString(output, "text/html");
    assert.equal(doc.querySelectorAll("style,script,link,img").length, 0);
    for (const tag of ["section", "h1", "h2", "p", "li", "strong"]) assert.ok(doc.querySelector(tag)?.getAttribute("style"), pack.id + ":" + tag);
    assert.equal(doc.querySelector("h1")?.textContent, "标题 <安全>");
  }
});

test("AI 配置在请求前拒绝无密钥、公网 HTTP 和私网地址，本地直连需显式选择", () => {
  const base = { providerId: "custom" as const, protocol: "openai" as const, baseUrl: "https://api.example.com/v1", model: "model-id", apiKey: "unit-test-only" };
  assert.equal(validateAIConfig(base), "");
  for (const url of ["http://api.example.com", "https://127.0.0.1", "https://169.254.169.254", "https://192.168.1.1", "https://[::1]", "https://user:pass@example.com", "https://api.example.com?key=secret"]) assert.ok(validateAIConfig({ ...base, baseUrl: url }), url);
  assert.ok(validateAIConfig({ ...base, apiKey: "" }));
  assert.equal(validateAIConfig({ ...base, baseUrl: "http://localhost:11434/v1", localDirect: true, apiKey: "" }), "");
});

test("旧剪贴板路径复制被拒绝时必须失败，不能报告成功", async () => {
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
  Object.defineProperty(document, "execCommand", { value: () => false, configurable: true });
  await assert.rejects(copyToClipboard("<p>测试正文</p>"));
  assert.equal(document.querySelectorAll('[contenteditable="true"]').length, 0);
});

test("模型异常大响应在解析前终止，含图片稿不外发", async () => {
  const huge = new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(300000)); controller.close(); } }));
  await assert.rejects(readLimitedJson(huge), /响应过大/);
  const result = await readLimitedJson(new Response('{"ok":true}'));
  assert.deepEqual(result, { ok: true });
  const config = { providerId: "custom" as const, protocol: "openai" as const, baseUrl: "https://api.example.com/v1", model: "test", apiKey: "unit-test-only" };
  await assert.rejects(requestLayout(config, '<p>图片正文</p><img src="https://example.com/a.png">', new AbortController().signal), /含图片/);
});

test("图片宽度、对齐、图注与视频位置经过 Tiptap / 清理 / Markdown 往返后保留", () => {
  const source = '<p>之前</p><figure data-moko-image="true" data-width="50" data-align="right"><img src="https://example.com/photo.png" alt="替代文字"><figcaption>图片说明</figcaption></figure><figure data-moko-video="true" data-video-src="https://example.com/clip.mp4" data-video-title="讲解视频"><p>视频位置</p></figure><p>之后</p>';
  const extensions = [StarterKit, ArticleImage, ArticleVideo];
  const json = generateJSON(sanitizeContent(source), extensions);
  const image = json.content?.find((node: JSONContent) => node.type === "image");
  const video = json.content?.find((node: JSONContent) => node.type === "articleVideo");
  assert.equal(image?.attrs?.src, "https://example.com/photo.png");
  assert.equal(image?.attrs?.caption, "图片说明");
  assert.equal(image?.attrs?.widthPercent, 50);
  assert.equal(image?.attrs?.alignment, "right");
  assert.equal(video?.attrs?.src, "https://example.com/clip.mp4");
  assert.equal(video?.attrs?.title, "讲解视频");
  const restored = generateHTML(json, extensions);
  const md = htmlToMarkdown(restored);
  const roundTrip = markdownToHtml(md);
  assert.match(roundTrip, /data-moko-video="true"/);
  assert.match(roundTrip, /图片说明/);
  assert.match(roundTrip, /data-width="50"/);
  assert.match(roundTrip, /data-align="right"/);
  assert.ok(roundTrip.indexOf("之前") < roundTrip.indexOf("讲解视频"));
  assert.ok(roundTrip.indexOf("讲解视频") < roundTrip.lastIndexOf("之后"));
});

test("微信导出保留视频待插入标记，网页导出使用播放器，危险视频与属性被清理", async () => {
  const source = '<figure data-moko-video="true" data-video-src="https://example.com/clip.mp4" data-video-title="演示"></figure><figure data-moko-image="true" data-width="75" data-align="left"><img src="https://example.com/photo.png"><figcaption>说明</figcaption></figure>';
  const wechat = new DOMParser().parseFromString(exportToWechatHTML(source, "academic"), "text/html");
  assert.equal(wechat.querySelectorAll("video,iframe").length, 0);
  assert.match(wechat.body.textContent || "", /视频待插入 1：演示/);
  assert.equal(wechat.querySelector<HTMLElement>('figure[data-moko-image]')?.style.width, "75%");
  const webpage = new DOMParser().parseFromString(await exportToStandaloneHTML(source, "academic"), "text/html");
  assert.equal(webpage.querySelector("video")?.getAttribute("src"), "https://example.com/clip.mp4");
  assert.ok(webpage.querySelector("video")?.hasAttribute("controls"));
  const malicious = sanitizeContent('<figure data-moko-video="true" data-video-src="javascript:alert(1)" onclick="alert(1)"></figure><video src="https://127.0.0.1/a.mp4" autoplay onerror="alert(1)"></video><iframe src="https://example.com/embed"></iframe>');
  assert.ok(!/javascript:|onclick|onerror|<video|<iframe|autoplay/.test(malicious));
});

}
void run();
