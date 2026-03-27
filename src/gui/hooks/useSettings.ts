import { useState, useEffect, useCallback } from 'react';

interface AppConfig {
  apiKey?: string;
  model?: string;
  timeout?: number;
  logLevel?: string;
}

interface SessionInfo {
  model: string;
  modelId: string;
  fastModelId?: string;
  codingModelId?: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
}

export function useSettings() {
  const [config, setConfig] = useState<AppConfig>({});
  const [session, setSession] = useState<SessionInfo>({
    model: 'GPT-4o Mini',
    modelId: 'openai/gpt-4o-mini',
    totalTokens: 0,
    promptTokens: 0,
    completionTokens: 0,
  });

  const loadConfig = useCallback(async () => {
    try {
      const cfg = await window.electronAPI.getConfig();
      setConfig(cfg);
    } catch {}
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const info = await window.electronAPI.getSessionInfo();
      setSession(prev => ({
        ...prev,
        model: info.model,
        modelId: info.modelId || prev.modelId,
        fastModelId: info.fastModelId ?? prev.fastModelId,
        codingModelId: info.codingModelId ?? prev.codingModelId,
        totalTokens: info.totalTokens,
        promptTokens: info.promptTokens ?? prev.promptTokens,
        completionTokens: info.completionTokens ?? prev.completionTokens,
      }));
    } catch {}
  }, []);

  const updateConfig = useCallback(
    async (key: string, value: string) => {
      try {
        await window.electronAPI.setConfig(key, value);
        setConfig((prev) => ({ ...prev, [key]: value }));
      } catch {}
    },
    []
  );

  useEffect(() => {
    loadConfig();
    refreshSession();

    const interval = setInterval(refreshSession, 5000);
    return () => clearInterval(interval);
  }, [loadConfig, refreshSession]);

  return { config, session, updateConfig, loadConfig, refreshSession };
}
