export interface ModelInfo {
  id: string;
  name: string;
  context_length: number;
  supports_functions: boolean;
  isFree: boolean;
  category: 'brain' | 'fast' | 'coding' | 'vision';
}

const availableModels: ModelInfo[] = [
  // Fast models (small, quick)
  {
    id: 'nvidia/nemotron-mini-4b-instruct',
    name: 'Nemotron Mini 4B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'nvidia/llama-3.1-nemotron-nano-8b-v1',
    name: 'Nemotron Nano 8B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'google/gemma-2-2b-it',
    name: 'Gemma 2 2B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'google/gemma-2-9b-it',
    name: 'Gemma 2 9B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'google/gemma-3-4b-it',
    name: 'Gemma 3 4B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'google/gemma-3-1b-it',
    name: 'Gemma 3 1B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'meta/llama-3.1-8b-instruct',
    name: 'Llama 3.1 8B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'meta/llama-3.2-1b-instruct',
    name: 'Llama 3.2 1B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'meta/llama-3.2-3b-instruct',
    name: 'Llama 3.2 3B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'meta/llama3-8b-instruct',
    name: 'Llama 3 8B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'mistralai/mistral-7b-instruct-v0.2',
    name: 'Mistral 7B v0.2',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'mistralai/mistral-7b-instruct-v0.3',
    name: 'Mistral 7B v0.3',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'qwen/qwen2-7b-instruct',
    name: 'Qwen 2 7B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'qwen/qwen2.5-7b-instruct',
    name: 'Qwen 2.5 7B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'microsoft/phi-3-mini-4k-instruct',
    name: 'Phi-3 Mini 4K',
    context_length: 4096,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'microsoft/phi-3-mini-128k-instruct',
    name: 'Phi-3 Mini 128K',
    context_length: 131072,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'microsoft/phi-3-small-8k-instruct',
    name: 'Phi-3 Small 8K',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'microsoft/phi-3.5-mini-instruct',
    name: 'Phi-3.5 Mini',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'microsoft/phi-4-mini-instruct',
    name: 'Phi-4 Mini',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'microsoft/phi-4-mini-flash-reasoning',
    name: 'Phi-4 Mini Flash',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'bigcode/starcoder2-7b',
    name: 'StarCoder 2 7B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'ibm/granite-3.0-8b-instruct',
    name: 'Granite 3.0 8B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'ibm/granite-3.0-3b-a800m-instruct',
    name: 'Granite 3.0 3B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'mediatek/breeze-7b-instruct',
    name: 'Breeze 7B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  {
    id: 'upstage/solar-10.7b-instruct',
    name: 'Solar 10.7B',
    context_length: 4096,
    supports_functions: false,
    isFree: true,
    category: 'fast',
  },
  // Brain models (reasoning, general)
  {
    id: 'nvidia/ai-llama-3-1-70b-instruct',
    name: 'Llama 3.1 70B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'meta/llama-3.1-70b-instruct',
    name: 'Llama 3.1 70B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'meta/llama-3.1-405b-instruct',
    name: 'Llama 3.1 405B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'meta/llama-3.3-70b-instruct',
    name: 'Llama 3.3 70B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'meta/llama3-70b-instruct',
    name: 'Llama 3 70B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'meta/llama2-70b',
    name: 'Llama 2 70B',
    context_length: 4096,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/llama-3.1-nemotron-70b-instruct',
    name: 'Nemotron 70B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/llama-3.1-nemotron-51b-instruct',
    name: 'Nemotron 51B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/nemotron-3-super-120b-a12b',
    name: 'Nemotron 3 Super 120B',
    context_length: 262144,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/nemotron-4-340b-instruct',
    name: 'Nemotron 4 340B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/llama3-chatqa-1.5-70b',
    name: 'Llama3 ChatQA 70B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/llama3-chatqa-1.5-8b',
    name: 'Llama3 ChatQA 8B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mistral-large',
    name: 'Mistral Large',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mistral-large-2-instruct',
    name: 'Mistral Large 2',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mistral-large-3-675b-instruct-2512',
    name: 'Mistral Large 3',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mistral-medium-3-instruct',
    name: 'Mistral Medium 3',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mistral-small-24b-instruct',
    name: 'Mistral Small 24B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mixtral-8x22b-instruct-v0.1',
    name: 'Mixtral 8x22B',
    context_length: 65536,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mixtral-8x7b-instruct-v0.1',
    name: 'Mixtral 8x7B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'mistralai/mistral-nemotron',
    name: 'Mistral Nemotron',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'google/gemma-2-27b-it',
    name: 'Gemma 2 27B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'google/gemma-3-27b-it',
    name: 'Gemma 3 27B',
    context_length: 131072,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'google/gemma-3-12b-it',
    name: 'Gemma 3 12B',
    context_length: 131072,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'google/gemma-7b',
    name: 'Gemma 7B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'google/gemma-2b',
    name: 'Gemma 2B',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'deepseek-ai/deepseek-v3.1',
    name: 'DeepSeek V3',
    context_length: 163840,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'deepseek-ai/deepseek-v3.2',
    name: 'DeepSeek V3.2',
    context_length: 163840,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'deepseek-ai/deepseek-r1-distill-qwen-32b',
    name: 'DeepSeek R1 (Qwen 32B)',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'deepseek-ai/deepseek-r1-distill-qwen-14b',
    name: 'DeepSeek R1 (Qwen 14B)',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'deepseek-ai/deepseek-r1-distill-qwen-7b',
    name: 'DeepSeek R1 (Qwen 7B)',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'deepseek-ai/deepseek-r1-distill-llama-8b',
    name: 'DeepSeek R1 (Llama 8B)',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'qwen/qwen2.5-coder-7b-instruct',
    name: 'Qwen Coder 7B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'databricks/dbrx-instruct',
    name: 'DBRX',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: '01-ai/yi-large',
    name: 'Yi Large',
    context_length: 16000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'abacusai/dracarys-llama-3.1-70b-instruct',
    name: 'Dracarys Llama 3.1 70B',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'ai21labs/jamba-1.5-large-instruct',
    name: 'Jamba 1.5 Large',
    context_length: 256000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'ai21labs/jamba-1.5-mini-instruct',
    name: 'Jamba 1.5 Mini',
    context_length: 256000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'moonshotai/kimi-k2-instruct',
    name: 'Kimi K2',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'moonshotai/kimi-k2.5',
    name: 'Kimi K2.5',
    context_length: 128000,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  {
    id: 'nvidia/cosmos-reason2-8b',
    name: 'Cosmos Reason 2 8B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'brain',
  },
  // Coding models
  {
    id: 'meta/codellama-70b',
    name: 'Code Llama 70B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'deepseek-ai/deepseek-coder-6.7b-instruct',
    name: 'DeepSeek Coder 6.7B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'qwen/qwen2.5-coder-32b-instruct',
    name: 'Qwen Coder 32B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'google/codegemma-7b',
    name: 'CodeGemma 7B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'google/codegemma-1.1-7b',
    name: 'CodeGemma 1.1 7B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'mistralai/codestral-22b-instruct-v0.1',
    name: 'Codestral 22B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'mistralai/devstral-2-123b-instruct-2512',
    name: 'Devstral 2 123B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'mistralai/mamba-codestral-7b-v0.1',
    name: 'Mamba Codestral 7B',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'bigcode/starcoder2-15b',
    name: 'StarCoder 2 15B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'ibm/granite-8b-code-instruct',
    name: 'Granite 8B Code',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  {
    id: 'ibm/granite-34b-code-instruct',
    name: 'Granite 34B Code',
    context_length: 8192,
    supports_functions: false,
    isFree: true,
    category: 'coding',
  },
  // Vision models
  {
    id: 'meta/llama-3.2-11b-vision-instruct',
    name: 'Llama 3.2 11B Vision',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'vision',
  },
  {
    id: 'meta/llama-3.2-90b-vision-instruct',
    name: 'Llama 3.2 90B Vision',
    context_length: 32768,
    supports_functions: false,
    isFree: true,
    category: 'vision',
  },
  {
    id: 'google/paligemma',
    name: 'PaliGemma',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'vision',
  },
  {
    id: 'nvidia/neva-22b',
    name: 'Neva 22B',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'vision',
  },
  {
    id: 'nvidia/vila',
    name: 'VILA',
    context_length: 16384,
    supports_functions: false,
    isFree: true,
    category: 'vision',
  },
  {
    id: 'microsoft/kosmos-2',
    name: 'Kosmos 2',
    context_length: 2048,
    supports_functions: false,
    isFree: true,
    category: 'vision',
  },
];

const defaultModelId = 'nvidia/ai-llama-3-1-70b-instruct';
const defaultFastModelId = 'nvidia/nemotron-mini-4b-instruct';
const defaultCodingModelId = 'meta/codellama-70b';

function findModel(modelId: string, fallbackId: string, fallbackIndex = 0): ModelInfo {
  const model = availableModels.find(m => m.id === modelId);
  if (model) return model;
  
  const fallback = availableModels.find(m => m.id === fallbackId);
  if (fallback) return fallback;
  
  return availableModels[fallbackIndex] || availableModels[0]!;
}

export function getModel(modelId?: string): ModelInfo {
  if (modelId) {
    return findModel(modelId, defaultModelId, 0);
  }
  return findModel(defaultModelId, defaultModelId, 0);
}

export function getFastModel(modelId?: string): ModelInfo {
  if (modelId) {
    return findModel(modelId, defaultFastModelId, 0);
  }
  return findModel(defaultFastModelId, defaultFastModelId, 0);
}

export function getCodingModel(modelId?: string): ModelInfo {
  if (modelId) {
    return findModel(modelId, defaultCodingModelId, 0);
  }
  return findModel(defaultCodingModelId, defaultCodingModelId, 0);
}

export function getBrainModel(modelId?: string): ModelInfo {
  if (modelId) {
    const model = availableModels.find(m => m.id === modelId);
    if (model) return model;
  }
  const brainModels = availableModels.filter(m => m.category === 'brain');
  return brainModels[0] || getModel();
}

export function listModels(): ModelInfo[] {
  return availableModels;
}

export function listFreeModels(): ModelInfo[] {
  return availableModels.filter(m => m.isFree);
}

export function listModelsByCategory(category: ModelInfo['category']): ModelInfo[] {
  return availableModels.filter(m => m.category === category);
}

export function getDefaultModelId(): string {
  return defaultModelId;
}

export function getDefaultFastModelId(): string {
  return defaultFastModelId;
}

export default { 
  getModel, 
  getFastModel,
  getCodingModel,
  getBrainModel,
  listModels, 
  listFreeModels,
  listModelsByCategory,
  getDefaultModelId,
  getDefaultFastModelId 
};
