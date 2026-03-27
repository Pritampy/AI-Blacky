import { Command } from 'commander';
import { startRepl } from './commands/repl.js';
import { runSingleCommand } from './commands/single.js';
import { showHelp } from './commands/help.js';
import { green, red } from './utils/colors.js';
import { fileURLToPath } from 'url';
import * as path from 'path';

const promptArgIndex = process.argv.indexOf('--prompt');
const promptArgShortIndex = process.argv.indexOf('-p');
const promptValue = promptArgIndex !== -1 ? process.argv[promptArgIndex + 1] : 
                    promptArgShortIndex !== -1 ? process.argv[promptArgShortIndex + 1] : null;

if (promptValue) {
  runSingleCommand({ prompt: promptValue, debug: process.argv.includes('--debug') })
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(red(`Error: ${error}`));
      process.exit(1);
    });
} else if (process.argv.length <= 2) {
  const program = new Command();
  console.log(green('Ubuntu AI Agent v0.1.0'));
  console.log('Type "repl" to start interactive mode, or "--help" for options.');
  console.log();
  showHelp();
} else {
  const program = new Command();

  program
    .name('ubuntu-ai-agent')
    .description('CLI-based AI agent for Ubuntu that understands natural language commands')
    .version('0.1.0')
    .option('-d, --debug', 'Enable debug mode', false)
    .option('-c, --config <path>', 'Path to config file');

  program
    .command('repl')
    .description('Start interactive REPL mode')
    .action(async () => {
      try {
        await startRepl();
      } catch (error) {
        console.error(red(`Error: ${error}`));
        process.exit(1);
      }
    });

  program
    .command('gui')
    .description('Launch graphical interface')
    .action(async () => {
      try {
        const { spawn } = await import('child_process');
        const fs = await import('fs');

        // Resolve the dist directory. Use the running script's path
        // which works in both CJS and ESM bundled contexts.
        const scriptDir = path.dirname(path.resolve(process.argv[1]));
        const projectRoot = path.resolve(scriptDir, '..');
        const electronPkgDir = path.join(projectRoot, 'node_modules', 'electron');
        const pathFile = path.join(electronPkgDir, 'path.txt');
        const binaryName = fs.readFileSync(pathFile, 'utf-8').trim();
        const electronPath = path.join(electronPkgDir, 'dist', binaryName);

        const mainPath = path.join(scriptDir, 'electron', 'main.cjs');
        const child = spawn(electronPath, ['--no-sandbox', '--disable-gpu-sandbox', mainPath], {
          stdio: 'inherit',
          env: { ...process.env },
        });
        child.on('close', (code) => {
          process.exit(code ?? 0);
        });
      } catch (error) {
        console.error(red(`Error launching GUI: ${error}`));
        process.exit(1);
      }
    });

  program
    .command('ask <prompt>')
    .description('Run a single command')
    .action(async (prompt: string) => {
      try {
        await runSingleCommand({ prompt, debug: program.opts().debug });
      } catch (error) {
        console.error(red(`Error: ${error}`));
        process.exit(1);
      }
    });

  program
    .command('help')
    .description('Show help')
    .action(() => {
      showHelp();
    });

  program.parse(process.argv);
}

export { startRepl, runSingleCommand, showHelp };