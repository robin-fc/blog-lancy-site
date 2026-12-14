# 新增依赖与参考来源

- 工作流参考：https://github.com/doocs/md ，2026-12-14 查验 README 与 LICENSE（WTFPL v2）。仅参考 Markdown 输入、预览、微信复制的工作流，未复制其代码，未声称重构此产品。
- Marked 18.4.1：https://github.com/markedjs/marked ，MIT；用于 Markdown 解析，许可副本 licenses/Marked-MIT.txt。
- DOMPurify 3.5.1：https://github.com/cure53/DOMPurify ，Apache-2.0 OR MPL-2.0；用于 HTML 允许列表清理，许可副本 licenses/DOMPurify-Apache-2.0.txt 与 licenses/DOMPurify-MPL-2.0.txt。
- Turndown 7.2.5：https://github.com/mixmark-io/turndown ，MIT；用于结构化 Markdown 导出，许可副本 licenses/Turndown-MIT.txt。
- 测试工具：jsdom（MIT）、tsx（MIT）、@types/jsdom 与 @types/turndown（MIT），仅开发依赖；许可证由对应 npm 包提供，构建产物不引入测试运行器。
- 现有 Tiptap / React / Next.js 等依赖继续使用原项目版本与其包内许可。本文没有改变项目整体授权；总任务复核确认仓库已有受 Git 跟踪的 MIT LICENSE，沿用原署名，第三方依赖遵循其各自许可。
