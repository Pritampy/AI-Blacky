# Ubuntu AI Agent

A powerful CLI-based AI agent for Ubuntu that understands natural language commands and executes system tasks. Built with Electron, React, and NVIDIA NIM / OpenRouter APIs.

![Ubuntu AI Agent](./app_icon.png)

## Features

- **Natural Language Commands** - Describe what you want to do in plain English
- **Terminal Execution** - Runs commands automatically based on your instructions
- **File Search** - Find files anywhere on your system
- **PowerPoint Generation** - Create presentations with multiple themes
- **Memory** - Remembers previous conversations and context
- **Multiple Modes** - Build, Search, Voice, and PPT modes with themed UI
- **NVIDIA NIM Support** - Uses free NVIDIA NIM models (Llama 3.1, Nemotron, etc.)
- **OpenRouter Support** - Alternative API support for various LLM models

## Installation

### Prerequisites

- Ubuntu (or any Linux distribution)
- Node.js 20+ 
- NVIDIA GPU (optional, for local inference)

### Quick Start

```bash
# Clone the repository
git clone https://github.com/yourusername/ubuntu-ai-agent.git
cd ubuntu-ai-agent

# Install dependencies
npm install

# Build the project
npm run build

# Run the GUI
npm run gui
```

### Configuration

API keys are stored in environment variables for security:

1. Copy the example env file:
```bash
cp .env.example .env
```

2. Add your API key to `.env`:
```bash
# For NVIDIA NIM (recommended - free models)
NVIDIA_API_KEY=nvapi-your-key-here

# Or for OpenRouter
# OPENROUTER_API_KEY=sk-or-your-key-here
```

3. Get free API keys from:
- **NVIDIA NIM**: https://build.nvidia.com/
- **OpenRouter**: https://openrouter.ai/

The app reads from `~/.config/ubuntu-ai-agent/config.json` for additional settings like model preference.

## Usage

### GUI Mode

```bash
npm run gui
```

The GUI features:
- Dark themed interface with cyan accents
- Real-time command execution
- Terminal output panel
- Model selector (brain/fast/coding)
- Voice input support

### CLI Mode

```bash
npm run start
# or
node dist/cli.js
```

## Available Models

### NVIDIA NIM (Free)

| Model | Context | Use Case |
|-------|---------|-----------|
| Llama 3.1 70B | 128K | General reasoning |
| Llama 3.1 8B | 32K | Fast responses |
| Nemotron 4 340B | 128K | Best quality |
| Mistral Large 2 | 128K | Balanced |
| Qwen Coder 32B | 32K | Code generation |

### Themes

- **Modern** - Clean white/cyan theme
- **Corporate** - Professional blue/green
- **Creative** - Warm pink accents
- **Dark** - Dark mode with cyan highlights
- **Gradient** - Purple gradient theme

## Commands

The AI understands natural language and converts it to commands:

```
User: "list files in my home directory"
→ RUN: ls -la ~

User: "search for pan.png"
→ RUN: find /home -name "pan.png" 2>/dev/null

User: "make a ppt about machine learning"
→ Creates presentation_*.pptx
```

## Project Structure

```
├── src/
│   ├── ai/           # LLM client and models
│   ├── agent/        # ReAct agent, memory
│   ├── config/       # Configuration handling
│   ├── electron/     # Electron main/preload
│   ├── executor/     # Command execution
│   ├── gui/         # React UI components
│   ├── permissions/  # Command guard
│   └── tools/        # PPT generator
├── dist/             # Built output
└── esbuild.config.js # Build configuration
```

## Development

```bash
# Development mode
npm run dev

# Rebuild after changes
npm run build
```

## Tech Stack

- **Runtime**: Node.js 20+
- **UI**: React 19 + TypeScript
- **Desktop**: Electron 41
- **LLM APIs**: NVIDIA NIM, OpenRouter
- **Build**: esbuild
- **PPT**: pptxgenjs

## License

MIT License

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request