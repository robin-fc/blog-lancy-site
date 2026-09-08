"use client";

import { useState } from "react";
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AI_PROVIDERS,
  getAIProvider,
  type AIProviderConfig,
  type AIProviderId,
  type AIProtocol,
} from "@/lib/ai-providers";
import { cn } from "@/lib/utils";

interface AIProviderDialogProps {
  config: AIProviderConfig;
  onSave: (config: AIProviderConfig) => void;
}

export function AIProviderDialog({ config, onSave }: AIProviderDialogProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(config);
  const [showKey, setShowKey] = useState(false);

  const currentProvider = getAIProvider(config.providerId);
  const draftProvider = getAIProvider(draft.providerId);
  const valid =
    Boolean(draft.baseUrl.trim()) &&
    Boolean(draft.model.trim()) &&
    Boolean(draft.apiKey?.trim());

  const openDialog = () => {
    setDraft(config);
    setShowKey(false);
    setOpen(true);
  };

  const selectProvider = (providerId: AIProviderId) => {
    const provider = getAIProvider(providerId);
    if (!provider) return;
    setDraft({
      providerId,
      protocol: provider.protocol,
      baseUrl: provider.baseUrl,
      model: provider.defaultModel,
      apiKey: "",
    });
  };

  const save = () => {
    if (!valid) return;
    onSave({
      ...draft,
      baseUrl: draft.baseUrl.trim(),
      model: draft.model.trim(),
      apiKey: draft.apiKey?.trim() || undefined,
    });
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="flex w-full items-center justify-between rounded-md border border-[#d4cdbf] bg-[#fffdf8] px-3 py-2.5 text-left transition-colors hover:border-[#8d8c83]"
      >
        <span>
          <span className="block text-[10px] font-bold tracking-[0.14em] text-[#91938b]">
            AI 服务商
          </span>
          <span className="mt-0.5 block text-sm font-bold text-[#30322d]">
            {currentProvider?.shortName || "自定义"} · {config.model}
          </span>
        </span>
        <Settings2 className="h-4 w-4 text-[#777a71]" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
          <button
            type="button"
            aria-label="关闭 AI 服务商设置"
            className="absolute inset-0 bg-[#151713]/70 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="provider-dialog-title"
            className="relative max-h-[92vh] w-full max-w-2xl overflow-auto rounded-lg border border-[#aaa294] bg-[#fffdf8] shadow-2xl"
          >
            <header className="sticky top-0 z-10 flex items-start justify-between border-b border-[#d8d1c4] bg-[#f1ece1] px-5 py-4 sm:px-6">
              <div>
                <p className="mb-1 text-[10px] font-bold tracking-[0.2em] text-[#b23c22]">
                  MODEL PROVIDER
                </p>
                <h2 id="provider-dialog-title" className="font-display text-2xl font-bold">
                  选择 AI 服务商
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md p-2 text-[#6b6e65] hover:bg-[#e3dccf]"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className="space-y-6 p-5 sm:p-6">
              <div>
                <label className="mb-2 block text-xs font-bold text-[#55584f]">服务商</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {AI_PROVIDERS.map((provider) => (
                    <button
                      type="button"
                      key={provider.id}
                      onClick={() => selectProvider(provider.id)}
                      className={cn(
                        "rounded-md border p-3 text-left transition-all",
                        draft.providerId === provider.id
                          ? "border-[#b23c22] bg-[#fff7f2] shadow-[3px_3px_0_rgba(178,60,34,0.13)]"
                          : "border-[#d8d1c4] bg-white hover:border-[#929189]",
                      )}
                    >
                      <span className="flex items-center justify-between text-sm font-bold">
                        {provider.shortName}
                        {provider.id === "agnes" && (
                          <span className="rounded-full bg-[#d64b2a] px-1.5 py-0.5 text-[9px] text-white">
                            默认
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-[10px] leading-4 text-[#85877f]">
                        {provider.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {draft.providerId === "custom" && (
                <div>
                  <label className="mb-2 block text-xs font-bold text-[#55584f]">兼容协议</label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { value: "openai", label: "Chat Completions" },
                      { value: "openai-responses", label: "Responses" },
                      { value: "anthropic", label: "Anthropic" },
                      { value: "gemini", label: "Gemini" },
                    ].map((protocol) => (
                      <button
                        type="button"
                        key={protocol.value}
                        onClick={() =>
                          setDraft({
                            ...draft,
                            protocol: protocol.value as AIProtocol,
                          })
                        }
                        className={cn(
                          "rounded-md border px-3 py-2 text-xs font-semibold",
                          draft.protocol === protocol.value
                            ? "border-[#526653] bg-[#eef2eb] text-[#405243]"
                            : "border-[#d8d1c4] bg-white",
                        )}
                      >
                        {protocol.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-[#55584f]">模型名称</span>
                  <input
                    value={draft.model}
                    onChange={(event) => setDraft({ ...draft, model: event.target.value })}
                    list="provider-models"
                    placeholder="例如 agnes-2.0-flash"
                    className="h-11 w-full rounded-md border border-[#cfc7b9] bg-white px-3 text-sm outline-none focus:border-[#b23c22]"
                  />
                  <datalist id="provider-models">
                    {(draftProvider?.models || []).map((model) => (
                      <option key={model.id} value={model.id}>{model.label}</option>
                    ))}
                  </datalist>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-[#55584f]">Base URL</span>
                  <input
                    type="url"
                    value={draft.baseUrl}
                    onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })}
                    placeholder="https://api.example.com/v1"
                    className="h-11 w-full rounded-md border border-[#cfc7b9] bg-white px-3 text-sm outline-none focus:border-[#b23c22]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#55584f]">
                  <KeyRound className="h-3.5 w-3.5" />
                  API Key（必填）
                </span>
                <div className="relative">
                  <input
                    type={showKey ? "text" : "password"}
                    value={draft.apiKey || ""}
                    onChange={(event) => setDraft({ ...draft, apiKey: event.target.value })}
                    placeholder="仅用于本次页面会话，刷新后清除"
                    autoComplete="off"
                    className="h-11 w-full rounded-md border border-[#cfc7b9] bg-white px-3 pr-11 text-sm outline-none focus:border-[#b23c22]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((value) => !value)}
                    className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[#85877f]"
                    aria-label={showKey ? "隐藏 API Key" : "显示 API Key"}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <div className="rounded-md border border-[#ccd6c9] bg-[#f0f4ed] p-3 text-xs leading-5 text-[#586458]">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck className="h-4 w-4" />
                  密钥处理方式
                </p>
                <p className="mt-1">
                  Key 只保留在当前页面内存中，通过本站服务端即时转发给所选服务商，不写入浏览器存储、数据库或服务端配置。刷新或关闭页面后自动清除。
                </p>
              </div>
            </div>

            <footer className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-[#d8d1c4] bg-[#f6f2e9] px-5 py-4 sm:px-6">
              <p className="hidden text-[10px] text-[#85877f] sm:block">
                支持 Chat Completions、Responses、Messages、generateContent
              </p>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>取消</Button>
                <Button onClick={save} disabled={!valid}>
                  <Check className="h-4 w-4" />
                  保存配置
                </Button>
              </div>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
