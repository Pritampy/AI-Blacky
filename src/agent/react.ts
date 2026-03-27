import { Message, Response } from '../ai/client.js';
import { TokenTracker } from '../ai/tokens.js';

export interface ReActStep {
  thought: string;
  action?: string;
  actionInput?: string;
  observation?: string;
  is_final: boolean;
}

export interface ReActResult {
  steps: ReActStep[];
  final_response: string;
  command_output?: string;
  token_usage: { prompt: number; completion: number; total: number };
}

const SYSTEM_PROMPT = `You control this Ubuntu Linux system. Help the user by running real terminal commands.

TWO-STEP PROCESS:
1. THINK first - analyze what the user wants and plan your approach
2. ACT - run commands if needed

IMPORTANT: Before running ANY command, first think about what needs to be done.
Output your thinking with: THINK: <your analysis>
Then decide whether to run commands or just respond.

If commands are needed, output exactly:
RUN: <command>

If no commands needed, just respond to the user without RUN:

RULES:
1. Run ONE command per response.
2. After seeing the command result, either run another command OR give your final answer.
3. NEVER show a RUN: line in your final answer — the final answer must be plain text only.
4. If a command fails (non-zero exit or error in output), fix the command and try again automatically.
5. You have up to 6 attempts total.
6. CRITICAL: Before executing ANY command, verify it actually addresses what the user asked. If unsure, ask for clarification.

EXAMPLES:
User: find a file named config.js
You: THINK: Need to search for the file using find command
RUN: find / -name "config.js" 2>/dev/null
[result shown]
You: Found config.js at /home/user/project/config.js

User: hello
You: THINK: Simple greeting, just respond
Hello! How can I help you today?`;

function findCommand(content: string): string | null {
  const match = content.match(/^RUN:\s*(.+)/im);
  if (match) return match[1].trim();
  return null;
}

function findThinking(content: string): string | null {
  const match = content.match(/THINK:\s*(.+)/im);
  if (match) return match[1].trim();
  return null;
}

function needsCommands(thinking: string): boolean {
  const cmdKeywords = [
    'run', 'execute', 'command', 'terminal', 'shell', 'file', 'directory',
    'create', 'delete', 'edit', 'modify', 'install', 'start', 'stop',
    'check', 'list', 'show', 'get', 'set', 'configure', 'build', 'test',
    'git', 'docker', 'npm', 'apt', 'chmod', 'chown', 'grep', 'find', 'awk'
  ];
  const lower = thinking.toLowerCase();
  return cmdKeywords.some(k => lower.includes(k));
}

function isBuildTask(thinking: string): boolean {
  const buildKeywords = [
    'build', 'create', 'make', 'generate', 'write', 'develop', 'compile',
    'script', 'program', 'app', 'application', 'project', 'file', 'code',
    'install', 'setup', 'initialize', 'deploy', 'package'
  ];
  const lower = thinking.toLowerCase();
  return buildKeywords.some(k => lower.includes(k));
}

async function verifyCommand(thought: string, cmd: string, userInput: string): Promise<{ valid: boolean; reason?: string }> {
  const userLower = userInput.toLowerCase();
  const cmdLower = cmd.toLowerCase();
  
  // Check if user is looking for specific items
  const searchMatch = userLower.match(/(?:search|find|look for|locate)\s+(?:for\s+)?(.+)/i);
  if (searchMatch) {
    const target = searchMatch[1].trim();
    if (!cmdLower.includes(target.split(' ')[0])) {
      return { valid: false, reason: `Command doesn't search for "${target}"` };
    }
  }
  
  // Check if user wants to run/execute something specific
  const runMatch = userLower.match(/(?:run|execute|start)\s+(.+)/i);
  if (runMatch) {
    const target = runMatch[1].trim();
    if (!cmdLower.includes(target.split(' ')[0])) {
      return { valid: false, reason: `Command doesn't run "${target}"` };
    }
  }
  
  return { valid: true };
}

function getRunCommand(filePath: string): string | null {
  const ext = filePath.split('.').pop()?.toLowerCase();
  
  const runCommands: Record<string, string | null> = {
    js: `node "${filePath}"`,
    ts: `npx ts-node "${filePath}"`,
    py: `python3 "${filePath}"`,
    sh: `bash "${filePath}"`,
    go: `go run "${filePath}"`,
    rb: `ruby "${filePath}"`,
    pl: `perl "${filePath}"`,
  };
  
  return ext ? runCommands[ext] || null : null;
}

function cleanFinalResponse(content: string): string {
  return content
    .replace(/THINK:.*\n?/gi, '')
    .replace(/^RUN:\s*/gim, '')
    .split('\n')
    .filter(line => !/^RUN:\s*/i.test(line.trim()))
    .join('\n')
    .trim();
}

async function runCommand(fullCommand: string, onOutput?: (line: string) => void): Promise<string> {
  const { spawn } = await import('child_process');

  return new Promise((resolve) => {
    const child = spawn(fullCommand, [], {
      shell: true,
      cwd: process.cwd(),
    });

    let output = '';

    const handleChunk = (chunk: Buffer) => {
      const text = chunk.toString();
      output += text;
      onOutput?.(text);
      if (output.length > 50000) child.kill();
    };

    child.stdout?.on('data', handleChunk);
    child.stderr?.on('data', handleChunk);

    child.on('close', (code) => {
      const result = `Exit ${code}:\n${output}`.substring(0, 10000);
      resolve(result);
    });

    child.on('error', (err) => resolve(`Error: ${err.message}`));

    setTimeout(() => {
      child.kill();
      resolve('Timeout: command took too long.');
    }, 30000);
  });
}

export async function runReActLoop(
  input: string,
  client: any,
  maxIterations = 6,
  onStep?: (type: 'cmd' | 'out' | 'fix' | 'test', content: string) => void
): Promise<ReActResult> {
  const tokenTracker = new TokenTracker();
  const steps: ReActStep[] = [];
  let commandOutput = '';
  let wasBuildTask = false;
  let createdFilePath = '';

  const messages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: input },
  ];

  for (let i = 0; i < maxIterations; i++) {
    const response: Response = await client.chat(messages);
    tokenTracker.addUsage(response.usage);

    const thinking = findThinking(response.content);
    const cmd = findCommand(response.content);

    const step: ReActStep = {
      thought: thinking || response.content.substring(0, 200),
      is_final: !cmd,
    };
    steps.push(step);

    if (cmd) {
      // Check if thinking indicates commands are needed
      const needsCmd = !thinking || needsCommands(thinking);
      
      // Track if this is a build task
      if (!wasBuildTask && thinking && isBuildTask(thinking)) {
        wasBuildTask = true;
      }
      
      if (!needsCmd) {
        return {
          steps,
          final_response: cleanFinalResponse(response.content),
          command_output: commandOutput,
          token_usage: tokenTracker.getUsage(),
        };
      }

      // Verify command addresses user request
      const verification = await verifyCommand(thinking || '', cmd, input);
      if (!verification.valid) {
        onStep?.('fix', `Verification failed: ${verification.reason}`);
        return {
          steps,
          final_response: `I wanted to run "${cmd}" but ${verification.reason}. Could you clarify what you'd like me to do?`,
          command_output: '',
          token_usage: tokenTracker.getUsage(),
        };
      }

      onStep?.('cmd', cmd);

      let outputChunks = '';
      const output = await runCommand(cmd, (chunk) => {
        outputChunks += chunk;
        onStep?.('out', chunk);
      });

      // Extract created file path from output
      if (wasBuildTask && !createdFilePath) {
        const fileMatch = output.match(/(\/[\w\-\.\/]+(?:\.(?:js|ts|py|sh|go|rs|c|cpp|java)))/);
        if (fileMatch) createdFilePath = fileMatch[1];
      }

      commandOutput = output;
      step.action = cmd;
      step.observation = output;

      const isError = output.startsWith('Exit 1:') || output.startsWith('Exit 2:') ||
        output.includes('command not found') || output.includes('No such file') ||
        output.startsWith('Error:') || output.startsWith('Timeout:');

      if (isError) {
        onStep?.('fix', `Command failed, asking AI to self-fix...`);
        messages.push({ role: 'assistant', content: response.content });
        messages.push({
          role: 'user',
          content: `The command failed with this output:\n${output}\n\nPlease fix the command and try again. Use RUN: <corrected-command>`,
        });
      } else {
        messages.push({ role: 'assistant', content: response.content });
        messages.push({
          role: 'user',
          content: `Command output:\n${output}\n\nEither run another command with RUN: or give your final plain-text answer.`,
        });
      }
    } else {
      return {
        steps,
        final_response: cleanFinalResponse(response.content),
        command_output: commandOutput,
        token_usage: tokenTracker.getUsage(),
      };
    }
  }

  // Max iterations hit — ask AI for a summary
  let finalResponse = '';
  const summaryResp: Response = await client.chat([
    ...messages,
    { role: 'user', content: 'Summarize the results for the user in plain text. Do not use RUN: in your answer.' },
  ]);
  tokenTracker.addUsage(summaryResp.usage);
  finalResponse = cleanFinalResponse(summaryResp.content);

  // If this was a build task, run the created file
  if (wasBuildTask && createdFilePath) {
    onStep?.('test', `Running created file: ${createdFilePath}`);
    
    const runCmd = getRunCommand(createdFilePath);
    if (runCmd) {
      const runOutput = await runCommand(runCmd);
      onStep?.('test', runOutput);
      
      const runSuccess = !runOutput.includes('error') && !runOutput.includes('Error') && !runOutput.includes('failed') && !runOutput.includes('SyntaxError');
      finalResponse += `\n\n--- File Executed ---\n${runOutput.substring(0, 500)}\n${runSuccess ? '✅ Ran successfully!' : '⚠️ Execution failed - review the output above'}`;
    }
  }

  return {
    steps,
    final_response: finalResponse,
    command_output: commandOutput,
    token_usage: tokenTracker.getUsage(),
  };
}

export default { runReActLoop };