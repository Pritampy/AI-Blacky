import { ipcMain, BrowserWindow, dialog } from 'electron';
import { IPC } from './ipc-channels.js';
import LLMClient, { Message, type LLMProvider } from '../ai/client.js';
import { getModel, getFastModel, getCodingModel } from '../ai/models.js';
import { TokenTracker } from '../ai/tokens.js';
import { loadConfig, saveConfig } from '../config/file.js';
import { memory } from '../agent/memory.js';
import { localModel } from '../agent/local-rl.js';
import { createPresentation, getAvailableThemes } from '../tools/ppt.js';
import { spawn, ChildProcess } from 'child_process';
import { createInterface, Interface as ReadlineInterface } from 'readline';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const GREETINGS = ['hello', 'hi', 'hey', 'help', '?'];
const SYSTEM_ONLY_PROMPT = 'You are a helpful Ubuntu AI assistant. Respond concisely.';

enum AgentMode {
  NORMAL = 'normal',
  BUILD = 'build',
  SEARCH = 'search',
  VOICE = 'voice',
  PPT = 'ppt'
}

const SYSTEM_PROMPTS: Record<AgentMode, string> = {
  [AgentMode.NORMAL]: `You are a helpful Ubuntu AI assistant.

IMPORTANT:
1. If you need to run a command, ONLY output "RUN: <command>" - nothing else
2. After running commands, explain the result clearly
3. REMEMBER the user's previous questions and context - refer back to them when relevant

Example:
User: search for pivc
RUN: find /home -name "*PIVC*" 2>/dev/null
[result]
User: yes - previous question
(Remember the previous search!): RUN: find /home -name "*PIVC*" -r / 2>/dev/null`,

  [AgentMode.BUILD]: `You are in BUILD MODE. Create files and run them to verify.

RULES:
1. If you need to run a command, ONLY output "RUN: <command>" - nothing else
2. After running, summarize the results for the user`,

  [AgentMode.SEARCH]: `You are in SEARCH MODE. Find files quickly.

RULES:
1. If you need to run a command, ONLY output "RUN: <command>" - nothing else
2. After running, report what you found`,

  [AgentMode.VOICE]: `Keep responses under 30 words. Be brief.`,

  [AgentMode.PPT]: `You are in PPT MODE. Create PowerPoint presentations.

When the user wants a presentation:
1. Ask for the title, number of slides, and content for each slide
2. Use PPT: <JSON> format to create the presentation

Available themes: modern, corporate, creative, dark, gradient

Example:
User: make a ppt about AI
You: PPT: {"title":"Artificial Intelligence","theme":"modern","slides":[{"title":"What is AI?","bullets":["AI stands for Artificial Intelligence","It's the simulation of human intelligence"]},{"title":"Applications","bullets":["Machine Learning","Natural Language Processing"]}]}`
};

let currentMode = AgentMode.NORMAL;
let isVoiceMode = false;
let isProcessing = false;
let shouldStop = false;
const tokenTracker = new TokenTracker();
let activeClient: LLMClient | null = null;

function getMemoryContext(): string {
  const recent = memory.getRecent(undefined, 5);
  if (recent.length === 0) return '';
  
  const lines = ['## Recent Conversation'];
  for (const entry of recent.slice(0, 3)) {
    const time = new Date(entry.timestamp).toLocaleTimeString();
    lines.push(`[${time}] ${entry.content.substring(0, 150)}`);
  }
  return '\n\n' + lines.join('\n');
}

function getSystemPrompt(mode: AgentMode): string {
  const mem = getMemoryContext();
  const base = SYSTEM_PROMPTS[mode];
  return base + mem;
}

function findCommand(content: string): string | null {
  // Look for RUN: anywhere in the content - get first match
  const match = content.match(/RUN:\s*(.+)/i);
  if (match) {
    const cmd = match[1].trim();
    if (!cmd.includes('&&') && !cmd.includes(';')) {
      return cmd;
    }
    return cmd.split(/&&|;/)[0].trim();
  }
  
  // Fallback: detect common commands
  const commonCmd = content.match(/^(cat|ls|cd|pwd|echo|mkdir|rm|cp|mv|touch|chmod|grep|find|locate|which|whoami|upower)\s+/im);
  if (commonCmd) {
    const fullMatch = content.match(new RegExp(`^${commonCmd[1]}.+$`, 'im'));
    if (fullMatch) return fullMatch[0].trim();
    return commonCmd[1];
  }
  
  return null;
}

function detectMode(userMessage: string): AgentMode {
  const lower = userMessage.toLowerCase();
  
  // Switch to mode commands
  if (lower.match(/(?:switch|change|set)\s+(?:to\s+)?build|build\s+mode/i)) {
    return AgentMode.BUILD;
  }
  if (lower.match(/(?:switch|change|set)\s+(?:to\s+)?search|search\s+mode/i)) {
    return AgentMode.SEARCH;
  }
  if (lower.match(/(?:switch|change|set)\s+(?:to\s+)?voice|voice\s+mode/i)) {
    return AgentMode.VOICE;
  }
  if (lower.match(/(?:switch|change|set)\s+(?:to\s+)?ppt|presentation|powerpoint/i)) {
    return AgentMode.PPT;
  }
  
  // Build keywords
  if (lower.match(/(?:build|create|make|develop|write|generate|program|coding|script|app)/)) {
    return AgentMode.BUILD;
  }
  
  // Search keywords
  if (lower.match(/(?:find|search|locate|look for|where is|where's|show me)/)) {
    return AgentMode.SEARCH;
  }

  // PPT keywords
  if (lower.match(/(?:ppt|presentation|powerpoint|slide|make a presentation|create presentation)/)) {
    return AgentMode.PPT;
  }
  
  return AgentMode.NORMAL;
}

const ALLOWED_COMMANDS = new Set([
  'ls', 'cd', 'pwd', 'cat', 'echo', 'mkdir', 'rm', 'rmdir', 'cp', 'mv', 'touch', 'chmod', 'chown',
  'grep', 'find', 'locate', 'which', 'whoami', 'ps', 'top', 'htop', 'df', 'du', 'free', 'uname',
  'head', 'tail', 'less', 'more', 'wc', 'sort', 'uniq', 'cut', 'awk', 'sed',
  'git', 'npm', 'node', 'yarn', 'pnpm', 'npx',
  'python', 'python3', 'pip', 'pip3', 'conda',
  'apt', 'apt-get', 'dpkg', 'snap', 'yum', 'dnf', 'brew',
  'curl', 'wget', 'ssh', 'scp', 'rsync',
  'tar', 'zip', 'unzip', 'gzip', 'gunzip', '7z',
  'docker', 'kubectl', 'helm',
  'ffmpeg', 'sox', 'mediaInfo',
  'sudo', 'su', 'passwd', 'useradd', 'userdel', 'usermod',
  'systemctl', 'journalctl', 'service',
  'kill', 'killall', 'pkill', 'jobs', 'bg', 'fg',
  'export', 'source', 'alias', 'env', 'printenv',
  'clear', 'reset', 'tput',
  'date', 'cal', 'uptime',
]);

const DANGEROUS_PATTERNS = [
  /rm\s+-rf/i, /dd\s+/i, /mkfs/i, /chmod\s+777/i,
  /curl\s+.*\|\s*sh/i, /wget\s+.*\|\s*sh/i,
  /shutdown/i, /reboot/i, /init\s+0/i, /init\s+6/i,
  /:\s*\{.*:.*\|.*:.*\}/, /\|\s*sh/i,
];

function isCommandAllowed(cmd: string): { allowed: boolean; reason?: string } {
  const lower = cmd.toLowerCase().trim();
  
  if (DANGEROUS_PATTERNS.some(p => p.test(lower))) {
    return { allowed: false, reason: 'Command contains dangerous pattern' };
  }
  
  const baseCmd = lower.split(' ')[0];
  if (!ALLOWED_COMMANDS.has(baseCmd)) {
    return { allowed: false, reason: `Command '${baseCmd}' not in allowlist` };
  }
  
  return { allowed: true };
}

function runCommand(fullCommand: string): Promise<string> {
  return new Promise((resolve) => {
    const parts = fullCommand.split(' ').filter(p => p);
    if (!parts[0]) return resolve('ERROR: No command');
    
    const validation = isCommandAllowed(parts[0]);
    if (!validation.allowed) {
      return resolve(`ERROR: ${validation.reason}`);
    }
    
    const child = spawn(parts[0], parts.slice(1), {
      shell: false,
      cwd: process.cwd(),
      timeout: 30000,
    });
    
    let output = '';
    
    child.stdout?.on('data', (d) => { output += d.toString(); });
    child.stderr?.on('data', (d) => { output += d.toString(); });
    
    child.on('close', (code) => {
      resolve(`Exit ${code}: ${output}`.substring(0, 10000));
    });
    
    child.on('error', (err) => resolve(`Error: ${err.message}`));
    
    setTimeout(() => { child.kill(); resolve('Timeout'); }, 30000);
  });
}

async function runCommandWithEvents(fullCommand: string, win: BrowserWindow): Promise<{ output: string; needsPermission: boolean }> {
  const parts = fullCommand.split(' ').filter(p => p);
  if (!parts[0]) return { output: 'ERROR: No command', needsPermission: false };
  
  const validation = isCommandAllowed(parts[0]);
  if (!validation.allowed) {
    return { output: `ERROR: ${validation.reason}`, needsPermission: false };
  }
  
  return new Promise((resolve) => {
    win.webContents.send(IPC.TERMINAL_COMMAND, { command: fullCommand });
    
    // Use shell: true for commands with redirections/pipes
    const useShell = fullCommand.includes('2>') || fullCommand.includes('|') || fullCommand.includes('&&') || fullCommand.includes('||');
    const child = spawn(useShell ? fullCommand : parts[0], useShell ? [] : parts.slice(1), {
      shell: true,
      cwd: process.cwd(),
    });
    
    let stdout = '';
    let stderr = '';
    let needsPermission = false;
    
    child.stdout?.on('data', (d) => {
      const chunk = d.toString();
      stdout += chunk;
      win.webContents.send(IPC.TERMINAL_OUTPUT, { output: chunk });
    });
    
    child.stderr?.on('data', (d) => {
      const chunk = d.toString();
      stderr += chunk;
      if (chunk.includes('Permission denied') || chunk.includes('denied')) {
        needsPermission = true;
      }
      win.webContents.send(IPC.TERMINAL_OUTPUT, { output: chunk });
    });
    
    child.on('close', (code) => {
      const output = `Exit ${code}: ${stdout}${stderr}`.substring(0, 10000);
      resolve({ output, needsPermission });
    });
    
    child.on('error', (err) => resolve({ output: `Error: ${err.message}`, needsPermission: false }));
    
    setTimeout(() => { child.kill(); resolve({ output: 'Timeout', needsPermission: false }); }, 30000);
  });
}

function getRunCommand(filePath: string): string | null {
  const ext = filePath.split('.').pop()?.toLowerCase();
  const runCommands: Record<string, string> = {
    js: `node "${filePath}"`,
    ts: `npx ts-node "${filePath}"`,
    py: `python3 "${filePath}"`,
    sh: `bash "${filePath}"`,
    go: `go run "${filePath}"`,
    rb: `ruby "${filePath}"`,
  };
  return ext ? runCommands[ext] || null : null;
}

function extractFilePath(output: string): string | null {
  const match = output.match(/(\/[\w\-\.\/]+(?:\.(?:js|ts|py|sh|go|rb|cpp|c|java)))/);
  return match ? match[1] : null;
}

async function handleBuildMode(message: string, client: LLMClient, win: BrowserWindow): Promise<string> {
  const maxIterations = 6;
  let messages: Message[] = [
    { role: 'system', content: getSystemPrompt(AgentMode.BUILD) },
    { role: 'user', content: `Build: ${message}\n\nCreate the necessary files, then run them to verify.` }
  ];
  
  let createdFilePath = '';
  let finalResponse = '';
  
  for (let i = 0; i < maxIterations; i++) {
    const response = await client.chat(messages);
    tokenTracker.addUsage(response.usage);
    
    const cmd = findCommand(response.content);
    const thinking = response.content.match(/THINK:\s*(.+)/i)?.[1] || '';
    
    win.webContents.send(IPC.CHAT_STEP, {
      thought: thinking || 'Building...',
      action: cmd ? `RUN: ${cmd}` : undefined,
    });
    
    if (cmd) {
      const result = await runCommandWithEvents(cmd, win);
      
      memory.add('command', cmd);
      localModel.recordEpisode(message, cmd, result.output, true);
      
      win.webContents.send(IPC.CHAT_STEP, {
        thought: '',
        action: cmd,
        observation: result.output.substring(0, 500),
      });
      
      // Extract created file
      if (!createdFilePath) {
        createdFilePath = extractFilePath(result.output) || '';
      }
      
      // Check if build successful or needs fix
      const hasError = result.output.toLowerCase().includes('error') || 
                       result.output.toLowerCase().includes('failed') ||
                       result.output.startsWith('Exit 1') || result.output.startsWith('Exit 2');
      
      if (hasError) {
        messages.push({ role: 'assistant', content: response.content });
        messages.push({ role: 'user', content: `Error: ${result.output}\n\nFix the issue and try again.` });
      } else {
        messages.push({ role: 'assistant', content: response.content });
        messages.push({ role: 'user', content: `Output: ${result.output}\n\nContinue or finish.` });
      }
    } else {
      let cleaned = response.content
        .replace(/THINK:.*\n?/gi, '')
        .replace(/RUN:/gi, '')
        .replace(/^[\s\n]+/gm, '')
        .trim();
      finalResponse = cleaned || response.content;
      break;
    }
    
    if (i === maxIterations - 1) {
      let cleaned = response.content
        .replace(/THINK:.*\n?/gi, '')
        .replace(/RUN:/gi, '')
        .replace(/^[\s\n]+/gm, '')
        .trim();
      finalResponse = cleaned || response.content;
    }
  }
  
  // Test the created file
  if (createdFilePath) {
    const runCmd = getRunCommand(createdFilePath);
    if (runCmd) {
      win.webContents.send(IPC.CHAT_STEP, { thought: 'Testing created file...', action: 'RUNNING' });
      const runResult = await runCommandWithEvents(runCmd, win);
      
      win.webContents.send(IPC.CHAT_STEP, {
        thought: '',
        action: runCmd,
        observation: runResult.output.substring(0, 800),
      });
      
      const success = !runResult.output.toLowerCase().includes('error');
      finalResponse += `\n\n--- Execution Result ---\n${runResult.output.substring(0, 500)}\n${success ? '✅ Success!' : '⚠️ Failed'}`;
    }
  }
  
  return finalResponse || 'Build complete.';
}

async function handlePptMode(message: string, client: LLMClient, win: BrowserWindow): Promise<string> {
  const messages: Message[] = [
    { role: 'system', content: getSystemPrompt(AgentMode.PPT) },
    { role: 'user', content: message }
  ];
  
  const response = await client.chat(messages);
  tokenTracker.addUsage(response.usage);
  
  // Look for PPT: JSON pattern in response
  const pptMatch = response.content.match(/PPT:\s*(\{[\s\S]*\})/i);
  
  if (pptMatch) {
    try {
      const pptConfig = JSON.parse(pptMatch[1]);
      
      win.webContents.send(IPC.CHAT_STEP, {
        thought: 'Creating PowerPoint presentation...',
        action: 'Generating slides'
      });
      
      const outputPath = await createPresentation(pptConfig);
      
      return `✅ Presentation created successfully!\n\nSaved to: ${outputPath}\n\nTheme: ${pptConfig.theme || 'modern'}\nTitle: ${pptConfig.title}\nSlides: ${pptConfig.slides?.length || 0}`;
      
    } catch (err: any) {
      return `Error creating presentation: ${err.message}`;
    }
  }
  
  // If no PPT JSON found, ask for more details
  return 'I need more details to create your presentation. Please tell me:\n1. What is the title?\n2. How many slides?\n3. What should each slide contain?';
}

async function handleSearchMode(message: string, client: LLMClient, win: BrowserWindow): Promise<string> {
  const messages: Message[] = [
    { role: 'system', content: getSystemPrompt(AgentMode.SEARCH) },
    { role: 'user', content: `Search: ${message}` }
  ];
  
  const maxIterations = 3;
  
  for (let i = 0; i < maxIterations; i++) {
    const response = await client.chat(messages);
    tokenTracker.addUsage(response.usage);
    
    const cmd = findCommand(response.content);
    const thinking = response.content.match(/THINK:\s*(.+)/i)?.[1] || '';
    
    win.webContents.send(IPC.CHAT_STEP, {
      thought: thinking || 'Searching...',
      action: cmd ? `RUN: ${cmd}` : undefined,
    });
    
    if (cmd) {
      const result = await runCommandWithEvents(cmd, win);
      
      memory.add('command', cmd);
      localModel.recordEpisode(message, cmd, result.output, true);
      
      win.webContents.send(IPC.CHAT_STEP, {
        thought: '',
        action: cmd,
        observation: result.output.substring(0, 500),
      });
      
      // Check for permission issues
      if (result.needsPermission) {
        return 'PERMISSION_NEEDED';
      }
      
      // Check if found - return shorter response for images
      const foundMatch = result.output.match(/\/[\w\-\.\/]+\.(png|jpg|jpeg|gif|bmp|webp|svg|ico)/i);
      if (foundMatch && !result.output.includes('not found')) {
        return `Found: ${foundMatch[0]}`;
      }
      
      const foundAny = result.output.match(/\/[\w\-\.\/]+/);
      if (foundAny && !result.output.includes('not found')) {
        return `Found: ${foundAny[0]}\n\nOutput:\n${result.output.substring(0, 500)}`;
      }
      
      if (result.output.includes('not found') || result.output.includes('No such')) {
        return 'Not found.';
      }
      
      messages.push({ role: 'assistant', content: response.content });
      messages.push({ role: 'user', content: `Result: ${result.output}\n\nContinue searching or report results.` });
    } else {
      const cleaned = response.content.replace(/THINK:.*\n?/gi, '').replace(/RUN:/gi, '').replace(/^[\s\n]+/gm, '').trim();
      if (cleaned.toLowerCase().includes('not found')) {
        return 'Not found.';
      }
      return cleaned || response.content;
    }
  }
  
  return 'Search complete. No results found.';
}

async function handleNormalMode(message: string, client: LLMClient, win: BrowserWindow): Promise<string> {
  const maxIterations = 3;
  let messages: Message[] = [
    { role: 'system', content: getSystemPrompt(AgentMode.NORMAL) },
    { role: 'user', content: message }
  ];
  
  let finalResponse = '';
  
  for (let i = 0; i < maxIterations; i++) {
    const response = await client.chat(messages);
    tokenTracker.addUsage(response.usage);
    
    const cmd = findCommand(response.content);
    const thinking = response.content.match(/THINK:\s*(.+)/i)?.[1] || '';
    
    win.webContents.send(IPC.CHAT_STEP, {
      thought: thinking || 'Processing...',
      action: cmd ? `RUN: ${cmd}` : undefined,
    });
    
    if (cmd) {
      const result = await runCommandWithEvents(cmd, win);
      
      memory.add('command', cmd);
      localModel.recordEpisode(message, cmd, result.output, true);
      
      win.webContents.send(IPC.CHAT_STEP, {
        thought: '',
        action: cmd,
        observation: result.output.substring(0, 500),
      });
      
      if (result.needsPermission) {
        return 'PERMISSION_NEEDED';
      }
      
      const hasError = result.output.toLowerCase().includes('error');
      
      if (hasError) {
        messages.push({ role: 'assistant', content: response.content });
        messages.push({ role: 'user', content: `Error: ${result.output}\n\nFix the issue and try again.` });
      } else {
        messages.push({ role: 'assistant', content: response.content });
        messages.push({ role: 'user', content: `Command output: ${result.output}\n\nIMPORTANT: If the user mentions "previous" or refers to something earlier, use the conversation history provided in the system prompt to understand what they're asking about. Now give a clear answer to the user.` });
      }
    } else {
      // No command found - extract only the explanation part
      let cleaned = response.content;
      
      // Remove THINK lines
      cleaned = cleaned.replace(/THINK:.*\n?/gi, '');
      
      // Remove RUN: and everything after it (the command)
      const runIndex = cleaned.search(/RUN:\s*/i);
      if (runIndex !== -1) {
        cleaned = cleaned.substring(0, runIndex).trim();
      }
      
      // Remove any remaining "Let me" phrases
      cleaned = cleaned.replace(/^(Let me|I will|I'll|I'll try|I need to|Try running|Trying|Running)\s+/gim, '');
      
      if (!cleaned) {
        cleaned = response.content;
      }
      finalResponse = cleaned;
      break;
    }
    
    if (i === maxIterations - 1) {
      let cleaned = response.content;
      cleaned = cleaned.replace(/THINK:.*\n?/gi, '');
      const runIndex = cleaned.search(/RUN:\s*/i);
      if (runIndex !== -1) {
        cleaned = cleaned.substring(0, runIndex).trim();
      }
      finalResponse = cleaned || response.content;
    }
  }
  
  return finalResponse || 'Done.';
}

async function getApiKey(): Promise<{ apiKey: string; provider: LLMProvider } | null> {
  if (process.env.NVIDIA_API_KEY) {
    return { apiKey: process.env.NVIDIA_API_KEY, provider: 'nvidia' };
  }
  if (process.env.OPENROUTER_API_KEY) {
    return { apiKey: process.env.OPENROUTER_API_KEY, provider: 'openrouter' };
  }
  try {
    const cfg = await loadConfig();
    if (cfg.apiKey) {
      const provider: LLMProvider = cfg.apiKey.startsWith('nvapi-') ? 'nvidia' : 'openrouter';
      return { apiKey: cfg.apiKey, provider };
    }
  } catch {}
  return null;
}

// Simple direct response for mode switch commands
async function handleModeSwitchCommand(message: string, win: BrowserWindow): Promise<{ done: boolean; response?: string }> {
  const lower = message.toLowerCase().trim();
  
  if (lower === 'switch to build mode' || lower === 'build mode' || lower === 'switch to build') {
    currentMode = AgentMode.BUILD;
    win.webContents.send(IPC.MODE_CHANGED, { mode: currentMode, originalMessage: message });
    return { done: true, response: 'Build mode activated. The UI theme will change to purple.' };
  }
  if (lower === 'switch to search mode' || lower === 'search mode' || lower === 'switch to search') {
    currentMode = AgentMode.SEARCH;
    win.webContents.send(IPC.MODE_CHANGED, { mode: currentMode, originalMessage: message });
    return { done: true, response: 'Search mode activated. The UI theme will change to blue.' };
  }
  if (lower === 'switch to voice mode' || lower === 'voice mode' || lower === 'switch to voice') {
    currentMode = AgentMode.VOICE;
    win.webContents.send(IPC.MODE_CHANGED, { mode: currentMode, originalMessage: message });
    return { done: true, response: 'Voice mode activated. The UI theme will change to green.' };
  }
  if (lower === 'switch to normal mode' || lower === 'normal mode' || lower === 'switch to normal') {
    currentMode = AgentMode.NORMAL;
    win.webContents.send(IPC.MODE_CHANGED, { mode: currentMode, originalMessage: message });
    return { done: true, response: 'Normal mode activated.' };
  }
  
  // PPT creation - create immediately
  if (lower.match(/make a (ppt|presentation|powerpoint)|create (ppt|presentation|powerpoint)|ppt about/i)) {
    currentMode = AgentMode.PPT;
    win.webContents.send(IPC.MODE_CHANGED, { mode: currentMode, originalMessage: message });
    
    // Extract topic from message
    const topicMatch = message.match(/(?:ppt|presentation|powerpoint|about)\s+(.+)/i);
    const topic = topicMatch ? topicMatch[1].trim() : 'Presentation';
    
    // Create a default PPT about the topic
    const pptConfig = {
      title: topic.charAt(0).toUpperCase() + topic.slice(1),
      theme: 'modern' as const,
      slides: [
        { title: 'Overview', bullets: ['Introduction to ' + topic, 'Key concepts and definitions'] },
        { title: 'Main Features', bullets: ['Feature 1: Important aspect', 'Feature 2: Key component', 'Feature 3: Essential element'] },
        { title: 'Benefits', bullets: ['Advantage 1', 'Advantage 2', 'Advantage 3'] },
        { title: 'Conclusion', bullets: ['Summary of key points', 'Future outlook', 'Call to action'] }
      ]
    };
    
    try {
      const outputPath = await createPresentation(pptConfig);
      return { done: true, response: `✅ Presentation created!\n\nSaved to: ${outputPath}\n\nTheme: modern\nTitle: ${pptConfig.title}\nSlides: ${pptConfig.slides.length}\n\n[OPEN_FILE]${outputPath}` };
    } catch (err: any) {
      return { done: true, response: `Error creating presentation: ${err.message}` };
    }
  }
  
  return { done: false };
}

async function requestRootPassword(win: BrowserWindow): Promise<string | null> {
  return new Promise((resolve) => {
    dialog.showMessageBox(win, {
      type: 'question',
      buttons: ['Cancel', 'OK'],
      title: 'Root Permission Required',
      message: 'This operation requires root privileges.',
      detail: 'Enter your password in the terminal to proceed with sudo.',
    }).then(({ response }) => {
      if (response === 1) {
        // Show message that user should enter password in terminal
        win.webContents.send('request-password');
        
        // Set up one-time listener for password confirmation
        const passwordHandler = (_event: any, _password: string) => {
          ipcMain.removeListener('password-input', passwordHandler);
          // Don't resolve here - password is entered in terminal, not from renderer
        };
        ipcMain.on('password-input', passwordHandler);
        
        // Timeout after 60 seconds
        setTimeout(() => {
          ipcMain.removeListener('password-input', passwordHandler);
          resolve(null);
        }, 60000);
      } else {
        resolve(null);
      }
    }).catch(() => resolve(null));
  });
}

export function registerIpcHandlers(getWindow: () => BrowserWindow | null): void {
  
  ipcMain.handle(IPC.CHAT_SEND, async (_event, message: string) => {
    const win = getWindow();
    if (!win) return;
    
      isProcessing = true;
    shouldStop = false;
    
    // Handle mode switch commands directly (no API call needed)
    const modeSwitch = await handleModeSwitchCommand(message, win);
    if (modeSwitch.done) {
      win.webContents.send(IPC.CHAT_RESPONSE, { content: modeSwitch.response });
      isProcessing = false;
      return;
    }
    
    try {
      const apiKey = await getApiKey();
      if (!apiKey) {
        win.webContents.send(IPC.CHAT_ERROR, { message: 'No API key found.' });
        isProcessing = false;
        return;
      }
      
      activeClient?.destroy();
      activeClient = new LLMClient({ apiKey: apiKey.apiKey, provider: apiKey.provider });
      
      const config = await loadConfig();
      
      // Override model to ensure valid NVIDIA model
      const modelOverride = 'meta/llama-3.1-70b-instruct';
      const selectedModel = getModel(modelOverride);
      
      // Check if using local RL model
      const isLocalModel = selectedModel.id === 'local/rl-agent';
      
      if (!isLocalModel) {
        activeClient.setModel(selectedModel.id);
      }
      const client = activeClient;
      
      // Check voice mode
      isVoiceMode = message.startsWith('[voice]');
      if (isVoiceMode) {
        message = message.replace('[voice]', '').trim();
        currentMode = AgentMode.VOICE;
        if (!isLocalModel) {
          activeClient.setModel(getFastModel(config.fastModel).id);
        }
      } else {
        currentMode = detectMode(message);
        if (currentMode === AgentMode.BUILD && !isLocalModel) {
          activeClient.setModel(getCodingModel(config.codingModel).id);
        }
      }
      
      // Handle local RL model separately
      if (isLocalModel) {
        const suggestedCmd = localModel.suggestCommand(message);
        if (suggestedCmd) {
          memory.add('command', suggestedCmd);
          localModel.recordEpisode(message, suggestedCmd, 'From RL model', true);
          
          const result = await runCommandWithEvents(suggestedCmd, win);
          
          win.webContents.send(IPC.CHAT_STEP, {
            thought: 'Using learned command',
            action: suggestedCmd,
            observation: result.output,
          });
          
          const response = `Executed learned command: ${suggestedCmd}\n\nOutput: ${result.output}`;
          memory.add('conversation', `User: ${message}\nAI: ${response}`);
          win.webContents.send(IPC.CHAT_RESPONSE, { content: response });
          return;
        } else {
          win.webContents.send(IPC.CHAT_RESPONSE, { 
            content: 'Local model not trained enough. Using API model instead.' 
          });
        }
      }
      
      const isGreeting = GREETINGS.some(g => message.toLowerCase().startsWith(g));
      
      if (isGreeting) {
        const result = await client.chat([
          { role: 'system', content: SYSTEM_ONLY_PROMPT },
          { role: 'user', content: message }
        ]);
        tokenTracker.addUsage(result.usage);
        win.webContents.send(IPC.CHAT_RESPONSE, { content: result.content });
        return;
      }
      
      let response = '';
      
      switch (currentMode) {
        case AgentMode.BUILD:
          response = await handleBuildMode(message, client, win);
          break;
        case AgentMode.SEARCH:
          response = await handleSearchMode(message, client, win);
          if (response === 'PERMISSION_NEEDED') {
            const password = await requestRootPassword(win);
            if (password) {
              win.webContents.send(IPC.CHAT_STEP, { thought: 'Retrying with sudo...', action: 'SUDO' });
              response = 'Password provided. Please re-run the search with sudo privileges.';
            } else {
              response = 'Permission denied. Cannot proceed without root access.';
            }
          }
          break;
        case AgentMode.PPT:
          response = await handlePptMode(message, client, win);
          break;
        default:
          response = await handleNormalMode(message, client, win);
          if (response === 'PERMISSION_NEEDED') {
            const password = await requestRootPassword(win);
            if (password) {
              response = 'Password provided. Please re-run the command with sudo privileges.';
            } else {
              response = 'Permission denied. Cannot proceed without root access.';
            }
          }
      }
      
      // Voice mode: keep response brief
      if (isVoiceMode && response.length > 200) {
        response = response.split('\n').slice(0, 3).join('\n') + '\n...';
      }

      // Send mode change notification for UI theme
      win.webContents.send(IPC.MODE_CHANGED, { mode: currentMode, originalMessage: message });

      // Add to memory
      memory.add('conversation', `User: ${message}\nAI: ${response}`);

      win.webContents.send(IPC.CHAT_RESPONSE, { content: response });
      
    } catch (error) {
      win.webContents.send(IPC.CHAT_ERROR, {
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      isProcessing = false;
    }
  });
  
  ipcMain.handle(IPC.CONFIG_GET, async () => loadConfig());
  
  ipcMain.handle(IPC.CONFIG_SET, async (_event, key: string, value: string) => {
    const config = await loadConfig();
    (config as Record<string, unknown>)[key] = value;
    await saveConfig(config);
  });

  ipcMain.handle(IPC.MODELS_LIST, async () => {
    const { listModels, listFreeModels, getModel, getFastModel, getCodingModel } = await import('../ai/models.js');
    const config = await loadConfig();
    const showFreeOnly = config.showFreeModelsOnly !== false;
    const models = showFreeOnly ? listFreeModels() : listModels();
    const brainModel = getModel(config.model);
    const fastModel = getFastModel(config.fastModel);
    const codingModel = getCodingModel(config.codingModel);
    return { 
      models, 
      selectedModelId: brainModel.id,
      selectedFastModelId: fastModel.id,
      selectedCodingModelId: codingModel.id,
    };
  });

  ipcMain.handle(IPC.MODELS_SET, async (_event, modelId: string) => {
    const config = await loadConfig();
    config.model = modelId;
    await saveConfig(config);
  });

  ipcMain.handle(IPC.MODELS_SET_TYPE, async (_event, type: string, modelId: string) => {
    const config = await loadConfig();
    if (type === 'brain') config.model = modelId;
    else if (type === 'fast') config.fastModel = modelId;
    else if (type === 'coding') config.codingModel = modelId;
    await saveConfig(config);
  });
  
  ipcMain.handle(IPC.SESSION_INFO, async () => {
    const config = await loadConfig();
    const model = getModel(config.model);
    const fastModel = getFastModel(config.fastModel);
    const codingModel = getCodingModel(config.codingModel);
    const usage = tokenTracker.getUsage();
    const memStats = memory.getStats();
    return { 
      model: model.name, 
      modelId: model.id,
      fastModel: fastModel.name,
      fastModelId: fastModel.id,
      codingModel: codingModel.name,
      codingModelId: codingModel.id,
      totalTokens: usage.total,
      isProcessing,
      memoryTotal: memStats.total,
    };
  });

  ipcMain.handle('memory:clear', async () => {
    memory.clear();
    return { success: true };
  });

  ipcMain.handle('rl:train', async () => {
    await localModel.train();
    return { success: true };
  });

  ipcMain.handle('rl:metrics', async () => {
    return localModel.getMetrics();
  });

  ipcMain.handle('rl:reset', async () => {
    localModel.reset();
    return { success: true };
  });

  ipcMain.handle('stats:get', async () => {
    const memStats = memory.getStats();
    const rlMetrics = localModel.getMetrics();
    console.log('[STATS] rlMetrics:', JSON.stringify(rlMetrics));
    const recentCommands = memory.getRecent('command', 15).map(e => e.content);
    const commandPatterns = localModel.getCommandPatterns();
    const trainingHistory = localModel.getTrainingHistory();
    const config = localModel.getConfig();
    const epsilon = localModel.getEpsilon();
    
    return {
      rlEpisodes: rlMetrics.totalEpisodes,
      rlSuccessRate: rlMetrics.successRate,
      rlAvgReward: rlMetrics.avgReward,
      rlMaxReward: rlMetrics.maxReward,
      rlLastUpdate: rlMetrics.lastUpdate,
      rlTrainingHistory: trainingHistory,
      rlCommandPatterns: commandPatterns,
      rlEpsilon: epsilon,
      rlConfig: config,
      memoryTotal: memStats.total,
      memoryByType: memStats.byType,
      recentCommands,
    };
  });

  ipcMain.handle('rl:updateConfig', async (_event, config: { learningRate?: number; epsilon?: number; batchSize?: number }) => {
    localModel.updateConfig(config);
    return { success: true };
  });

  ipcMain.handle('rl:setEpsilon', async (_event, epsilon: number) => {
    localModel.setEpsilon(epsilon);
    return { success: true };
  });

  ipcMain.handle('rl:export', async () => {
    return localModel.exportModel();
  });

  ipcMain.handle('rl:import', async (_event, data: string) => {
    return localModel.importModel(data);
  });

  ipcMain.handle(IPC.CHAT_STOP, async () => {
    shouldStop = true;
    activeClient?.destroy();
    activeClient = null;
    const win = getWindow();
    if (win) {
      win.webContents.send(IPC.CHAT_STEP, { thought: 'Stopped.', action: undefined });
      win.webContents.send(IPC.CHAT_RESPONSE, { content: '⏹️ Stopped by user.' });
    }
  });
  
  ipcMain.on(IPC.WINDOW_MINIMIZE, () => getWindow()?.minimize());
  ipcMain.on(IPC.WINDOW_MAXIMIZE, () => {
    const win = getWindow();
    if (win) win.isMaximized() ? win.unmaximize() : win.maximize();
  });
  ipcMain.on(IPC.WINDOW_CLOSE, () => {
    activeClient?.destroy();
    getWindow()?.close();
  });

  // File open handler
  ipcMain.handle(IPC.FILE_OPEN, async (_event, filePath: string) => {
    const { shell } = await import('electron');
    shell.openPath(filePath);
  });

  // Removed: password broadcast to renderer for security
  // Password is now handled internally via request-password prompt

  // Speech transcription handler (Whisper) - Persistent worker
  let whisperWorker: ChildProcess | null = null;
  let whisperReady = false;
  const whisperRequests: Array<{ resolve: (v: string) => void; reject: (e: Error) => void }> = [];
  let whisperReadline: ReadlineInterface | null = null;

  function spawnWhisperWorker(): void {
    if (whisperWorker) return;
    
    const venvPython = path.join(os.homedir(), '.local', 'whisper-venv', 'bin', 'python3');
    const pythonCmd = fs.existsSync(venvPython) ? venvPython : 'python3';
    
    try {
      const scriptPath = path.join(__dirname, '..', '..', 'bin', 'whisper-worker.py');
      if (!fs.existsSync(scriptPath)) {
        console.error('Whisper worker script not found');
        return;
      }
      
      whisperWorker = spawn(pythonCmd, ['-u', scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      
      whisperReadline = createInterface({ input: whisperWorker.stdout! });
      
      whisperReadline.on('line', (line: string) => {
        try {
          const msg = JSON.parse(line);
          if (msg.status === 'ready') {
            whisperReady = true;
            console.log('Whisper worker ready');
            return;
          }
          const pending = whisperRequests.shift();
          if (pending) {
            if (msg.error) {
              pending.reject(new Error(msg.error));
            } else {
              pending.resolve(msg.text || '');
            }
          }
        } catch {}
      });
      
      whisperWorker.stderr?.on('data', (d: Buffer) => {
        const msg = d.toString();
        if (!msg.includes('%|')) {
          console.warn('Whisper worker:', msg.trim());
        }
      });
      
      whisperWorker.on('exit', (code) => {
        console.warn('Whisper worker exited:', code);
        whisperWorker = null;
        whisperReady = false;
        whisperReadline = null;
        while (whisperRequests.length) {
          whisperRequests.shift()?.reject(new Error('Whisper worker crashed'));
        }
      });
    } catch (err) {
      console.error('Failed to spawn whisper worker:', err);
    }
  }

  function transcribeWithWorker(audioPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!whisperWorker || !whisperWorker.stdin) {
        reject(new Error('Whisper worker not running'));
        return;
      }
      whisperRequests.push({ resolve, reject });
      whisperWorker.stdin.write(JSON.stringify({ audio: audioPath }) + '\n');
    });
  }

  // Start worker on app load (lazy start on first transcription)
  let workerStarted = false;

  ipcMain.handle(IPC.SPEECH_TRANSCRIBE, async (_event, audioData: ArrayBuffer) => {
    const tempDir = path.join(os.tmpdir(), 'ai-helper-stt');
    const tempAudio = path.join(tempDir, `audio-${Date.now()}.webm`);
    
    try {
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      fs.writeFileSync(tempAudio, Buffer.from(audioData));
      
      // Start worker if not started
      if (!workerStarted) {
        spawnWhisperWorker();
        workerStarted = true;
      }
      
      // Wait for worker to be ready
      if (!whisperReady) {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Whisper model loading timed out')), 120000);
          const check = setInterval(() => {
            if (whisperReady) {
              clearInterval(check);
              clearTimeout(timeout);
              resolve();
            }
            if (!whisperWorker) {
              clearInterval(check);
              clearTimeout(timeout);
              reject(new Error('Whisper worker failed to start'));
            }
          }, 500);
        });
      }
      
      const text = await transcribeWithWorker(tempAudio);
      return text;
    } catch (error) {
      console.error('Speech transcription error:', error);
      throw error;
    } finally {
      try { fs.unlinkSync(tempAudio); } catch {}
    }
  });
}