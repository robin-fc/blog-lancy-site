import type { Metadata, Viewport } from "next";
import { siteUrl } from "@/lib/site";
import "./globals.css";
const description = "面向公众号作者的本地文章排版工具：导入 Markdown、富文本编辑、手机预览、复制微信内联样式、导出 HTML 与恢复草稿。AI 辅助需自行配置。";
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "墨刻 · 公众号文章排版与复制发布工具", template: "%s | 墨刻" },
  description,
  alternates: { canonical: "/" },
  openGraph: { title: "墨刻 · 公众号文章排版", description, url: siteUrl, siteName: "墨刻", locale: "zh_CN", type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: "墨刻：原稿、排版、预览、复制发布" }] },
  twitter: { card: "summary_large_image", title: "墨刻 · 公众号文章排版", description, images: ["/og.png"] },
};
export const viewport: Viewport = { themeColor: "#345444" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body><a className="sr-only focus:not-sr-only focus:fixed focus:top-0 focus:z-[100] focus:bg-white focus:p-4" href="#main-content">跳到主要内容</a>{children}</body></html>;
}
