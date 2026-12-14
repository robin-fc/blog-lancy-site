"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { TiptapEditor } from "@/components/editor/tiptap-editor";
import { MediaPublishPanel } from "@/components/editor/media-publish-panel";
import { PhonePreview } from "@/components/editor/phone-preview";
import { AIProviderDialog } from "@/components/editor/ai-provider-dialog";
import { builtInStylePacks } from "@/lib/styles";
import { escapeHtml, htmlToMarkdown, markdownToHtml, plainText, sanitizeContent } from "@/lib/content";
import { copyToClipboard, downloadFile, exportToWechatHTML, exportToStandaloneHTML } from "@/lib/export";
import { DEFAULT_AI_PROVIDER_CONFIG, validateAIConfig } from "@/lib/ai-providers";
import { requestLayout } from "@/lib/ai-client";

type Draft = { title: string; content: string; stylePackId: string; updatedAt: string };
const emptyDraft: Draft = { title: "", content: "", stylePackId: "minimal-bw", updatedAt: "" };
const sample: Draft = { ...emptyDraft, title: "示例：让文字更容易读下去", content: "<p>这是可编辑的示例稿。你可以用自己的文章替换它。</p><h2>先整理结构，再选择版式</h2><p>每个段落只讲一件事。用<strong>少量加粗</strong>标出重点，让读者在手机上也能轻松浏览。</p><blockquote><p>预览与微信导出使用同一份内联样式。</p></blockquote><h2>发布前检查</h2><ul><li><p>核对事实、链接与图片版权</p></li><li><p>复制到公众号后台后再检查一次图片和格式</p></li></ul>" };
const storageKey = "moko-workspace-v1";
function readDraft(value: unknown): Draft {
  if (!value || typeof value !== "object") throw new Error("草稿文件格式无效");
  const d = value as Partial<Draft>;
  if (typeof d.title !== "string" || typeof d.content !== "string" || d.content.length > 6000000) throw new Error("草稿缺少标题或正文，或内容过大");
  return { title: d.title.slice(0, 200), content: sanitizeContent(d.content), stylePackId: builtInStylePacks.some((s) => s.id === d.stylePackId) ? d.stylePackId! : "minimal-bw", updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : "" };
}

export default function EditorWorkspace() {
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [backups, setBackups] = useState<Draft[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState("正在读取草稿…");
  const [message, setMessage] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [config, setConfig] = useState(DEFAULT_AI_PROVIDER_CONFIG);
  const [busy, setBusy] = useState(false);
  const [candidate, setCandidate] = useState<{ html: string; source: string } | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const savedRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const data = JSON.parse(raw);
          setDraft(readDraft(data.draft));
          setBackups(Array.isArray(data.backups) ? data.backups.slice(0, 5).map(readDraft) : []);
          setMessage("已恢复本机草稿。共享设备请在使用后清除本机数据。");
        } else {
          const old = localStorage.getItem("blog-editor-storage");
          if (old) { setDraft(readDraft(JSON.parse(old).state)); setMessage("已读取旧版本机草稿"); }
          const style = new URLSearchParams(window.location.search).get("style");
          if (style && builtInStylePacks.some((s) => s.id === style)) setDraft((d) => ({ ...d, stylePackId: style }));
        }
      } catch { setMessage("本机草稿无法读取。请先导入备份或开始编辑；原存储不会在本次页面中被覆盖。"); setSaveState("恢复失败，请下载备份"); return; }
      setLoaded(true);
    }, 0);
    return () => { window.clearTimeout(timer); requestRef.current?.abort(); };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    savedRef.current = false;
    const timer = window.setTimeout(() => {
      try {
        const updatedAt = new Date().toISOString();
        localStorage.setItem(storageKey, JSON.stringify({ draft: { ...draft, updatedAt }, backups }));
        savedRef.current = true;
        setSaveState("已保存到本机 · " + new Date(updatedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }));
      } catch { setSaveState("保存失败：存储空间不足或被禁用，请下载备份"); }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft, backups, loaded]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (!savedRef.current) { event.preventDefault(); event.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const update = (patch: Partial<Draft>) => { savedRef.current = false; setSaveState("保存中…"); setDraft((d) => ({ ...d, ...patch })); };
  const replace = (next: Draft) => {
    if (draft.content || draft.title) setBackups((items) => [{ ...draft, updatedAt: new Date().toISOString() }, ...items].slice(0, 5));
    update({ ...next, content: sanitizeContent(next.content) });
    setCandidate(null);
    setMessage("已替换当前稿；可从「恢复备份」找回替换前版本。");
  };
  const fullContent = "<h1>" + escapeHtml(draft.title || "未命名文章") + "</h1>" + draft.content;
  const hasContent = !!draft.content.replace(/<p><\/p>|\s/g, "");
  const wordCount = loaded ? plainText(draft.content).replace(/\s/g, "").length : 0;
  const filename = (draft.title || "未命名文章").replace(/[\\/:*?"<>|]/g, "-").slice(0, 100);
  const download = (format: "html" | "md" | "json") => {
    const text = format === "html" ? exportToWechatHTML(fullContent, draft.stylePackId) : format === "md" ? htmlToMarkdown(fullContent) : JSON.stringify({ version: 1, draft, backups }, null, 2);
    downloadFile(text, filename + "." + format, format === "html" ? "text/html" : format === "md" ? "text/markdown" : "application/json");
    setMessage("已发起文件下载，请在浏览器下载列表中确认。");
  };
  const downloadStandalone = async () => {
    setExportBusy(true);
    try {
      const html = await exportToStandaloneHTML(fullContent, draft.stylePackId);
      downloadFile(html, filename + "-网页含视频.html");
      setMessage("已发起网页 HTML 下载。本地视频嵌入此文件；此格式用于网页查看，不是公众号原生视频上传。");
    } catch (error) { setMessage(error instanceof Error ? error.message : "视频 HTML 导出失败，请重试"); }
    finally { setExportBusy(false); }
  };
  const copy = async () => {
    try { await copyToClipboard(exportToWechatHTML(fullContent, draft.stylePackId)); setCopyFailed(false); setMessage("已复制富文本。请粘贴到公众号后台；若有视频，请按“视频待插入”标记在后台插入视频，再删除提示。图片须逐项核对。"); }
    catch { setCopyFailed(true); setMessage("复制未成功：浏览器未允许剪贴板操作。请下载 HTML，打开后选中正文并复制。"); }
  };
  const importMarkdown = () => {
    if (!markdown.trim()) { setMessage("请先粘贴 Markdown 内容"); return; }
    if (markdown.length > 300000) { setMessage("Markdown 最多支持 30 万字符，请拆分后导入"); return; }
    const doc = new DOMParser().parseFromString(markdownToHtml(markdown), "text/html");
    const first = doc.body.firstElementChild;
    const title = first?.tagName === "H1" ? first.textContent || "" : draft.title;
    if (first?.tagName === "H1") first.remove();
    replace({ ...draft, title, content: doc.body.innerHTML });
    setImportOpen(false);
    setMarkdown("");
  };
  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 6000000) throw new Error("文件不能超过 6 MB");
      const text = await file.text();
      if (file.name.toLowerCase().endsWith(".json")) {
        const data = JSON.parse(text);
        replace(readDraft(data.draft || data));
      } else { setMarkdown(text); setImportOpen(true); }
    } catch { setMessage("导入失败：请选择有效的 Markdown 或墨刻 JSON 草稿备份（不超过 6 MB）"); }
  };
  const generate = async () => {
    const invalid = validateAIConfig(config);
    if (invalid) { setMessage(invalid + "，请展开「配置可选 AI 辅助」"); return; }
    if (wordCount < 10) { setMessage("请先输入至少 10 个字的正文"); return; }
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true); setCandidate(null);
    const timer = window.setTimeout(() => controller.abort(), 60000);
    try {
      const html = await requestLayout(config, draft.content, controller.signal);
      if (!controller.signal.aborted) { setCandidate({ html, source: draft.content }); setMessage("结果已生成预览，原稿保持不变。请核对后应用。"); }
    } catch (error) { setMessage(controller.signal.aborted ? "请求已取消或超时，原稿保持不变；可重试" : error instanceof Error ? error.message : "请求失败，请重试"); }
    finally { window.clearTimeout(timer); requestRef.current = null; setBusy(false); }
  };

  return <div className="min-h-screen"><Header /><main id="main-content" className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-2xl font-semibold">文章创作台</h1><p className="mt-2 text-xs text-[#62655d]" role="status">{saveState} · {wordCount} 字 · 无需登录</p></div>
      <div className="flex flex-wrap gap-2">
        <button className="tool-button" disabled={!loaded} onClick={() => replace(emptyDraft)}>新建空白稿</button>
        <button className="tool-button" disabled={!loaded} onClick={() => setImportOpen((v) => !v)}>导入 Markdown</button>
        <button className="tool-button" disabled={!loaded} onClick={() => fileRef.current?.click()}>打开文件</button>
        <button className="tool-button primary" disabled={!hasContent} onClick={copy}>复制到公众号</button>
      </div>
    </div>
    <input ref={fileRef} aria-label="导入 Markdown 或草稿文件" type="file" accept=".md,.markdown,.txt,.json" className="hidden" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} />
    {message && <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded border border-[#c8d0c6] bg-white p-3 text-sm leading-6"><span>{message}</span>{copyFailed && <button className="tool-button" onClick={() => download("html")}>下载 HTML 退路</button>}<button aria-label="关闭提示" className="px-2" onClick={() => setMessage("")}>×</button></div>}
    {!loaded && saveState.startsWith("恢复失败") && <div className="mb-5 rounded border border-red-300 bg-white p-4"><p className="mb-3 text-sm">存储中的旧数据无法解析。可下载原始数据留存后，重新启用工作区。</p><button className="tool-button" onClick={() => { try { const raw = localStorage.getItem(storageKey) || localStorage.getItem("blog-editor-storage") || ""; downloadFile(raw, "moko-recovery-raw.json", "application/json"); } catch { /* Browser storage may be disabled. */ } setLoaded(true); setMessage("已重新启用工作区；若浏览器禁用存储，请通过下载备份保存文章。"); }}>下载原始数据并启用工作区</button></div>}
    {importOpen && <section className="mb-5 rounded border border-[#d8d1c3] bg-white p-4"><label className="field">Markdown 原稿<textarea value={markdown} onChange={(e) => setMarkdown(e.target.value)} rows={9} placeholder="# 文章标题&#10;&#10;在这里粘贴 Markdown 原稿" /></label><p className="my-3 text-xs text-[#62655d]">支持标题、段落、列表、链接、引用、代码与图片。表格和脚注暂不支持；导入后请检查结构。原稿会保留一份替换前备份。</p><div className="flex gap-2"><button className="tool-button primary" onClick={importMarkdown}>转换并导入</button><button className="tool-button" onClick={() => setImportOpen(false)}>取消导入</button></div></section>}
    <div className="mb-4 flex gap-2 xl:hidden"><button className="tool-button" aria-pressed={!mobilePreview} onClick={() => setMobilePreview(false)}>编辑正文</button><button className="tool-button" aria-pressed={mobilePreview} onClick={() => setMobilePreview(true)}>手机预览</button></div>
    <div className="workspace-grid">
      <section className={mobilePreview ? "hidden xl:block" : ""} aria-label="文章编辑区">
        <label className="field mb-4">文章标题<input maxLength={200} value={draft.title} onChange={(e) => update({ title: e.target.value })} placeholder="输入文章标题" disabled={!loaded} /></label>
        {loaded ? <TiptapEditor content={draft.content} onChange={(content) => update({ content })} /> : <p className="py-16">{saveState}</p>}
        {loaded && !wordCount && <div className="mt-4 rounded border border-dashed border-[#d8d1c3] p-4 text-sm leading-7"><p>粘贴原稿、直接开始写，或导入 Markdown。草稿只保存在此浏览器，建议定期下载备份。</p><button className="tool-button mt-3" onClick={() => replace(sample)}>载入明确标记的示例稿</button></div>}
      </section>
      <aside className="space-y-4" aria-label="版式与发布设置">
        <section className="tool-panel"><h2 className="mb-3 font-semibold">版式</h2><label className="field">文章版式<select value={draft.stylePackId} disabled={!loaded} onChange={(e) => update({ stylePackId: e.target.value })}>{builtInStylePacks.map((s) => <option value={s.id} key={s.id}>{s.name}</option>)}</select></label><p className="mt-3 text-xs leading-6 text-[#62655d]">切换版式只改变显示和导出，不会改写文字。</p></section>
        <section className="tool-panel"><h2 className="mb-3 font-semibold">导出与恢复</h2><div className="grid gap-2"><button className="tool-button" disabled={!hasContent} onClick={() => download("html")}>下载微信 HTML</button><button className="tool-button" disabled={!hasContent} onClick={() => download("md")}>导出 Markdown</button><button className="tool-button" disabled={!hasContent || exportBusy} onClick={() => void downloadStandalone()}>{exportBusy ? "正在准备视频 HTML…" : "导出网页 HTML（含视频）"}</button><button className="tool-button" onClick={() => download("json")}>下载草稿备份 JSON</button></div><details className="mt-4"><summary className="cursor-pointer text-sm">恢复备份（{backups.length}）</summary><p className="my-2 text-xs leading-6">保留最近 5 次替换前版本。恢复也会备份当前稿。</p>{backups.map((item, i) => <button className="tool-button mb-2 w-full text-left" key={item.updatedAt + i} onClick={() => replace(item)}>{item.title || "未命名文章"}<span className="block text-[10px]">{new Date(item.updatedAt).toLocaleString("zh-CN")}</span></button>)}{!backups.length && <p className="text-xs">暂无备份。导入、应用 AI 或新建前会自动保留当前稿。</p>}</details></section>
        <section className="tool-panel"><h2 className="mb-2 font-semibold">可选 AI 辅助</h2><p className="mb-3 text-xs leading-6 text-[#62655d]">整理段落与结构。生成后先预览，再由你决定是否替换。含图片、视频稿请先整理文字再插入素材。服务商可能收费。</p><AIProviderDialog config={config} onSave={setConfig} />{busy ? <button className="tool-button mt-4 w-full" onClick={() => requestRef.current?.abort()}>取消请求</button> : <button className="tool-button mt-4 w-full" onClick={generate}>生成排版预览</button>}</section>
        {loaded && <MediaPublishPanel content={draft.content} />}
        <Link className="block text-sm underline" href="/guide">使用、隐私与自托管说明</Link>
      </aside>
      <section className={"preview-column " + (mobilePreview ? "" : "hidden xl:block")} aria-label="手机预览区"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">手机预览</h2><span className="text-xs text-[#62655d]">与导出共用样式</span></div>{loaded && <PhonePreview content={fullContent} styleId={draft.stylePackId} />}<p className="mt-3 text-xs leading-6 text-[#62655d]">微信可能再次处理图片和链接。预览用于检查阅读节奏，发布前请在公众号后台复核。</p></section>
    </div>
    {candidate && <section className="mt-6 rounded border-2 border-[#526653] bg-white p-5" aria-label="AI 候选结果"><h2 className="mb-3 text-lg font-semibold">AI 候选排版 · 尚未应用</h2><div className="grid gap-6 md:grid-cols-2"><div><p className="mb-2 text-sm">原稿</p><PhonePreview content={candidate.source} styleId={draft.stylePackId} /></div><div><p className="mb-2 text-sm">候选结果</p><PhonePreview content={candidate.html} styleId={draft.stylePackId} /></div></div><div className="mt-4 flex gap-2"><button className="tool-button primary" onClick={() => { if (draft.content !== candidate.source) { setMessage("原稿已在生成后改动。请丢弃候选并重新生成，避免覆盖新内容。"); return; } replace({ ...draft, content: candidate.html }); }}>应用结果并备份原稿</button><button className="tool-button" onClick={() => setCandidate(null)}>丢弃结果</button></div></section>}
  </main></div>;
}
