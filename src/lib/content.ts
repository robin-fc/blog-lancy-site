import DOMPurify from "dompurify";
import { marked } from "marked";
import TurndownService from "turndown";

export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function sanitizeContent(html: string): string {
  if (typeof window === "undefined") return "";
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "h1", "h2", "h3", "strong", "b", "em", "i", "u", "s", "del", "mark", "blockquote", "ul", "ol", "li", "br", "hr", "a", "img", "pre", "code"],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "start", "style"],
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
    if (!/^https:\/\//i.test(src) && !/^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)) node.remove();
    else node.setAttribute("referrerpolicy", "no-referrer");
  });
  return doc.body.innerHTML;
}

export function markdownToHtml(markdown: string): string {
  return sanitizeContent(marked.parse(markdown, { async: false, breaks: true }) as string);
}

export function htmlToMarkdown(html: string): string {
  return new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" }).turndown(sanitizeContent(html));
}

export function plainText(html: string): string {
  const doc = new DOMParser().parseFromString(sanitizeContent(html), "text/html");
  doc.querySelectorAll("p,h1,h2,h3,li,blockquote,pre,br").forEach((node) => node.append("\n"));
  return (doc.body.textContent || "").trim();
}
