import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from './ipc-channels.js';

export interface ElectronAPI {
  sendMessage: (message: string) => Promise<void>;
  stopMessage: () => Promise<void>;
  onResponse: (callback: (data: { content: string }) => void) => void;
  onStep: (callback: (data: { thought: string; action?: string; observation?: string }) => void) => void;
  onTerminalOutput: (callback: (data: { output: string }) => void) => void;
  onTerminalCommand: (callback: (data: { command: string }) => void) => void;
  onError: (callback: (data: { message: string }) => void) => void;
  onModeChanged: (callback: (data: { mode: string; originalMessage: string }) => void) => void;
  getConfig: () => Promise<{ apiKey?: string; model?: string; fastModel?: string; codingModel?: string; timeout?: number; logLevel?: string; showFreeModelsOnly?: boolean }>;
  setConfig: (key: string, value: string) => Promise<void>;
  getModels: () => Promise<{ 
    models: Array<{ id: string; name: string; context_length: number; supports_functions: boolean; isFree: boolean; category: string }>; 
    selectedModelId: string;
    selectedFastModelId: string;
    selectedCodingModelId: string;
  }>;
  setModel: (modelId: string) => Promise<void>;
  setModelType: (type: 'brain' | 'fast' | 'coding', modelId: string) => Promise<void>;
  getSessionInfo: () => Promise<{ 
    model: string; 
    modelId?: string; 
    fastModelId?: string;
    codingModelId?: string;
    totalTokens: number; 
    promptTokens?: number; 
    completionTokens?: number;
    isProcessing?: boolean;
  }>;
  getStats: () => Promise<{
    rlEpisodes: number;
    rlSuccessRate: number;
    rlAvgReward: number;
    rlMaxReward: number;
    rlLastUpdate: number;
    rlTrainingHistory: { episode: number; successRate: number; avgReward: number }[];
    rlCommandPatterns: { command: string; frequency: number; successRate: number }[];
    rlEpsilon: number;
    rlConfig: { learningRate: number; epsilon: number; batchSize: number; gamma: number; epsilonDecay: number; minEpsilon: number };
    memoryTotal: number;
    memoryByType: Record<string, number>;
    recentCommands: string[];
  }>;
  trainRL: () => Promise<void>;
  resetRL: () => Promise<void>;
  updateRLConfig: (config: { learningRate?: number; epsilon?: number; batchSize?: number }) => Promise<{ success: boolean }>;
  setRLEpsilon: (epsilon: number) => Promise<{ success: boolean }>;
  exportRLModel: () => Promise<string>;
  importRLModel: (data: string) => Promise<boolean>;
  windowMinimize: () => void;
  windowMaximize: () => void;
  windowClose: () => void;
  speechTranscribe: (audioData: ArrayBuffer) => Promise<string>;
  openFile: (filePath: string) => Promise<void>;
  removeAllListeners: (channel: string) => void;
}

contextBridge.exposeInMainWorld('electronAPI', {
  sendMessage: (message: string) => ipcRenderer.invoke(IPC.CHAT_SEND, message),
  stopMessage: () => ipcRenderer.invoke(IPC.CHAT_STOP),

  onResponse: (callback: (data: { content: string }) => void) => {
    ipcRenderer.on(IPC.CHAT_RESPONSE, (_event, data) => callback(data));
  },

  onStep: (callback: (data: { thought: string; action?: string; observation?: string }) => void) => {
    ipcRenderer.on(IPC.CHAT_STEP, (_event, data) => callback(data));
  },

  onTerminalOutput: (callback: (data: { output: string }) => void) => {
    ipcRenderer.on(IPC.TERMINAL_OUTPUT, (_event, data) => callback(data));
  },

  onTerminalCommand: (callback: (data: { command: string }) => void) => {
    ipcRenderer.on(IPC.TERMINAL_COMMAND, (_event, data) => callback(data));
  },

  onError: (callback: (data: { message: string }) => void) => {
    ipcRenderer.on(IPC.CHAT_ERROR, (_event, data) => callback(data));
  },

  onModeChanged: (callback: (data: { mode: string; originalMessage: string }) => void) => {
    ipcRenderer.on(IPC.MODE_CHANGED, (_event, data) => callback(data));
  },

  getConfig: () => ipcRenderer.invoke(IPC.CONFIG_GET),
  setConfig: (key: string, value: string) => ipcRenderer.invoke(IPC.CONFIG_SET, key, value),
  getModels: () => ipcRenderer.invoke(IPC.MODELS_LIST),
  setModel: (modelId: string) => ipcRenderer.invoke(IPC.MODELS_SET, modelId),
  setModelType: (type: string, modelId: string) => ipcRenderer.invoke(IPC.MODELS_SET_TYPE, type, modelId),
  getSessionInfo: () => ipcRenderer.invoke(IPC.SESSION_INFO),
  getStats: () => ipcRenderer.invoke('stats:get'),
  trainRL: () => ipcRenderer.invoke('rl:train'),
  resetRL: () => ipcRenderer.invoke('rl:reset'),
  updateRLConfig: (config: { learningRate?: number; epsilon?: number; batchSize?: number }) => ipcRenderer.invoke('rl:updateConfig', config),
  setRLEpsilon: (epsilon: number) => ipcRenderer.invoke('rl:setEpsilon', epsilon),
  exportRLModel: () => ipcRenderer.invoke('rl:export'),
  importRLModel: (data: string) => ipcRenderer.invoke('rl:import', data),

  windowMinimize: () => ipcRenderer.send(IPC.WINDOW_MINIMIZE),
  windowMaximize: () => ipcRenderer.send(IPC.WINDOW_MAXIMIZE),
  windowClose: () => ipcRenderer.send(IPC.WINDOW_CLOSE),

  speechTranscribe: (audioData: ArrayBuffer) => ipcRenderer.invoke(IPC.SPEECH_TRANSCRIBE, audioData),

  openFile: (filePath: string) => ipcRenderer.invoke(IPC.FILE_OPEN, filePath),

  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },
} satisfies ElectronAPI);
