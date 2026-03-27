import { MemoryStore } from './storage.js';

export interface Session {
  id: string;
  created: string;
  lastActive: string;
  metadata: {
    title?: string;
    messageCount?: number;
  };
}

function generateId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export class SessionManager {
  private store: MemoryStore;

  constructor() {
    this.store = new MemoryStore();
  }

  async create(metadata?: Partial<Session['metadata']>): Promise<Session> {
    const session: Session = {
      id: generateId(),
      created: new Date().toISOString(),
      lastActive: new Date().toISOString(),
      metadata: {
        messageCount: 0,
        ...metadata,
      },
    };

    await this.store.save(`session_${session.id}`, session);
    return session;
  }

  async get(sessionId: string): Promise<Session | null> {
    return await this.store.load<Session>(`session_${sessionId}`);
  }

  async list(): Promise<Session[]> {
    const keys = await this.store.list('session_');
    const sessions: Session[] = [];
    
    for (const key of keys) {
      const id = key.replace('session_', '');
      const session = await this.get(id);
      if (session) {
        sessions.push(session);
      }
    }

    return sessions.sort((a, b) => 
      new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime()
    );
  }

  async update(sessionId: string, data: Partial<Session>): Promise<void> {
    const session = await this.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    const updated: Session = {
      ...session,
      ...data,
      lastActive: new Date().toISOString(),
    };

    await this.store.save(`session_${sessionId}`, updated);
  }

  async delete(sessionId: string): Promise<void> {
    await this.store.delete(`session_${sessionId}`);
    await this.store.delete(`history_${sessionId}`);
  }

  async getOrCreate(sessionId?: string): Promise<Session> {
    if (sessionId) {
      const existing = await this.get(sessionId);
      if (existing) {
        await this.update(sessionId, { lastActive: new Date().toISOString() });
        return existing;
      }
    }
    return await this.create();
  }
}

export default SessionManager;