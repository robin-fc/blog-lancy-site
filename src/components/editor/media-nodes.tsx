"use client";

import { useEffect, useState } from "react";
import { Node, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import ImageExtension from "@tiptap/extension-image";
import { getLocalVideo, isDirectVideo, mediaAlign, mediaWidth } from "@/lib/media";

function ImageView({ node, selected }: NodeViewProps) {
  const [failed, setFailed] = useState("");
  const [retry, setRetry] = useState(0);
  const { src, alt, caption, widthPercent, alignment } = node.attrs;
  return <NodeViewWrapper as="figure" data-drag-handle="" contentEditable={false} className={"article-image " + (selected ? "media-selected" : "")} style={{ width: mediaWidth(widthPercent) + "%", marginLeft: alignment === "left" ? "0" : "auto", marginRight: alignment === "right" ? "0" : "auto" }}>
    {/* Native images are intentional: local data URLs and arbitrary user image hosts are not Next Image assets. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img key={String(src) + retry} src={src} alt={alt || ""} referrerPolicy="no-referrer" onError={() => setFailed(src)} onLoad={() => setFailed("")} />
    {failed === src && <div role="status" className="media-load-error">图片加载失败。请检查来源，或选中后更换图片。<button type="button" onClick={() => { setFailed(""); setRetry((v) => v + 1); }}>重试加载</button></div>}
    {caption && <figcaption>{caption}</figcaption>}
  </NodeViewWrapper>;
}

export const ArticleImage = ImageExtension.extend({
  addAttributes() {
    return { ...this.parent?.(), caption: { default: "", rendered: false }, widthPercent: { default: 100, rendered: false }, alignment: { default: "center", rendered: false } };
  },
  parseHTML() {
    return [{ tag: "figure[data-moko-image]", getAttrs: (el) => {
      const img = el.querySelector("img");
      if (!img) return false;
      return { src: img.getAttribute("src"), alt: img.getAttribute("alt") || "", title: img.getAttribute("title") || "", caption: el.querySelector("figcaption")?.textContent || "", widthPercent: mediaWidth(el.getAttribute("data-width")), alignment: mediaAlign(el.getAttribute("data-align")) };
    } }, ...(this.parent?.() || [])];
  },
  renderHTML({ node }) {
    return ["figure", { "data-moko-image": "true", "data-width": mediaWidth(node.attrs.widthPercent), "data-align": mediaAlign(node.attrs.alignment) }, ["img", { src: node.attrs.src, alt: node.attrs.alt || "", title: node.attrs.title || "", referrerpolicy: "no-referrer" }], ["figcaption", {}, node.attrs.caption || ""]];
  },
  addNodeView() { return ReactNodeViewRenderer(ImageView); },
}).configure({ allowBase64: true });

function VideoView({ node, selected }: NodeViewProps) {
  const { src, mediaId, title, fileName } = node.attrs;
  const [local, setLocal] = useState<{ id: string; url: string; error: string } | null>(null);
  const [failedSource, setFailedSource] = useState("");
  useEffect(() => {
    if (!mediaId) return;
    let active = true;
    let url = "";
    getLocalVideo(mediaId).then((item) => {
      if (!active) return;
      if (!item) { setLocal({ id: mediaId, url: "", error: "此浏览器缺少原视频文件，请选中视频后重新选择文件。JSON 备份不包含视频文件。" }); return; }
      url = URL.createObjectURL(item.blob);
      setLocal({ id: mediaId, url, error: "" });
    }).catch(() => { if (active) setLocal({ id: mediaId, url: "", error: "视频读取失败，请检查存储或重新选择文件" }); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [mediaId]);
  const playback = mediaId ? local && local.id === mediaId ? local.url : "" : isDirectVideo(src || "") ? src : "";
  return <NodeViewWrapper as="figure" contentEditable={false} data-drag-handle="" className={"article-video " + (selected ? "media-selected" : "")}>
    <p className="media-type-label">{mediaId ? "本地视频 · 未上传公众号" : playback ? "视频文件链接" : "视频网页链接"}</p>
    {playback && <video src={playback} controls playsInline preload="metadata" onError={() => setFailedSource(playback)} />}
    {playback && failedSource === playback && <p role="status" className="media-load-error">视频无法播放，请检查地址、编码或源站访问限制。可在发布时使用原文件上传。</p>}
    {mediaId && !local && <p role="status">正在读取本机视频…</p>}
    {mediaId && local && local.id === mediaId && local.error && <p role="status" className="media-load-error">{local.error}</p>}
    <figcaption>{title || fileName || "未命名视频"}</figcaption>
    {src && <a href={src} target="_blank" rel="noopener noreferrer" className="break-all text-xs underline">打开视频来源</a>}
    <p className="media-publish-note">复制到公众号时保留“视频待插入”标记。请在公众号后台的视频工具中替换该位置。</p>
  </NodeViewWrapper>;
}

export const ArticleVideo = Node.create({
  name: "articleVideo", group: "block", atom: true, draggable: true, selectable: true,
  addAttributes() { return { src: { default: "", rendered: false }, mediaId: { default: "", rendered: false }, title: { default: "", rendered: false }, fileName: { default: "", rendered: false } }; },
  parseHTML() { return [{ tag: 'figure[data-moko-video="true"]', getAttrs: (el) => ({ src: el.getAttribute("data-video-src") || "", mediaId: el.getAttribute("data-media-id") || "", title: el.getAttribute("data-video-title") || "", fileName: el.getAttribute("data-file-name") || "" }) }]; },
  renderHTML({ node }) { return ["figure", { "data-moko-video": "true", "data-video-src": node.attrs.src, "data-media-id": node.attrs.mediaId, "data-video-title": node.attrs.title, "data-file-name": node.attrs.fileName }, ["p", {}, "【视频待插入：" + (node.attrs.title || node.attrs.fileName || "未命名视频") + "】"], ["p", {}, node.attrs.src || "本地文件：" + node.attrs.fileName]]; },
  addNodeView() { return ReactNodeViewRenderer(VideoView); },
});
