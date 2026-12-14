# 墨刻产品定位与验收

验收日期：2026-12-14（Asia/Shanghai）。仅修改 blog-lancy-site，未提交、推送或部署。

## 定位与路径

面向公众号作者的本地文章排版与复制发布工具。基础编辑不依赖帐号、Supabase、模型或 Key。

核心路径：粘贴富文本 / 导入 Markdown → Tiptap 结构编辑 → 选择五套版式 → 手机预览 → 微信富文本复制 / HTML、Markdown 导出 → 本机草稿重载恢复 / 替换前版本恢复。

初查 Git 工作区干净。项目为 Next 16.2.4；编码前已阅读本地 node_modules/next/dist/docs 的安装、页面与布局、客户端组件、Route Handler、metadata、robots、sitemap 文档。现有界面为中文直写，没有翻译 key、语言包或静态提取/裁剪管道，本轮未引入 i18n。

## 已实施

- 保留 Tiptap 和现有五套版式。修复 StarterKit 与额外 Link/Underline 扩展重复注册，补充可访问名称、可见焦点和工具栏按压状态。
- Markdown 使用 Marked 导入、Turndown 导出，保留常用标题、列表、引用、链接、代码与图片。第一行 H1 作为文章标题。表格、脚注暂不支持，界面明确说明。
- 统一 DOMPurify 允许列表：富文本粘贴、Markdown、草稿恢复、AI 结果、预览及导出均清理。去掉脚本/事件/任意样式/不安全协议；仅保留有限对齐样式。远程图片只接收 HTTPS；嵌入图片只接收指定栅格格式。
- 预览复用微信 HTML 导出代码，使用无脚本权限 sandbox iframe。所有关键版式为元素内联样式，无需外部 CSS 或 style 标签。
- 本机保存状态来自真实 localStorage 写入；错误明确提示下载备份。迁移旧 blog-editor-storage，不自动覆盖损坏存储，提供下载原始数据后重建入口。替换/导入/新建/应用 AI 前保留最近 5 份备份，恢复时也备份当前版本。JSON 备份不含模型配置或 Key。
- 本地图片以 data URL 嵌入，限制 PNG/JPEG/GIF/WebP 和 1 MB，避免原来的 blob URL 刷新失效；大草稿可能超过浏览器配额，保存失败会显示。
- 剪贴板优先写 HTML + 纯文本，兼容路径检查 execCommand 返回值；失败不得提示成功，界面提供 HTML 下载退路，并恢复原选择与焦点。
- AI 仅支持已实现的 OpenAI Chat Completions 兼容协议。用户自行填服务商、Base URL、模型、Key，所有配置只在页面内存；显式清除 Key。浏览器直连、禁止重定向、不发送站点凭据。公开地址须 HTTPS，本机回环必须显式选择本地直连；没有任意服务端 URL 代理。
- AI 有前置配置验证、60 秒超时、取消、候选预览、手动应用、原稿备份和过期候选阻止覆盖。上游错误体不回显，结果含原样/HTML 解码 Key 会丢弃。响应最多 256 KB，正文最多 60000 字符。含图片稿暂不外发全文 AI，以免模型移动或丢弃原图，说明页已写明。
- 退休模拟文字/标题功能；旧登录、注册、套餐、图片生成等入口转到本地创作台。遗留云 API 与服务端 AI 代理返回明确 410，基础产品无需隐藏环境变量。
- 首页改为真实产品路径和标注的版式示例，移除默认 Agnes、免费额度、时间保证。新增公开 /guide：使用、草稿、图片隐私、模型外发、CORS、本地直连、自托管及来源。
- SEO 补全 title、description、canonical、OG/Twitter、本地 OG 图、robots、sitemap 和 WebApplication JSON-LD，无评分。/editor（含查询参数）noindex,nofollow；站点地图只含公开说明与版式页。

## 依赖、自托管与来源

使用现有 pnpm 工作流统一依赖，删除已失配的 package-lock.json，保留 pnpm-lock.yaml 作为唯一锁文件并设 packageManager=pnpm@11.9.0。冻结安装通过；pnpm-workspace.yaml 明确允许官方 esbuild、sharp 的依赖构建，不留未决占位。

原 TypeScript 5.0.2 不支持新增声明语法且低于 Next 推荐版本，已升级至 5.9.3。完整开发安装含 jsdom 31.2.0，需要 Node 22.22.2（22.x）或 24.15.0（24.x）以上，本轮实测 Node 24.22.1。部署前设置 NEXT_PUBLIC_SITE_URL 并重新构建。

2026-12-14 联网查验 https://github.com/doocs/md 及其 WTFPL v2 许可证，仅参考工作流，没有复制产品代码。新增运行依赖 Marked / DOMPurify / Turndown 的真实仓库、版本、许可副本见 THIRD_PARTY_NOTICES.md 与 licenses/。总任务复核确认仓库已有受 Git 跟踪的 MIT LICENSE（Copyright (c) 2026 victor.seedao），本轮沿用并保留原署名；第三方依赖继续遵循各自许可。

## 命令验收

| 检查 | 结果 |
| --- | --- |
| pnpm install --frozen-lockfile | 通过；lockfile up to date，未重新解析依赖 |
| pnpm run lint | 通过，0 错误 / 0 警告 |
| pnpm run test:core | 6/6 通过：XSS 清理、Markdown 结构往返、五套版式内联导出、配置拒绝边界、剪贴板拒绝、响应大小与图片外发保护 |
| pnpm run build | 最终生产构建通过；编译、TypeScript、25 个静态页面生成完成，无 ignoreBuildErrors |
| 生产最终 HTML 解析 | 首页、编辑器、说明与版式页 title/description/canonical/OG/Twitter 非空且准确；编辑器 noindex；首页 JSON-LD 无虚构评分。记录 docs/seo-production.json |
| 生产 HTTP | 首页、guide、templates、editor 参数页、robots、sitemap、OG 200；退休 AI/云 API 410；pricing 307 到 editor。记录 docs/http-production.json |

环境中没有独立 npm 命令，所以执行同一 package.json 脚本的 pnpm run。首轮沙箱构建因 Turbopack 创建 Node 子进程被拒绝；正常进程权限下最终构建通过。未修改框架来隐藏问题。

## 真实浏览器验收

使用本任务独立 IAB 标签，访问 0.0.0.0:3101 绑定后的 http://192.168.4.209:3101；IAB 不与主机共享 localhost，未改用其他端口。

- 导入带 script、onerror 的 Markdown 测试稿：正文、H2、加粗、两项列表、引用、来源链接保留；危险标签和错误图片消失，无弹窗。
- 切换为学术版式：预览样式更新，原文未被改写。
- 重载：原稿标题、正文、所选版式恢复。再次导入第二版本后出现替换前备份；恢复原稿成功，第二版本也成为备份。
- 无模型配置点击 AI：提示填写模型并展开配置。配置检查使用公开 HTTP 私网地址：明确拒绝 HTTPS 要求，没有发送模型请求；未填写或提交任何测试 Key。
- 复制按钮：浏览器返回成功并显示富文本复制提示。IAB clipboard.read 返回空数组，无法独立读取系统剪贴板；实际复制产物格式由独立导出测试验证，微信后台最终粘贴未联调。
- HTML、Markdown 下载按钮已真实点击，界面显示“已发起文件下载，请在浏览器下载列表中确认”。IAB 的 download 事件等待超时并重置工具会话，未获得可读取的下载文件；不声称已验证文件落盘。导出转换和全部内联样式由 6 项测试中的结构与安全断言覆盖。
- 手机 390×844：编辑/手机预览可切换，页面 documentElement.scrollWidth 与 clientWidth 同为 382（滚动条占位），无页面横向溢出。工具栏自身横向滚动。桌面最终截图确认焦点环可见、工具文字不再竖排。
- 最后生产页面浏览器控制台 error/warn 为空；首页、说明入口可达。

截图：

- docs/screenshots/editor-desktop.jpg（最终生产版桌面工作区）
- docs/screenshots/editor-mobile.jpg（390px 编辑布局）
- docs/screenshots/preview-mobile.jpg（390px 手机预览）
- docs/screenshots/draft-restored.jpg（恢复原稿和版本备份）
- docs/screenshots/config-error.jpg（接口配置拒绝）
- docs/screenshots/home-desktop.jpg（产品首页）

## 真实外部联调与边界

没有用户模型凭证，未调用付费模型、未把公共免费服务设为默认、未模拟凭证调用真实接口。因此外部模型真实成功、接口 CORS、模型质量、取消中的真实流量和微信公众平台最终样式未验证。浏览器拒绝剪贴板路径通过确定性校验覆盖；真实下载落盘受 IAB 下载事件能力阻塞，需在普通 Chrome/Edge 复核。

AI 目前为文本结构辅助，含图片稿先在本地编辑或先整理文字再插图。多标签编辑没有协同锁，公开说明建议仅开一个编辑页。草稿只在此浏览器，必须自行下载备份；没有伪装云同步或跨设备恢复。

临时生产服务均由本任务启动并在验收结束关闭；未占用其他任务端口，未停止他人服务。未改动主站、简历站或其他子项目。
