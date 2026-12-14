import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { siteUrl } from "@/lib/site";

export default function HomePage() {
  return <><Header /><main id="main-content" className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
    <section className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
      <div><p className="mb-5 text-sm font-semibold text-[#526653]">墨刻 · 公众号文章排版工具</p><h1 className="text-4xl font-semibold leading-tight sm:text-5xl">把原稿整理好，<br />再安心复制发布。</h1><p className="my-6 max-w-lg text-base leading-8 text-[#62655d]">粘贴文章或导入 Markdown，在熟悉的富文本编辑器里调整结构，检查手机效果，复制带内联样式的微信富文本。基础编辑与导出无需帐号、模型或密钥。</p><div className="flex flex-wrap gap-3"><Link href="/editor" className="tool-button primary">打开创作台</Link><Link href="/guide" className="tool-button">先看使用说明</Link></div><p className="mt-5 text-xs leading-6 text-[#62655d]">草稿留在本机浏览器。AI 为可选辅助，需自行配置兼容接口，可能产生服务商费用。</p></div>
      <article className="rounded border border-[#d8d1c3] bg-white p-7 sm:p-10"><p className="mb-6 border-b pb-3 text-xs text-[#62655d]">版式示例 · 非生成结果</p><h2 className="mb-6 text-2xl font-semibold">好的排版，让内容更清楚</h2><p className="mb-6 leading-8">长段落可以拆开，标题应该准确。把少量关键句标出来，比堆叠装饰更有用。</p><h3 className="mb-4 border-l-4 border-[#526653] pl-3 text-lg font-semibold">给阅读留出节奏</h3><p className="leading-8">一套稳定的层级、一致的留白，再加一次手机预览，就是发布前值得做的检查。</p></article>
    </section>
    <section className="mt-16 border-t border-[#d8d1c3] pt-10"><h2 className="mb-6 text-2xl font-semibold">从原稿到公众号的四步</h2><ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{[["01 / 输入", "粘贴富文本或导入 Markdown；随时下载 JSON 备份。"], ["02 / 编辑", "调整标题、列表与引用；切换版式不会改写原文。"], ["03 / 预览", "用与导出相同的样式查看手机排版，再核对事实与链接。"], ["04 / 发布", "复制微信富文本；权限被拒绝时下载 HTML，打开后再复制。"]].map(([title, text]) => <li key={title}><h3 className="mb-3 font-semibold">{title}</h3><p className="text-sm leading-7 text-[#62655d]">{text}</p></li>)}</ol></section>
    <section className="mt-12 border-t border-[#d8d1c3] pt-8 text-sm leading-7 text-[#62655d]"><h2 className="mb-3 text-lg font-semibold text-[#1f211d]">可控的 AI，明确的恢复路径</h2><p>可选 AI 通过浏览器直连你指定的 OpenAI 兼容接口。先预览，确认后应用；替换前自动保留最近 5 个版本。接口需要允许 CORS，工具不提供公共免费服务或默认私有 Key。</p><Link href="/templates" className="mt-4 inline-block underline">浏览五套基础版式</Link></section>
  </main><Footer /><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "WebApplication", name: "墨刻", url: siteUrl, description: "本地公众号文章编辑、排版、手机预览与微信富文本复制工具", applicationCategory: "ProductivityApplication", operatingSystem: "Web", inLanguage: "zh-CN", browserRequirements: "Requires JavaScript" }) }} /></>;
}
