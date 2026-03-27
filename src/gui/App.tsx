import React from 'react';
import { TitleBar } from './components/TitleBar';
import { ChatPanel } from './components/ChatPanel';
import { ChatInput } from './components/ChatInput';
import { TerminalPanel } from './components/TerminalPanel';
import { StatusBar } from './components/StatusBar';
import { ModelSelector } from './components/ModelSelector';
import { StatsPanel } from './components/StatsPanel';
import { useChat } from './hooks/useChat';
import { useTerminal } from './hooks/useTerminal';
import { useVoice } from './hooks/useVoice';
import { useSettings } from './hooks/useSettings';
import './App.css';

export function App() {
  const { messages, steps, isLoading, sendMessage, stopMessage, mode, setMode } = useChat();
  const { entries } = useTerminal();
  const {
    isListening,
    isTranscribing,
    transcript,
    isSupported: isVoiceSupported,
    toggleListening,
    clearTranscript,
  } = useVoice({
    onComplete: (text) => {
      sendMessage(text);
      clearTranscript();
    }
  });
  const { session } = useSettings();

  const isSpecialMode = mode !== 'normal';

  return (
    <div className={`app ${isSpecialMode ? `app--${mode}` : ''}`}>
      <TitleBar mode={mode} />
      <div className="top-bar">
        <ModelSelector 
          currentModel={session.modelId} 
          currentFastModel={session.fastModelId}
          currentCodingModel={session.codingModelId}
        />
        <StatsPanel />
      </div>
      <div className="main-content">
        <ChatPanel messages={messages} steps={steps} isLoading={isLoading} />
        <TerminalPanel entries={entries} />
      </div>
      <ChatInput
        onSend={sendMessage}
        onStop={stopMessage}
        disabled={isLoading}
        isListening={isListening}
        isTranscribing={isTranscribing}
        isVoiceSupported={isVoiceSupported}
        transcript={transcript}
        onToggleVoice={toggleListening}
        onClearTranscript={clearTranscript}
      />
      <StatusBar
        model={session.model}
        totalTokens={session.totalTokens}
        isListening={isListening}
        mode={mode}
      />
    </div>
  );
}
