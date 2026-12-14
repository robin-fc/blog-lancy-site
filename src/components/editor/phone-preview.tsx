"use client";
import { exportToWechatHTML } from "@/lib/export";

export function PhonePreview({ content, styleId }: { content: string; styleId: string }) {
  return <iframe title="公众号手机排版预览" sandbox="" referrerPolicy="no-referrer" srcDoc={exportToWechatHTML(content || "<p>输入正文后在此预览</p>", styleId)} className="h-[640px] w-full max-w-[375px] rounded-xl border border-[#d8d1c3] bg-white" />;
}
