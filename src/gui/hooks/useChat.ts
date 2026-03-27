import { useState, useEffect, useCallback, useRef } from 'react';
import type { ElectronAPI } from '../../electron/preload.js';

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'ai' | 'error';
  content: string;
  timestamp: number;
}

export interface ReActStep {
  thought: string;
  action?: string;
  observation?: string;
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [steps, setSteps] = useState<ReActStep[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<string>('normal');
  const idCounter = useRef(0);

  const makeId = () => `msg-${Date.now()}-${idCounter.current++}`;

  useEffect(() => {
    const api = window.electronAPI;

    api.onResponse((data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: 'ai',
          content: data.content,
          timestamp: Date.now(),
        },
      ]);
      setSteps([]);
      setIsLoading(false);
    });

    api.onStep((data) => {
      if (data.action || data.thought) {
        setSteps((prev) => [...prev, data]);
      }
    });

    api.onError((data) => {
      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: 'error',
          content: data.message,
          timestamp: Date.now(),
        },
      ]);
      setSteps([]);
      setIsLoading(false);
    });

    api.onModeChanged((data) => {
      setMode(data.mode);
    });

    return () => {
      api.removeAllListeners('chat:response');
      api.removeAllListeners('chat:step');
      api.removeAllListeners('chat:error');
      api.removeAllListeners('mode:changed');
    };
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return;

      setMessages((prev) => [
        ...prev,
        {
          id: makeId(),
          role: 'user',
          content: text.trim(),
          timestamp: Date.now(),
        },
      ]);
      setSteps([]);
      setIsLoading(true);

      try {
        await window.electronAPI.sendMessage(text.trim());
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: makeId(),
            role: 'error',
            content: err instanceof Error ? err.message : 'Unknown error',
            timestamp: Date.now(),
          },
        ]);
        setIsLoading(false);
      }
    },
    [isLoading]
  );

  const stopMessage = useCallback(async () => {
    if (!isLoading) return;
    try {
      await window.electronAPI.stopMessage();
      setIsLoading(false);
    } catch (err) {
      console.error('Failed to stop:', err);
    }
  }, [isLoading]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setSteps([]);
  }, []);

  return { messages, steps, isLoading, sendMessage, stopMessage, clearMessages, mode, setMode };
}
