import { useState, useEffect, useRef } from 'react';

export interface TerminalEntry {
  id: string;
  command: string;
  output: string;
  timestamp: number;
}

export function useTerminal() {
  const [entries, setEntries] = useState<TerminalEntry[]>([]);
  const currentEntry = useRef<TerminalEntry | null>(null);
  const idCounter = useRef(0);

  useEffect(() => {
    const api = window.electronAPI;

    api.onTerminalCommand((data) => {
      const entry: TerminalEntry = {
        id: `term-${Date.now()}-${idCounter.current++}`,
        command: data.command,
        output: '',
        timestamp: Date.now(),
      };
      currentEntry.current = entry;
      setEntries((prev) => [...prev, entry]);
    });

    api.onTerminalOutput((data) => {
      if (currentEntry.current) {
        currentEntry.current.output += data.output;
        // Trigger re-render by creating a new array
        setEntries((prev) =>
          prev.map((e) =>
            e.id === currentEntry.current!.id
              ? { ...e, output: currentEntry.current!.output }
              : e
          )
        );
      }
    });

    return () => {
      api.removeAllListeners('terminal:output');
      api.removeAllListeners('terminal:command');
    };
  }, []);

  const clearTerminal = () => {
    setEntries([]);
    currentEntry.current = null;
  };

  return { entries, clearTerminal };
}
