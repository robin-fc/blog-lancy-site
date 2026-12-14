"use client";

import { useState } from "react";
import { getLocalVideo } from "@/lib/media";
import { sanitizeContent } from "@/lib/content";
import { downloadFile } from "@/lib/export";

export function MediaPublishPanel({ content }: { content: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  if (typeof window === "undefined") return null;
  const doc = new DOMParser().parseFromString(sanitizeContent(content), "text/html");
  const items = Array.from(doc.querySelectorAll('img,figure[data-moko-video="true"]')).map((el, index) => ({
    kind: el.tagName === "IMG" ? "image" : "video",
    title: el.getAttribute("alt") || el.getAttribute("data-video-title") || "素材 " + (index + 1),
    src: el.getAttribute("src") || el.getAttribute("data-video-src") || "",
    id: el.getAttribute("data-media-id") || "",
    fileName: el.getAttribute("data-file-name") || "",
  }));
  if (!items.length) return null;
  const saveMedia = async (item: typeof items[number], index: number) => {
    setBusy(true); setMessage("");
    try {
      if (item.kind === "video") {
        const data = await getLocalVideo(item.id);
        if (!data) throw new Error("本机缺少原视频。请选中视频并重新选择文件，或在公众号后台使用原件");
        downloadFile(data.blob, data.name.replace(/[\\/:*?"<>|]/g, "-"));
      } else {
        const response = await fetch(item.src); // Only invoked for canonical data:image URLs, never proxies a remote host.
        const blob = await response.blob();
        const extension = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
        downloadFile(blob, "文章配图-" + (index + 1) + "." + extension);
      }
      setMessage("已发起素材下载，请在浏览器下载列表确认。");
    } catch (error) { setMessage(error instanceof Error ? error.message : "素材读取失败，请重试"); }
    finally { setBusy(false); }
  };
  return <section className="tool-panel" aria-label="发布素材清单"><h2 className="mb-2 font-semibold">发布素材清单 · {items.length}</h2><p className="mb-3 text-xs leading-6 text-[#62655d]">复制正文后逐项检查图片。视频不会通过剪贴板变成公众号原生播放器：请在后台找到“视频待插入”位置，上传文件或选择视频，再删除提示。</p><ol className="space-y-3">{items.map((item, index) => <li key={index} className="border-t border-[#ded7ca] pt-3"><p className="break-words text-xs font-semibold">{index + 1}. {item.kind === "image" ? "图片" : "视频"}：{item.title}</p>{item.fileName && <p className="mt-1 break-all text-[11px] text-[#62655d]">{item.fileName}</p>}{item.id || item.src.startsWith("data:image/") ? <button type="button" className="tool-button mt-2" disabled={busy} onClick={() => void saveMedia(item, index)}>{item.kind === "image" ? "保存图片文件" : "取回本地视频文件"}</button> : <a href={item.src} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs underline">打开原始素材链接</a>}</li>)}</ol><p className="mt-3 text-xs leading-6 text-[#62655d]">本地视频存放在此浏览器。JSON / Markdown 备份只保留位置与说明，不含视频文件。建议同时保存原视频；跨设备使用时重新选择文件。</p>{message && <p role="status" className="mt-3 text-xs leading-6">{message}</p>}</section>;
}
