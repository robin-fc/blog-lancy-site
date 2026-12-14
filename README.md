# 墨刻 · 公众号文章排版工具

本地优先的 Tiptap 编辑器：粘贴 / Markdown 导入 → 结构编辑 → 五种版式 → 手机预览 → 微信富文本复制 / HTML、Markdown 导出 → 草稿恢复。基础流程不依赖帐号、Supabase 或 AI。

## 运行

本项目含测试依赖，使用 Node.js 22.22.2+ 或 24.15.0+（本轮验收为 24.22.1）。使用仓库现有 pnpm 锁文件进行可复现安装。

```sh
pnpm install --frozen-lockfile
pnpm dev -p 3101
pnpm lint
pnpm build
pnpm start -p 3101
```

部署前设置 `NEXT_PUBLIC_SITE_URL=https://your-domain.example` 并重新构建。默认公开域名为 https://blog.lancy.site。无其他必需环境变量。Next 16 不会在 build 中运行 lint，需分别运行。

## 使用与数据

公开的 `/guide` 提供使用、图片、隐私、来源与自托管说明。`/editor` 为 noindex 本地编辑工作区。JSON 备份可以通过「打开文件」恢复；替换前自动保留最近 5 份版本，重载恢复当前稿。Markdown 暂不支持表格和脚注。

可选 AI 仅支持 OpenAI Chat Completions 协议。用户填写服务商、Base URL、模型和 Key，浏览器直连，不经本站服务端；服务须允许 CORS。全部配置仅在内存，刷新清除，备份不含配置或 Key。公开接口须 HTTPS，本机回环服务须显式选择本地直连。提供取消、超时、预览和应用前备份。真实调用可能收费，不提供免费公共服务。

遗留云端 API 停用返回 410；旧版登录、注册、套餐、图片生成、模拟标题工具入口转到本地创作台。未将这些模拟功能包装为真实 AI。

## 验证

`pnpm test:core` 在独立 jsdom 环境验证恶意 HTML 清理、Markdown 结构往返和微信内联样式导出；不调用任何模型。浏览器验收与已知限制见 [docs/product-acceptance.md](docs/product-acceptance.md)，新增依赖来源及许可证见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 许可证

沿用仓库已有的 [MIT LICENSE](LICENSE) 及原作者署名。新增 Markdown 解析、内容清理和导出依赖遵循各自许可，副本与来源见 THIRD_PARTY_NOTICES.md 和 licenses/。
