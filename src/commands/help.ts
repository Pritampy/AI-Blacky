import { cyan, green, yellow, blue, dim } from '../utils/colors.js';

export function showHelp(): void {
  console.log(green('╔════════════════════════════════════════════════════════════╗'));
  console.log(green('║') + '  Ubuntu AI Agent - Help                                  ' + green('║'));
  console.log(green('╚════════════════════════════════════════════════════════════╝'));
  console.log();

  console.log(yellow('Usage:'));
  console.log('  ubuntu-ai-agent [command] [options]');
  console.log();

  console.log(yellow('Commands:'));
  console.log('  repl              Start interactive REPL mode');
  console.log('  ask <prompt>      Run a single command');
  console.log('  help              Show this help message');
  console.log();

  console.log(yellow('Options:'));
  console.log('  --prompt, -p      Execute a single prompt');
  console.log('  --debug           Enable debug mode');
  console.log('  --config          Path to config file');
  console.log('  --version         Show version');
  console.log('  --help, -h        Show help');
  console.log();

  console.log(yellow('Examples:'));
  console.log(dim('  # Start interactive mode'));
  console.log('  ubuntu-ai-agent repl');
  console.log();
  console.log(dim('  # Run a single command'));
  console.log("  ubuntu-ai-agent --prompt 'install nodejs'");
  console.log();
  console.log(dim('  # Show help'));
  console.log('  ubuntu-ai-agent help');
}

export default showHelp;