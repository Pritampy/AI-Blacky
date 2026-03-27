import readline from 'readline';
import { green, red, yellow, cyan, magenta, blue, bold, dim, white } from '../utils/colors.js';
import { OpenRouterClient } from '../ai/client.js';
import { getModel } from '../ai/models.js';
import { runReActLoop } from '../agent/react.js';
import { loadConfig } from '../config/file.js';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: cyan('❯ '),
});

const exitCommands = ['.exit', '.quit', 'exit', 'quit'];
const GREETINGS = ['hello', 'hi', 'hey', 'help', '?'];
const SYSTEM_ONLY_PROMPT = `You are a helpful Ubuntu AI assistant. Respond concisely.`;

const LOCAL_COMMANDS: Record<string, () => void> = {
  clear: () => renderWelcome(),
  reset: () => renderWelcome(),
  cls: () => renderWelcome(),
};

function clearScreen(): void {
  process.stdout.write('\x1B[2J\x1B[0f');
  process.stdout.write('\x1B[?25l');
}

function stripAnsi(str: string): string {
  return str.replace(/\x1B\[[0-9;]*m/g, '');
}

const CIRCLE_FRAMES = [
  `    ${magenta('◉')}    `,
  `   ${magenta('◉◉◉')}   `,
  `  ${magenta('◉◉◉◉◉')}  `,
  ` ${magenta('◉◉◉◉◉◉◉')} `,
  `${magenta('◉◉◉◉◉◉◉◉◉')}`,
  ` ${magenta('◉◉◉◉◉◉◉')} `,
  `  ${magenta('◉◉◉◉◉')}  `,
  `   ${magenta('◉◉◉')}   `,
];

const EXPAND_FRAMES = [
  `${magenta('◉')}`,
  `${magenta('◉◉')}`,
  `${magenta('◉◉◉')}`,
  `${magenta('◉◉◉◉')}`,
  `${magenta('◉◉◉◉◉')}`,
  `${green('✓')}`,
];

function drawPulseCircle(frame: number): void {
  const rows = process.stdout.rows || 24;
  const cols = process.stdout.columns || 80;
  const y = Math.floor(rows / 2) - 4;
  const x = Math.floor(cols / 2) - 8;
  
  const f = frame % CIRCLE_FRAMES.length;
  const expanded = frame % 20 < 10;
  const frameStr = expanded ? CIRCLE_FRAMES[f] : CIRCLE_FRAMES[CIRCLE_FRAMES.length - 1 - f];
  
  process.stdout.write(`\x1B[${y};${x}H${dim('╭────────────────────╮')}`);
  process.stdout.write(`\x1B[${y+1};${x}H${dim('│')}${frameStr}${dim('│'.padStart(21 - stripAnsi(frameStr).length))}`);
  process.stdout.write(`\x1B[${y+2};${x}H${dim('│')}  ${cyan('Processing')}  ${dim('│'.padStart(13))}`);
  process.stdout.write(`\x1B[${y+3};${x}H${dim('╰────────────────────╯')}`);
}

function clearPulseCircle(): void {
  const rows = process.stdout.rows || 24;
  const cols = process.stdout.columns || 80;
  const y = Math.floor(rows / 2) - 5;
  
  for (let i = 0; i < 8; i++) {
    process.stdout.write(`\x1B[${y + i};1H` + ' '.repeat(cols));
  }
}

function renderWelcome(): void {
  clearScreen();
  const cols = process.stdout.columns || 80;
  const w = Math.min(cols - 4, 60);
  
  const header = [
    '',
    cyan(center('═══════════════════════════════════════════════', w)),
    cyan('║') + center(magenta('░▒▓') + ' ' + bold('Ubuntu AI Agent') + ' ' + magenta('█▓▒░'), w - 2) + cyan('║'),
    cyan('═══════════════════════════════════════════════'),
    '',
    green(center('🖥️  System Control Enabled  🖥️', w)),
    '',
  ].join('\n');
  
  console.log(header);
  console.log(dim(center('Type your request and press Enter', w)));
  console.log('');
  console.log(green('  Commands: ') + yellow('.exit ') + dim('to quit'));
  console.log('');
}

function center(text: string, width: number): string {
  const len = stripAnsi(text).length;
  const pad = Math.max(0, Math.floor((width - len) / 2));
  return ' '.repeat(pad) + text;
}

let pulseInterval: NodeJS.Timeout | null = null;

function startPulse(): void {
  let frame = 0;
  pulseInterval = setInterval(() => {
    drawPulseCircle(frame);
    frame++;
  }, 120);
}

function stopPulse(): void {
  if (pulseInterval) {
    clearInterval(pulseInterval);
    pulseInterval = null;
    clearPulseCircle();
  }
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

export async function startRepl(): Promise<void> {
  renderWelcome();

  const apiKey = await getApiKey();
  if (!apiKey) {
    console.log(red('\nError: No API key found'));
    console.log(yellow('Set OPENROUTER_API_KEY or configure in config.json'));
    rl.close();
    return;
  }

  const client = new OpenRouterClient(apiKey);
  const model = getModel();
  client.setModel(model.id);

  console.log(green('❯ '));

  rl.prompt();

  rl.on('line', async (input) => {
    const line = input.trim();

    if (line === '') {
      process.stdout.write(green('❯ '));
      rl.prompt();
      return;
    }

    if (exitCommands.includes(line.toLowerCase())) {
      console.log(yellow('\n\nGoodbye! 👋'));
      rl.close();
      return;
    }

    if (LOCAL_COMMANDS[line.toLowerCase()]) {
      LOCAL_COMMANDS[line.toLowerCase()]();
      console.log(green('❯ '));
      rl.prompt();
      return;
    }

    try {
      process.stdout.write(yellow(`→ ${line}\n`));
      startPulse();
      
      let response: string;
      
      if (GREETINGS.some(g => line.toLowerCase().startsWith(g))) {
        const result = await client.chat([
          { role: 'system', content: SYSTEM_ONLY_PROMPT },
          { role: 'user', content: line }
        ]);
        response = result.content;
      } else {
        const result = await runReActLoop(line, client, 6, (type, content) => {
          if (type === 'cmd') {
            stopPulse();
            process.stdout.write('\n' + cyan('$ ') + yellow(content) + '\n');
          } else if (type === 'out') {
            process.stdout.write(dim(content));
          } else if (type === 'fix') {
            process.stdout.write('\n' + yellow('⚠ ') + dim(content) + '\n');
            startPulse();
          }
        });
        response = result.final_response;
      }
      
      stopPulse();
      
      console.log('');
      
      const cols = process.stdout.columns || 80;
      const w = Math.min(cols - 4, 55);
      
      console.log(cyan('╭──────────────────────────────────────────────────╮'));
      console.log(cyan('│') + green(' 🤖 AI Response ') + ' '.repeat(w - 16) + cyan('│'));
      console.log(cyan('├──────────────────────────────────────────────────┤'));
      response.split('\n').slice(0, 15).forEach((l, i) => {
        const txt = l.substring(0, w - 2);
        const pad = w - 2 - stripAnsi(txt).length;
        console.log(cyan('│') + ' ' + white(txt) + ' '.repeat(Math.max(0, pad)) + ' ' + cyan('│'));
      });
      console.log(cyan('╰──────────────────────────────────────────────────╯'));
      
    } catch (error) {
      stopPulse();
      console.error(red(`\nError: ${error}`));
    }

    process.stdout.write(green('\n❯ '));
    rl.prompt();
  });

  rl.on('close', () => {
    console.log(yellow('\n\nGoodbye! 👋'));
  });

  process.on('SIGINT', () => {
    console.log(yellow('\n\nGoodbye! 👋'));
    rl.close();
  });
}

export default startRepl;