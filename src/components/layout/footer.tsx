import Link from "next/link";
export function Footer() {
  return <footer className="mt-10 border-t border-[#d8d1c3] bg-[#eeede7] px-5 py-8 text-sm text-[#62655d]"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-5"><div><p className="mb-2 font-semibold text-[#1f211d]">墨刻 · 公众号文章排版</p><p className="text-xs leading-6">本地编辑、预览与导出。AI 需自行配置，Key 仅保留在当前页面内存。</p></div><nav className="flex flex-wrap gap-5"><Link href="/editor">创作台</Link><Link href="/templates">版式样本</Link><Link href="/guide">使用 / 隐私 / 自托管</Link></nav></div></footer>;
}
