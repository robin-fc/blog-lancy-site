"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { mediaAlign, mediaWidth, saveLocalVideo, validateMediaUrl } from "@/lib/media";

type Props = { kind: "image" | "video"; editor: Editor; onClose: () => void; onImages: (files: File[]) => Promise<void> };
export function MediaDialog({ kind, editor, onClose, onImages }: Props) {
  const editing = editor.isActive(kind === "image" ? "image" : "articleVideo");
  const attrs = editor.getAttributes(kind === "image" ? "image" : "articleVideo");
  const [url, setUrl] = useState(editing ? String(attrs.src || "") : "");
  const [title, setTitle] = useState(editing ? String(kind === "image" ? attrs.alt || "" : attrs.title || "") : "");
  const [caption, setCaption] = useState(editing ? String(attrs.caption || "") : "");
  const [width, setWidth] = useState(editing ? mediaWidth(attrs.widthPercent) : 100);
  const [align, setAlign] = useState(editing ? mediaAlign(attrs.alignment) : "center");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [position] = useState(() => ({ from: editor.state.selection.from, to: editor.state.selection.to }));
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelled = useRef(false);
  useEffect(() => {
    dialog.current?.showModal();
    return () => { cancelled.current = true; };
  }, []);
  const apply = () => {
    const invalid = editing && kind === "image" && url.startsWith("data:image/") ? "" : editing && kind === "video" && attrs.mediaId && !url ? "" : validateMediaUrl(url);
    if (invalid) { setError(invalid); return; }
    if (kind === "image") {
      const image = { src: url.trim(), alt: title.trim().slice(0, 200), caption: caption.trim().slice(0, 500), widthPercent: width, alignment: align };
      if (editing) editor.chain().focus().updateAttributes("image", image).run();
      else editor.chain().focus().insertContentAt(position, [{ type: "image", attrs: image }, { type: "paragraph" }]).run();
    } else {
      const video = { src: url.trim(), title: title.trim().slice(0, 200) || "视频", mediaId: url.trim() ? "" : attrs.mediaId || "", fileName: attrs.fileName || "" };
      if (editing) editor.chain().focus().updateAttributes("articleVideo", video).run();
      else editor.chain().focus().insertContentAt(position, [{ type: "articleVideo", attrs: video }, { type: "paragraph" }]).run();
    }
    onClose();
  };
  const pickFile = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true); setError("");
    try {
      if (kind === "image") { await onImages(files); if (!cancelled.current) onClose(); return; }
      const video = await saveLocalVideo(files[0]);
      if (cancelled.current || editor.isDestroyed) return;
      const next = { src: "", mediaId: video.id, title: title.trim().slice(0, 200) || video.name, fileName: video.name };
      if (editing) editor.chain().focus().updateAttributes("articleVideo", next).run();
      else editor.chain().focus().insertContentAt(position, [{ type: "articleVideo", attrs: next }, { type: "paragraph" }]).run();
      onClose();
    } catch (e) { if (!cancelled.current) setError(e instanceof Error ? e.message : "文件处理失败，请重试"); }
    finally { if (!cancelled.current) setBusy(false); }
  };
  const close = () => { cancelled.current = true; onClose(); };
  return <dialog ref={dialog} aria-labelledby="media-dialog-title" className="media-dialog" onCancel={(e) => { e.preventDefault(); close(); }} onClose={onClose}>
    <div className="flex items-center justify-between gap-4 border-b pb-4"><h2 id="media-dialog-title" className="text-lg font-semibold">{editing ? "编辑" : "插入"}{kind === "image" ? "图片" : "视频"}</h2><button type="button" className="tool-button" aria-label="关闭素材窗口" onClick={close}>关闭</button></div>
    <div className="space-y-4 py-4">
      <label className="field">{kind === "image" ? "选择本地图片（可多选）" : "选择本地视频（仅保存在本机）"}<input type="file" accept={kind === "image" ? "image/png,image/jpeg,image/gif,image/webp" : "video/mp4,video/webm"} multiple={kind === "image"} disabled={busy} onChange={(e) => { void pickFile(Array.from(e.target.files || [])); e.target.value = ""; }} /></label>
      <p className="text-xs leading-6 text-[#62655d]">{kind === "image" ? "PNG、JPEG、GIF、WebP，原图不超过 10 MB；大静态图会压缩至 1 MB 以内。也可直接在正文粘贴或拖入图片。GIF 超过 1 MB 不处理，以保留动画。" : "MP4 / WebM，最大 30 MB。文件保存在此浏览器 IndexedDB，刷新后可继续预览；JSON 和 Markdown 不包含视频文件，请保留原件。本站不把文件上传到微信。"}</p>
      <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="space-y-4">
        <label className="field">{kind === "image" ? "或填写图片 HTTPS 地址" : "或填写视频 HTTPS 地址"}<input value={url.startsWith("data:image/") ? "" : url} readOnly={url.startsWith("data:image/")} placeholder={kind === "image" && url.startsWith("data:image/") ? "当前为本机嵌入图片，可重新选择文件替换" : "https://"} onChange={(e) => setUrl(e.target.value)} disabled={busy} /></label>
        {kind === "image" && url.startsWith("data:image/") && <button type="button" className="tool-button" onClick={() => setUrl("")}>改用图片链接</button>}
        <label className="field">{kind === "image" ? "图片替代文字（给读屏和图片失效时使用）" : "视频标题"}<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} disabled={busy} /></label>
        {kind === "image" && <><label className="field">图下说明<textarea value={caption} maxLength={500} rows={2} onChange={(e) => setCaption(e.target.value)} disabled={busy} /></label><div className="grid grid-cols-2 gap-3"><label className="field">显示宽度<select value={width} onChange={(e) => setWidth(Number(e.target.value))}><option value={100}>100% · 通栏</option><option value={75}>75%</option><option value={50}>50%</option></select></label><label className="field">对齐<select value={align} onChange={(e) => setAlign(mediaAlign(e.target.value))}><option value="center">居中</option><option value="left">左对齐</option><option value="right">右对齐</option></select></label></div></>}
        {kind === "video" && <p className="rounded border border-[#d8d1c3] bg-[#f6f4ef] p-3 text-xs leading-6">MP4 / WebM 直链可在编辑区播放；腾讯视频、公众号等网页链接只显示来源卡片。复制到公众号时会保留“视频待插入”标记，请使用公众号后台的「视频」工具完成上传或选择视频。</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap gap-2"><button type="submit" className="tool-button primary" disabled={busy}>{busy ? "文件处理中…" : editing ? "保存素材设置" : "插入到光标位置"}</button><button type="button" className="tool-button" onClick={close}>{busy ? "取消处理" : "取消"}</button></div>
      </form>
    </div>
  </dialog>;
}
