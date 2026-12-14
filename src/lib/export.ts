import { getStylePackById } from "@/lib/styles";
import { plainText, sanitizeContent } from "@/lib/content";

export function exportToWechatHTML(content: string, stylePackId: string): string {
  const pack = getStylePackById(stylePackId);
  if (!pack) throw new Error("请选择有效版式");
  const { colors, typography, spacing } = pack;
  const doc = new DOMParser().parseFromString("<section>" + sanitizeContent(content) + "</section>", "text/html");
  const root = doc.body.firstElementChild as HTMLElement;
  Object.assign(root.style, { color: colors.text, backgroundColor: colors.background, fontFamily: typography.bodyFont, fontSize: typography.bodySize, lineHeight: String(typography.lineHeight), padding: "20px 16px", overflowWrap: "anywhere" });
  const apply = (selector: string, styles: Partial<CSSStyleDeclaration>) => {
    root.querySelectorAll<HTMLElement>(selector).forEach((el) => Object.assign(el.style, styles));
  };
  apply("h1", { fontFamily: typography.headingFont, fontSize: typography.headingSizes[0], color: colors.primary, lineHeight: "1.5", margin: "16px 0 24px", fontWeight: "700" });
  apply("h2", { fontFamily: typography.headingFont, fontSize: typography.headingSizes[1], color: colors.primary, lineHeight: "1.5", borderLeft: "3px solid " + colors.accent, paddingLeft: "12px", margin: spacing.sectionGap + " 0 16px", fontWeight: "700" });
  apply("h3", { fontSize: typography.headingSizes[2], color: colors.secondary, margin: "24px 0 14px", lineHeight: "1.5", fontWeight: "700" });
  apply("p", { fontSize: typography.bodySize, lineHeight: String(typography.lineHeight), margin: "0 0 " + spacing.paragraphGap });
  apply("blockquote", { borderLeft: "3px solid " + colors.accent, padding: "12px 16px", margin: "20px 0", color: colors.secondary });
  apply("img", { display: "block", maxWidth: "100%", height: "auto", margin: "20px auto" });
  apply("strong,b", { fontWeight: "700", color: colors.primary });
  apply("ul,ol", { paddingLeft: "24px", margin: "0 0 20px" });
  apply("li", { margin: "0 0 8px", lineHeight: String(typography.lineHeight) });
  apply("pre", { whiteSpace: "pre-wrap", overflowWrap: "anywhere", backgroundColor: "#f1f2f3", color: "#30343b", padding: "14px", fontSize: "13px" });
  apply("code", { fontFamily: "monospace" });
  apply("a", { color: colors.primary, textDecoration: "underline" });
  apply("mark", { backgroundColor: "#fff2b3", color: "#222222" });
  apply("hr", { border: "0", borderTop: "1px solid " + colors.accent, margin: "28px 0" });
  return '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; img-src https: data:; style-src &#39;unsafe-inline&#39;"><title>墨刻排版稿</title></head><body style="margin:0">' + root.outerHTML + "</body></html>";
}

export async function copyToClipboard(htmlDocument: string): Promise<void> {
  const doc = new DOMParser().parseFromString(htmlDocument, "text/html");
  const html = doc.body.innerHTML;
  if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
    await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([plainText(html)], { type: "text/plain" }) })]);
    return;
  }
  const container = document.createElement("div");
  container.contentEditable = "true";
  container.innerHTML = html;
  container.style.cssText = "position:fixed;left:-9999px";
  const selection = window.getSelection();
  const previousRanges = selection ? Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
  const focused = document.activeElement as HTMLElement | null;
  try {
    document.body.append(container);
    const range = document.createRange();
    range.selectNodeContents(container);
    selection?.removeAllRanges();
    selection?.addRange(range);
    if (!document.execCommand("copy")) throw new Error("浏览器未允许复制");
  } finally {
    container.remove();
    selection?.removeAllRanges();
    previousRanges.forEach((range) => selection?.addRange(range));
    focused?.focus();
  }
}

export function downloadFile(content: string | Blob, filename: string, mimeType = "text/html"): void {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type: mimeType + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
