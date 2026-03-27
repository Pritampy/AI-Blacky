export interface Intent {
  action: string;
  target?: string;
  modifiers?: Record<string, any>;
  confidence: number;
  raw: string;
}

const ACTION_PATTERNS: { pattern: RegExp; action: string }[] = [
  { pattern: /^install\s+(.+)/i, action: 'install' },
  { pattern: /^update\s+(.+)/i, action: 'update' },
  { pattern: /^remove\s+(.+)/i, action: 'remove' },
  { pattern: /^upgrade\s+(.+)/i, action: 'upgrade' },
  { pattern: /^check\s+(.+)/i, action: 'check' },
  { pattern: /^show\s+(.+)/i, action: 'show' },
  { pattern: /^list\s+(.+)/i, action: 'list' },
  { pattern: /^find\s+(.+)/i, action: 'find' },
  { pattern: /^search\s+(.+)/i, action: 'search' },
  { pattern: /^create\s+(.+)/i, action: 'create' },
  { pattern: /^delete\s+(.+)/i, action: 'delete' },
  { pattern: /^copy\s+(.+)/i, action: 'copy' },
  { pattern: /^move\s+(.+)/i, action: 'move' },
  { pattern: /^run\s+(.+)/i, action: 'run' },
  { pattern: /^start\s+(.+)/i, action: 'start' },
  { pattern: /^stop\s+(.+)/i, action: 'stop' },
  { pattern: /^restart\s+(.+)/i, action: 'restart' },
  { pattern: /^status\s+(.+)/i, action: 'status' },
];

const AMBIGUOUS_PHRASES = [
  'something',
  'what',
  'how',
  'maybe',
  'possibly',
  'perhaps',
  'that thing',
  'the stuff',
];

function parseIntentBasic(input: string): Intent {
  let action = 'unknown';
  let target: string | undefined;
  let confidence = 0.5;

  for (const { pattern, action: act } of ACTION_PATTERNS) {
    const match = input.match(pattern);
    if (match) {
      action = act;
      target = match[1]?.trim();
      confidence = 0.8;
      break;
    }
  }

  if (action === 'unknown') {
    target = input;
    confidence = 0.3;
  }

  const isAmbiguous = AMBIGUOUS_PHRASES.some(phrase => 
    target?.toLowerCase().includes(phrase)
  );

  if (isAmbiguous) {
    confidence = Math.min(confidence, 0.5);
  }

  return {
    action,
    target,
    confidence,
    raw: input,
  };
}

export async function parseIntent(
  input: string,
  llmClient?: any
): Promise<Intent> {
  if (!llmClient) {
    return parseIntentBasic(input);
  }

  try {
    const response = await llmClient.chat([
      {
        role: 'system',
        content: 'Parse this user command and extract: action (install, update, remove, check, run, etc.), target (what the action applies to), and confidence (0-1). Respond in JSON format: { action: string, target: string, confidence: number }',
      },
      { role: 'user', content: input },
    ]);

    try {
      const parsed = JSON.parse(response.content);
      return {
        action: parsed.action || 'unknown',
        target: parsed.target,
        confidence: Math.min(1, Math.max(0, parsed.confidence || 0.5)),
        raw: input,
      };
    } catch {
      return parseIntentBasic(input);
    }
  } catch {
    return parseIntentBasic(input);
  }
}

export function isAmbiguous(intent: Intent): boolean {
  return intent.confidence < 0.7;
}

export function extractModifiers(input: string): Record<string, any> {
  const modifiers: Record<string, any> = {};

  if (input.includes('--force') || input.includes('-f')) {
    modifiers.force = true;
  }
  if (input.includes('--verbose') || input.includes('-v')) {
    modifiers.verbose = true;
  }
  if (input.includes('--sudo')) {
    modifiers.sudo = true;
  }
  if (input.match(/\b-y\b/) || input.match(/--yes/)) {
    modifiers.yes = true;
  }

  return modifiers;
}

export default { parseIntent, isAmbiguous, extractModifiers };