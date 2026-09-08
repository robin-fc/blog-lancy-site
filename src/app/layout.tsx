import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "墨刻 - 免费 AI 公众号排版工具",
    template: "%s | 墨刻",
  },
  description:
    "无需登录的免费 AI 公众号排版工具。输入文本，选择版式和 AI 服务商，一键生成可编辑的公众号排版。",
  keywords: ["公众号排版", "微信编辑器", "免费排版工具", "公众号编辑器"],
};

export const viewport: Viewport = {
  themeColor: "#1f211d",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
