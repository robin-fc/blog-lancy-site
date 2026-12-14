import { isMediaId, mediaAlign, mediaWidth, validateMediaUrl } from "@/lib/media";
import DOMPurify from "dompurify";
import { marked } from "marked";
import TurndownService from "turndown";

export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function sanitizeContent(html: string): string {
  if (typeof window === "undefined") return "";
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "h1", "h2", "h3", "strong", "b", "em", "i", "u", "s", "del", "mark", "blockquote", "ul", "ol", "li", "br", "hr", "a", "img", "pre", "code", "figure", "figcaption", "video", "source"],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "start", "style", "data-moko-image", "data-moko-video", "data-width", "data-align", "data-video-src", "data-media-id", "data-video-title", "data-file-name"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  const doc = new DOMParser().parseFromString(clean, "text/html");
  doc.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
    const align = node.style.textAlign;
    node.removeAttribute("style");
    if (["left", "center", "right", "justify"].includes(align)) node.style.textAlign = align;
  });
  doc.querySelectorAll("a").forEach((node) => {
    if (!/^(https?:\/\/|mailto:)/i.test(node.getAttribute("href") || "")) node.removeAttribute("href");
    node.setAttribute("rel", "noopener noreferrer");
  });
  doc.querySelectorAll("img").forEach((node) => {
    const src = node.getAttribute("src") || "";
    if ((validateMediaUrl(src) !== "") && !/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)) node.remove();
    else node.setAttribute("referrerpolicy", "no-referrer");
  });
  doc.querySelectorAll("video").forEach((video) => {
    const src = video.getAttribute("src") || video.querySelector("source")?.getAttribute("src") || "";
    if (validateMediaUrl(src)) { video.remove(); return; }
    const figure = doc.createElement("figure");
    figure.setAttribute("data-moko-video", "true");
    figure.setAttribute("data-video-src", src);
    figure.setAttribute("data-video-title", video.getAttribute("title") || "导入的视频");
    video.replaceWith(figure);
  });
  doc.querySelectorAll("source").forEach((source) => source.remove());
  doc.querySelectorAll("figure").forEach((figure) => {
    if (figure.getAttribute("data-moko-video") === "true") {
      const src = figure.getAttribute("data-video-src") || "";
      const id = figure.getAttribute("data-media-id") || "";
      if ((!src || validateMediaUrl(src)) && !isMediaId(id)) { figure.replaceWith(doc.createTextNode("【视频地址无效，请重新插入】")); return; }
      if (src && validateMediaUrl(src)) figure.removeAttribute("data-video-src");
      if (!isMediaId(id)) figure.removeAttribute("data-media-id");
      const title = (figure.getAttribute("data-video-title") || figure.getAttribute("data-file-name") || "未命名视频").slice(0, 200);
      figure.setAttribute("data-video-title", title);
      figure.setAttribute("data-file-name", (figure.getAttribute("data-file-name") || "").slice(0, 200));
      figure.removeAttribute("data-moko-image");
      figure.replaceChildren();
      const label = doc.createElement("p"); label.textContent = "【视频待插入：" + title + "】";
      const detail = doc.createElement("p"); detail.textContent = src && !validateMediaUrl(src) ? src : "本地文件：" + (figure.getAttribute("data-file-name") || "请重新选择原文件");
      figure.append(label, detail);
    } else if (figure.querySelector("img")) {
      figure.setAttribute("data-moko-image", "true");
      figure.setAttribute("data-width", String(mediaWidth(figure.getAttribute("data-width"))));
      figure.setAttribute("data-align", mediaAlign(figure.getAttribute("data-align")));
    }
  });
  return doc.body.innerHTML;
}

export function markdownToHtml(markdown: string): string {
  return sanitizeContent(marked.parse(markdown, { async: false, breaks: true }) as string);
}

export function htmlToMarkdown(html: string): string {
  const service = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
  service.addRule("videoReference", { filter: (node) => node.nodeName === "FIGURE" && node.getAttribute("data-moko-video") === "true", replacement: (_content, node) => {
    const el = node as HTMLElement;
    const src = el.getAttribute("data-video-src");
    // Preserve the canonical media node as safe HTML so a Markdown round trip keeps video position.
    return "\n\n" + sanitizeContent(el.outerHTML) + "\n\n" + (src ? "" : "<!-- 本地视频文件不包含在 Markdown 中，请同时保留原文件 -->\n\n");
  } });
  service.addRule("imageFigure", { filter: (node) => node.nodeName === "FIGURE" && node.getAttribute("data-moko-image") === "true", replacement: (_content, node) => "\n\n" + sanitizeContent((node as HTMLElement).outerHTML) + "\n\n" });
  return service.turndown(sanitizeContent(html));
}

export function plainText(html: string): string {
  const doc = new DOMParser().parseFromString(sanitizeContent(html), "text/html");
  doc.querySelectorAll("p,h1,h2,h3,li,blockquote,pre,br").forEach((node) => node.append("\n"));
  return (doc.body.textContent || "").trim();
}
