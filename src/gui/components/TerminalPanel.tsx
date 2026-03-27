import React, { useRef, useEffect } from 'react';
import type { TerminalEntry } from '../hooks/useTerminal';

interface TerminalPanelProps {
  entries: TerminalEntry[];
}

export function TerminalPanel({ entries }: TerminalPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  return (
    <div className="panel panel--terminal">
      <div className="panel__header">
        <span className="panel__header-icon">&#x1F4BB;</span>
        <span className="panel__header-title">Terminal</span>
      </div>
      <div className="terminal-output">
        {entries.length === 0 ? (
          <div className="terminal-empty">
            <div className="terminal-empty__icon">&#x25B6;</div>
            <div>Command output will appear here</div>
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="terminal-entry">
              <div className="terminal-command">{entry.command}</div>
              {entry.output && (
                <div className="terminal-output-text">{entry.output}</div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
