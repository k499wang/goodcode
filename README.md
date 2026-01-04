# CoreThink

A terminal-based AI coding assistant with a React-powered UI.

## Features

- Interactive terminal UI built with Ink
- Tool-augmented AI agent (file operations, git, web search, bash)
- Streaming responses
- Configurable LLM backend (OpenAI-compatible API)

## Requirements

- Node.js >= 20

## Installation

```bash
npm install
npm run build
```

## Configuration

Copy `.env.example` to `.env` and set your API key:

```bash
cp .env.example .env
```

Environment variables:

| Variable | Description |
|----------|-------------|
| `CORETHINK_API_KEY` | Your API key |
| `CORETHINK_MODEL` | Model to use |
| `CORETHINK_BASE_URL` | API base URL |

## Usage

```bash
npm start
```

Or after building:

```bash
./dist/bin/corethink.js
```

## Development

```bash
npm run dev    # Watch mode
npm run build  # Production build
```

## License

MIT
