import React from 'react';

interface StatusBarProps {
  model: string;
  totalTokens: number;
  isListening: boolean;
  mode?: string;
}

export function StatusBar({ model, totalTokens, isListening, mode = 'normal' }: StatusBarProps) {
  return (
    <div className={`status-bar ${mode !== 'normal' ? `status-bar--${mode}` : ''}`}>
      <div className="status-bar__left">
        <div className="status-bar__item">
          <div className="status-bar__dot" />
          <span>Connected</span>
        </div>
        <div className="status-bar__item">
          <span>Model: {model}</span>
        </div>
        {mode !== 'normal' && (
          <div className="status-bar__item status-bar__mode">
            <span>{mode.toUpperCase()} MODE</span>
          </div>
        )}
      </div>
      <div className="status-bar__right">
        <div className="status-bar__item">
          <span>Tokens: {totalTokens.toLocaleString()}</span>
        </div>
        {isListening && (
          <div className="status-bar__item">
            <div className="status-bar__dot status-bar__dot--listening" />
            <span>Listening</span>
          </div>
        )}
      </div>
    </div>
  );
}
