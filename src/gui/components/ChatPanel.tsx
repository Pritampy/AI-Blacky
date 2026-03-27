import React, { useRef, useEffect } from 'react';
import type { ChatMessage, ReActStep } from '../hooks/useChat';
import { MessageBubble } from './MessageBubble';

interface ChatPanelProps {
  messages: ChatMessage[];
  steps: ReActStep[];
  isLoading: boolean;
}

export function ChatPanel({ messages, steps, isLoading }: ChatPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, steps, isLoading]);

  const isEmpty = messages.length === 0 && !isLoading;

  return (
    <div className="panel panel--chat">
      <div className="panel__header">
        <span className="panel__header-icon">&#x1F4AC;</span>
        <span className="panel__header-title">Chat</span>
      </div>
      <div className="chat-messages">
        {isEmpty && (
          <div className="welcome">
            <div className="welcome__title">Ubuntu AI Agent</div>
            <div className="welcome__subtitle">
              Ask me to run commands, manage files, check system status, or
              anything else on your Ubuntu system.
            </div>
            <div className="welcome__hint">
              Press <kbd>Enter</kbd> to send a message or click the mic for
              voice input
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {steps.map((step, i) => (
          <div key={`step-${i}`} className="step-indicator">
            <div className="step-indicator__label">ReAct Step {i + 1}</div>
            {step.thought && <div>{step.thought}</div>}
            {step.action && (
              <div className="step-indicator__action">
                RUN: {step.action}
              </div>
            )}
            {step.observation && (
              <div className="step-indicator__observation">
                {step.observation}
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="loading-indicator">
            <div className="loading-indicator__dots">
              <div className="loading-indicator__dot" />
              <div className="loading-indicator__dot" />
              <div className="loading-indicator__dot" />
            </div>
            <span className="loading-indicator__text">Processing...</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
