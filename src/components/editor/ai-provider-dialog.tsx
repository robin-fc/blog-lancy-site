"use client";
import { useState } from "react";
import { AI_PROVIDERS, validateAIConfig, type AIProviderConfig, type AIProviderId } from "@/lib/ai-providers";

export function AIProviderDialog({ config, onSave }: { config: AIProviderConfig; onSave: (config: AIProviderConfig) => void }) {
  const [message, setMessage] = useState("");
  const update = (patch: Partial<AIProviderConfig>) => { onSave({ ...config, ...patch }); setMessage(""); };
  return <details className="tool-details">
    <summary>配置可选 AI 辅助</summary>
    <div className="space-y-4 pt-4">
      <p className="text-xs leading-6 text-[#62655d]">只支持 OpenAI Chat Completions 兼容协议。正文和 Key 由浏览器直接发送至你填写的地址；需要服务允许 CORS。本站不提供默认模型或额度。配置仅在当前页面内存中，刷新即清除。</p>
      <label className="field">服务商<select value={config.providerId} onChange={(e) => { const id = e.target.value as AIProviderId; update({ providerId: id, baseUrl: AI_PROVIDERS.find((p) => p.id === id)?.baseUrl || "", model: "", apiKey: "" }); }}>
        {AI_PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.shortName}</option>)}
      </select></label>
      <label className="field">Base URL（不含 /chat/completions）<input type="url" value={config.baseUrl} onChange={(e) => update({ baseUrl: e.target.value })} placeholder="https://api.example.com/v1" autoComplete="off" /></label>
      <label className="field">模型名称<input value={config.model} onChange={(e) => update({ model: e.target.value })} placeholder="填写服务实际支持的模型 ID" /></label>
      <label className="field">API Key<input type="password" value={config.apiKey || ""} onChange={(e) => update({ apiKey: e.target.value })} autoComplete="off" spellCheck={false} /></label>
      <label className="flex items-start gap-2 text-xs leading-6"><input type="checkbox" checked={!!config.localDirect} onChange={(e) => update({ localDirect: e.target.checked })} />本地模型直连（只允许本机回环地址，可不填 Key；仍受浏览器 CORS / 混合内容策略限制）</label>
      <div className="flex flex-wrap gap-2">
        <button className="tool-button" onClick={() => setMessage(validateAIConfig(config) || "配置格式有效。此检查不发送请求；只有点击生成预览时才会调用模型。")}>检查配置格式</button>
        <button className="tool-button" onClick={() => { update({ apiKey: "" }); setMessage("已清除内存中的 API Key"); }}>清除 Key</button>
      </div>
      {message && <p role="status" className="text-xs leading-6">{message}</p>}
    </div>
  </details>;
}
