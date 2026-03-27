import { MemoryStore } from './storage.js';

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
  timestamp: string;
  tokens?: number;
}

const MAX_CONTEXT_TOKENS = 12000;
const TOKENS_PER_MESSAGE = 50;

export class HistoryManager {
  private store: MemoryStore;

  constructor() {
    this.store = new MemoryStore();
  }

  async addMessage(sessionId: string, message: Omit<Message, 'timestamp'>): Promise<void> {
    const history = await this.getHistory(sessionId);
    
    const newMessage: Message = {
      ...message,
      timestamp: new Date().toISOString(),
      tokens: message.tokens || this.estimateTokens(message.content),
    };

    history.push(newMessage);

    const trimmedHistory = this.trimToContextWindow(history);
    await this.store.save(`history_${sessionId}`, trimmedHistory);
  }

  async getHistory(sessionId: string, limit?: number): Promise<Message[]> {
    const history = await this.store.load<Message[]>(`history_${sessionId}`);
    
    if (!history) {
      return [];
    }

    if (limit) {
      return history.slice(-limit);
    }

    return history;
  }

  async search(sessionId: string, query: string): Promise<Message[]> {
    const history = await this.getHistory(sessionId);
    const lowerQuery = query.toLowerCase();

    return history.filter(m => 
      m.content.toLowerCase().includes(lowerQuery)
    );
  }

  async clear(sessionId: string): Promise<void> {
    await this.store.delete(`history_${sessionId}`);
  }

  private trimToContextWindow(history: Message[]): Message[] {
    let totalTokens = 0;
    const trimmed: Message[] = [];

    for (let i = history.length - 1; i >= 0; i--) {
      const msg = history[i];
      const msgTokens = msg.tokens || this.estimateTokens(msg.content) + TOKENS_PER_MESSAGE;
      
      if (totalTokens + msgTokens <= MAX_CONTEXT_TOKENS) {
        trimmed.unshift(msg);
        totalTokens += msgTokens;
      } else {
        break;
      }
    }

    return trimmed;
  }

  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  async getTokenCount(sessionId: string): Promise<number> {
    const history = await this.getHistory(sessionId);
    return history.reduce((sum, m) => sum + (m.tokens || this.estimateTokens(m.content)), 0);
  }
}

export default HistoryManager;