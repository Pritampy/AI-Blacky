import { formatError, ErrorType } from './messages.js';

export interface RecoverySuggestion {
  action: string;
  command?: string;
  description: string;
}

const SUGGESTIONS_BY_TYPE: Record<ErrorType, RecoverySuggestion[]> = {
  api: [
    { action: 'Check API key', command: 'echo $OPENROUTER_API_KEY', description: 'Verify your API key is set correctly' },
    { action: 'Try different model', description: 'Some models may be temporarily unavailable' },
    { action: 'Check rate limits', description: 'You may have hit API rate limits' },
  ],
  config: [
    { action: 'Run config command', command: 'ubuntu-ai-agent config', description: 'Check and update configuration' },
    { action: 'Reset config', command: 'rm ~/.config/ubuntu-ai-agent/config.json', description: 'Remove config file to reset to defaults' },
  ],
  execution: [
    { action: 'Check command syntax', description: 'Verify the command is correct' },
    { action: 'Run with --debug', command: 'ubuntu-ai-agent --debug ask "..."', description: 'Get more information about the error' },
    { action: 'Check dependencies', description: 'Ensure required tools are installed' },
  ],
  timeout: [
    { action: 'Increase timeout', description: 'Set a longer timeout in config' },
    { action: 'Retry request', description: 'Network issues may be temporary' },
    { action: 'Check connection', description: 'Verify your internet connection' },
  ],
  permission: [
    { action: 'Check file permissions', command: 'ls -la <path>', description: 'Verify you have access to the file' },
    { action: 'Use sudo carefully', description: 'Elevated privileges may be required' },
  ],
  validation: [
    { action: 'Check input format', description: 'Ensure your input matches expected format' },
    { action: 'Review documentation', description: 'Check command usage and options' },
  ],
  unknown: [
    { action: 'Run with --debug', command: 'ubuntu-ai-agent --debug ask "..."', description: 'Get detailed error information' },
    { action: 'Check logs', command: 'journalctl -u ubuntu-ai-agent', description: 'Review system logs for more details' },
  ],
};

export function getRecoverySuggestions(error: Error): RecoverySuggestion[] {
  const formatted = formatError(error);
  return SUGGESTIONS_BY_TYPE[formatted.type] || SUGGESTIONS_BY_TYPE.unknown;
}

export default { getRecoverySuggestions };