import { Message } from '../ai/client.js';

export interface ContextConfig {
  model: {
    id: string;
    name: string;
    context_length: number;
  };
  history?: Message[];
  tools?: string[];
}

export function buildSystemPrompt(config: ContextConfig): string {
  const parts: string[] = [
    'You are an AI agent that helps users accomplish system tasks on Ubuntu Linux.',
    '',
    'You must use the ReAct (Reasoning + Acting) pattern: think, act, observe, repeat.',
    '',
  ];

  if (config.tools && config.tools.length > 0) {
    parts.push('Available tools:');
    for (const tool of config.tools) {
      parts.push(`- ${tool}`);
    }
    parts.push('');
  }

  parts.push('Respond in the following format:');
  parts.push('THOUGHT: <your reasoning>');
  parts.push('ACTION: <tool_name or "none">');
  parts.push('ACTION_INPUT: <JSON input or null>');

  return parts.join('\n');
}

export function buildMessages(input: string, context: ContextConfig): Message[] {
  const systemPrompt = buildSystemPrompt(context);
  const messages: Message[] = [
    { role: 'system', content: systemPrompt },
  ];

  if (context.history && context.history.length > 0) {
    messages.push(...context.history);
  }

  messages.push({ role: 'user', content: input });

  return messages;
}

export function truncateHistory(
  messages: Message[],
  maxTokens: number,
  estimateTokens: (text: string) => number
): Message[] {
  if (!messages || messages.length === 0) return messages;

  const systemMessages = messages.filter(m => m.role === 'system');
  const historyMessages = messages.filter(m => m.role !== 'system');

  let tokenCount = 0;
  const keptMessages: Message[] = [...systemMessages];

  for (let i = historyMessages.length - 1; i >= 0; i--) {
    const msg = historyMessages[i];
    const msgTokens = estimateTokens(msg.content);

    if (tokenCount + msgTokens <= maxTokens) {
      keptMessages.unshift(msg);
      tokenCount += msgTokens;
    } else {
      break;
    }
  }

  return keptMessages;
}

export default { buildSystemPrompt, buildMessages, truncateHistory };