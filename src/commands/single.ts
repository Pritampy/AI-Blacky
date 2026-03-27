import { OpenRouterClient } from '../ai/client.js';
import { getModel } from '../ai/models.js';
import { runReActLoop } from '../agent/react.js';
import { yellow, green, red, cyan } from '../utils/colors.js';
import { loadConfig } from '../config/file.js';

export interface SingleCommandOptions {
  prompt: string;
  debug?: boolean;
  config?: string;
}

async function getApiKey(): Promise<string | null> {
  const envKey = process.env.OPENROUTER_API_KEY;
  if (envKey) return envKey;
  
  try {
    const cfg = await loadConfig();
    if (cfg.apiKey) return cfg.apiKey;
  } catch {}
  
  return null;
}

const GREETINGS = ['hello', 'hi', 'hey', 'help', '?'];
const SYSTEM_ONLY_PROMPT = `You are a helpful Ubuntu AI assistant. Respond concisely to user requests.`;

export async function runSingleCommand(options: SingleCommandOptions): Promise<void> {
  const { prompt, debug = false } = options;

  console.log(yellow(`Processing: ${prompt}`));

  const apiKey = await getApiKey();
  
  if (!apiKey) {
    console.log(red('Error: OPENROUTER_API_KEY not set'));
    return;
  }

  try {
    const client = new OpenRouterClient(apiKey);
    const model = getModel();
    client.setModel(model.id);

    const isSimpleGreeting = GREETINGS.some(g => prompt.toLowerCase().startsWith(g));
    
    if (isSimpleGreeting) {
      console.log(cyan('→ Quick response...'));
      const result = await client.chat([
        { role: 'system', content: SYSTEM_ONLY_PROMPT },
        { role: 'user', content: prompt }
      ]);
      console.log(green('Response:'));
      console.log(result.content);
      return;
    }

    console.log(cyan('→ Running ReAct loop...'));
    const result = await runReActLoop(prompt, client, 3);
    
    console.log(green('✓ Done'));
    console.log(`  Steps: ${result.steps.length}`);
    console.log();
    console.log(green('Response:'));
    console.log(result.final_response);

  } catch (error) {
    console.error(red(`Error: ${error}`));
    if (debug) {
      console.error(error);
    }
  }
}

export default runSingleCommand;