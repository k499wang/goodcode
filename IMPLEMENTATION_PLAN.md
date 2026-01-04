# CoreThink TUI - Implementation Plan

> A Terminal User Interface for CoreThink's General Symbolic Reasoning Layer

## Overview

CoreThink TUI is a TypeScript/Node.js-based terminal application that provides an interactive coding assistant. **All reasoning happens server-side via the CoreThink API** - the TUI is purely a UI layer that sends prompts, executes tools locally, and displays responses.

The CoreThink API internally handles the three-stage pipeline (Context Buffering → Action Synthesis → Invocation Generation) and General Symbolic Reasoner. Our TUI just needs to:
1. Send user messages and tool definitions to the API
2. Stream and display responses
3. Execute tool calls locally
4. Return tool results to the API
5. Display any thinking/reasoning the API returns

## Goals, Non-goals, and Assumptions

### Goals
- Fast, reliable TUI for CoreThink API with streaming and local tool execution
- Secure-by-default permissions with explicit user consent for risky actions
- Cross-platform support (macOS, Linux, Windows via WSL2)
- Minimal setup (npm install or single binary, env-based config)
- Clear UX for tool calls, errors, and thinking visibility

### Non-goals (MVP)
- Local model inference
- Persistent chat history across sessions
- IDE integrations (VS Code, JetBrains)
- GUI/desktop application

### Assumptions
- CoreThink API supports OpenAI-style chat + tool calling (confirm schema)
- SSE or chunked streaming is available and stable (confirm)
- Node.js 20+ is available on target machines
- Network access to CoreThink API is permitted in user environments

---

## Tech Stack

| Component | Technology | Rationale |
|-----------|------------|-----------|
| Language | TypeScript | Type safety, modern tooling, npm ecosystem |
| Runtime | Node.js 20+ | LTS support, native ES modules |
| TUI Framework | Ink v5 | React-like components for terminal, declarative UI |
| CLI Framework | Commander.js | Robust argument parsing, subcommands |
| Styling | chalk | Terminal colors and formatting |
| HTTP Client | Undici/fetch | Native Node.js fetch for API calls |
| File System | fs/promises | Async file ops |
| Process | execa | Better child process management |
| Build | tsup + esbuild | Fast bundling, single executable possible |
| Package Manager | pnpm | Fast, disk-efficient |

---

## Project Structure

```
corethink-tui/
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── .env.example
├── bin/
│   └── corethink.ts              # CLI entry point
├── src/
│   ├── index.ts                  # Main exports
│   ├── app.tsx                   # Root Ink application
│   │
│   ├── config/
│   │   ├── index.ts              # Config loader
│   │   ├── defaults.ts           # Default configuration
│   │   └── schema.ts             # Config validation (zod)
│   │
│   ├── api/
│   │   ├── client.ts             # CoreThink API client
│   │   ├── types.ts              # API request/response types
│   │   ├── streaming.ts          # SSE/streaming handler
│   │   └── models.ts             # Available models enum
│   │
│   ├── agent/
│   │   ├── index.ts              # Agent controller
│   │   ├── message.ts            # Message types and handling
│   │   ├── loop.ts               # Agent execution loop (send→receive→execute→repeat)
│   │   └── conversation.ts       # Conversation state management
│   │
│   ├── tools/
│   │   ├── index.ts              # Tool registry
│   │   ├── types.ts              # Tool interface definitions
│   │   ├── executor.ts           # Tool execution engine
│   │   │
│   │   ├── filesystem/
│   │   │   ├── read.ts           # Read file contents
│   │   │   ├── write.ts          # Write/create files
│   │   │   ├── edit.ts           # Edit existing files
│   │   │   ├── glob.ts           # Pattern-based file search
│   │   │   └── grep.ts           # Content search
│   │   │
│   │   ├── shell/
│   │   │   ├── bash.ts           # Execute shell commands
│   │   │   └── sandbox.ts        # Command sandboxing
│   │   │
│   │   ├── git/
│   │   │   ├── status.ts         # Git status operations
│   │   │   ├── diff.ts           # Git diff operations
│   │   │   └── commit.ts         # Git commit operations
│   │   │
│   │   └── web/
│   │       ├── search.ts         # Web search
│   │       └── fetch.ts          # URL fetching
│   │
│   ├── ui/
│   │   ├── app.tsx               # Main application component
│   │   ├── theme.ts              # Color scheme and styling (dark default)
│   │   │
│   │   ├── components/
│   │   │   ├── Layout.tsx        # Main layout container
│   │   │   ├── Header.tsx        # App header with model info
│   │   │   ├── InputBox.tsx      # User input component
│   │   │   ├── MessageList.tsx   # Conversation display
│   │   │   ├── Message.tsx       # Individual message
│   │   │   ├── ToolCall.tsx      # Tool invocation display
│   │   │   ├── ToolResult.tsx    # Tool result display
│   │   │   ├── Spinner.tsx       # Loading indicator
│   │   │   ├── StatusBar.tsx     # Bottom status bar
│   │   │   ├── ThinkingPanel.tsx # Collapsible reasoning display (Ctrl+T)
│   │   │   ├── Collapsible.tsx   # Collapsible wrapper component
│   │   │   ├── Truncated.tsx     # "Show more" for long outputs
│   │   │   └── ErrorBoundary.tsx # Error handling
│   │   │
│   │   └── hooks/
│   │       ├── useAgent.ts       # Agent state management
│   │       ├── useInput.ts       # Input handling
│   │       ├── useKeyboard.ts    # Keyboard shortcuts
│   │       └── useStreaming.ts   # Streaming state
│   │
│   ├── permissions/
│   │   ├── index.ts              # Permission manager
│   │   ├── prompts.ts            # Permission prompts
│   │   └── rules.ts              # Auto-approve rules
│   │
│   ├── commands/
│   │   ├── index.ts              # Command registry and parser
│   │   ├── types.ts              # Command interface
│   │   ├── model.ts              # /model - switch models
│   │   ├── agent.ts              # /agent - switch agent/persona
│   │   ├── clear.ts              # /clear - clear conversation
│   │   ├── help.ts               # /help - show commands
│   │   ├── config.ts             # /config - show config
│   │   ├── trust.ts              # /trust - toggle trust mode
│   │   ├── rules.ts              # /rules - show active rules
│   │   └── exit.ts               # /exit - exit app
│   │
│   ├── prompts/
│   │   ├── index.ts              # System prompt builder
│   │   ├── core.ts               # Core system prompt (~3000 tokens)
│   │   ├── tools.ts              # Tool description templates
│   │   ├── loader.ts             # Load CORETHINK.md, rules.md, agents
│   │   └── agents.ts             # Agent/persona definitions
│   │
│   └── utils/
│       ├── logger.ts             # Logging utilities
│       ├── markdown.ts           # Markdown rendering
│       ├── syntax.ts             # Syntax highlighting
│       ├── diff.ts               # Diff display utilities
│       └── truncate.ts           # Output truncation
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
└── docs/
    ├── ARCHITECTURE.md
    ├── TOOLS.md
    └── API.md
```

---

## Core Features

### 1. Agent Loop (API-Driven)

The TUI implements a simple agent loop - all reasoning happens in the CoreThink API:

```typescript
// Simplified agent loop
async function agentLoop(userMessage: string) {
  const messages = [...conversation, { role: 'user', content: userMessage }];

  while (true) {
    // 1. Call CoreThink API with messages and tool definitions
    const response = await api.chatCompletion({
      messages,
      tools: toolDefinitions,
      stream: true,
    });

    // 2. Stream response to UI (text + thinking)
    for await (const chunk of response) {
      ui.appendContent(chunk);
    }

    // 3. If response has tool calls, execute them locally
    if (response.toolCalls) {
      for (const toolCall of response.toolCalls) {
        const result = await executeToolLocally(toolCall);
        messages.push({ role: 'tool', content: result });
      }
      continue; // Loop back to API with tool results
    }

    // 4. No more tool calls = done
    break;
  }
}
```

### 2. Tool System

Full coding agent capabilities with the following tools:

| Tool | Description | Parameters |
|------|-------------|------------|
| `read` | Read file contents | `path`, `offset?`, `limit?` |
| `write` | Create/overwrite file | `path`, `content` |
| `edit` | Edit existing file | `path`, `old_string`, `new_string` |
| `glob` | Find files by pattern | `pattern`, `path?` |
| `grep` | Search file contents | `pattern`, `path?`, `options?` |
| `bash` | Execute shell command | `command`, `timeout?`, `cwd?` |
| `git_status` | Get git status | - |
| `git_diff` | Show git diff | `staged?`, `file?` |
| `git_commit` | Create git commit | `message`, `files?`, `amend?`, `signoff?` |
| `web_search` | Search the web | `query` |
| `web_fetch` | Fetch URL content | `url`, `prompt` |

### 3. Permission System

Three modes controlled by CLI flags:

```bash
# Default: Ask for each risky operation
corethink

# Trust mode: Auto-approve all operations
corethink --trust

# Restricted mode: Read-only, no execution
corethink --read-only
```

Permission categories:
- **Auto-approved**: File reads, glob, grep, git status, git diff
- **Requires approval**: File writes, edits, bash commands, git commits, web search/fetch
- **Always blocked**: Destructive commands (rm -rf, etc.)

### 4. UI Components

#### Main Layout (Dark Theme)
```
┌─────────────────────────────────────────────────────────────┐
│ CoreThink v1.0.0 │ Model: llama-4-scout │ [Trust Mode: OFF] │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ▼ Thinking [Ctrl+T to collapse]                           │
│  │ I need to understand the codebase structure first.      │
│  │ Let me search for TypeScript files to get an overview.  │
│  └──────────────────────────────────────────────────────── │
│                                                             │
│  User: Can you help me understand this codebase?           │
│                                                             │
│  Assistant: I'll explore the codebase structure...         │
│                                                             │
│  ┌─ Tool: glob ─────────────────────────────────────────┐  │
│  │ pattern: "**/*.ts"                                    │  │
│  │ ✓ Found 45 files                                      │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  Based on the structure, this is a React application...    │
│  [output truncated - 150 more lines] [Show more]           │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│ > Type your message...                          [Ctrl+C] ✗ │
└─────────────────────────────────────────────────────────────┘
```

#### Keyboard Shortcuts
| Key | Action |
|-----|--------|
| `Enter` | Send message |
| `Ctrl+C` | Cancel current / Exit |
| `Ctrl+L` | Clear screen |
| `↑/↓` | Navigate input history |
| `Tab` | Autocomplete commands |
| `Ctrl+T` | Toggle thinking panel |
| `Esc` | Cancel current generation |

### 5. System Prompt Architecture

Based on [Claude Code](https://github.com/Piebald-AI/claude-code-system-prompts), [OpenCode](https://opencode.ai/docs/agents/), and [Cursor](https://docs.cursor.com/context/rules), CoreThink uses a **layered system prompt** architecture:

#### Prompt Layers (Applied in Order)

```
┌─────────────────────────────────────────────────────────────┐
│ 1. CORE SYSTEM PROMPT (built-in, ~3000 tokens)             │
│    - Agent identity and capabilities                        │
│    - Communication style and tone                           │
│    - Safety guidelines and boundaries                       │
│    - General coding best practices                          │
├─────────────────────────────────────────────────────────────┤
│ 2. TOOL DESCRIPTIONS (per-tool, ~100-500 tokens each)      │
│    - Each tool's purpose and parameters                     │
│    - Usage examples and constraints                         │
│    - Permission requirements                                │
├─────────────────────────────────────────────────────────────┤
│ 3. GLOBAL RULES (~/.corethink/rules.md)                    │
│    - User's personal preferences across all projects        │
│    - Preferred languages, frameworks, patterns              │
│    - Output style (verbose/concise, comments, etc.)         │
├─────────────────────────────────────────────────────────────┤
│ 4. PROJECT RULES (CORETHINK.md in project root)            │
│    - Project-specific conventions and patterns              │
│    - Build commands, test commands                          │
│    - Architecture decisions, file structure                 │
│    - Common pitfalls and warnings                           │
├─────────────────────────────────────────────────────────────┤
│ 5. CLI OVERRIDES (--system-prompt flag)                    │
│    - One-time additions for specific sessions               │
│    - Can append or override previous layers                 │
└─────────────────────────────────────────────────────────────┘
```

#### CORETHINK.md File (Project-Level)

Like Claude Code's `CLAUDE.md`, this file is auto-loaded when starting a session:

```markdown
# Project: MyApp

## Build & Test Commands
- `pnpm dev` - Start development server
- `pnpm test` - Run tests
- `pnpm lint` - Check linting

## Code Style
- Use TypeScript strict mode
- Prefer functional components over class components
- Use Tailwind CSS for styling
- Always add JSDoc comments to exported functions

## Project Structure
- `/src/components` - React components
- `/src/hooks` - Custom React hooks
- `/src/utils` - Utility functions
- `/src/api` - API client and types

## Important Notes
- Never modify files in `/src/generated` - these are auto-generated
- The API uses snake_case, but frontend uses camelCase
- All dates should use day.js, not native Date
```

#### Global Rules (~/.corethink/rules.md)

User-wide preferences:

```markdown
# My Coding Preferences

## General
- Always use TypeScript over JavaScript
- Prefer pnpm over npm or yarn
- Use single quotes for strings
- No semicolons in TypeScript/JavaScript

## Communication
- Be concise, don't over-explain
- Show code first, explain after
- Use bullet points for lists
```

#### Custom Agents/Personas

Define specialized agents in `~/.corethink/agents/` or `.corethink/agents/`:

```yaml
# ~/.corethink/agents/reviewer.yaml
name: Code Reviewer
description: Reviews code for bugs, security issues, and best practices
mode: subagent
model: deepseek/deepseek-r1-0528
temperature: 0.3
prompt: |
  You are a senior code reviewer. Focus on:
  - Security vulnerabilities (OWASP Top 10)
  - Performance issues
  - Code maintainability
  - Test coverage gaps

  Be constructive but thorough. Prioritize issues by severity.
tools:
  - read
  - glob
  - grep
permissions:
  write: deny
  bash: deny
```

#### CLI Flags for Prompts

```bash
# Append custom instructions for this session
corethink --system-prompt "Focus on performance optimization"

# Use a specific system prompt file
corethink --system-prompt-file ./my-prompt.md

# Use a specific agent/persona
corethink --agent reviewer

# Disable project rules (CORETHINK.md)
corethink --no-project-rules

# Disable global rules
corethink --no-global-rules
```

#### System Prompt Components

```typescript
// src/prompts/index.ts
interface SystemPromptConfig {
  core: string;                    // Built-in core prompt
  tools: ToolDescription[];        // Tool descriptions
  globalRules?: string;            // ~/.corethink/rules.md
  projectRules?: string;           // ./CORETHINK.md
  agentPrompt?: string;            // Custom agent prompt
  cliOverride?: string;            // --system-prompt flag
}

function buildSystemPrompt(config: SystemPromptConfig): string {
  return [
    config.core,
    formatToolDescriptions(config.tools),
    config.globalRules && `## Global Rules\n${config.globalRules}`,
    config.projectRules && `## Project Rules\n${config.projectRules}`,
    config.agentPrompt && `## Agent Instructions\n${config.agentPrompt}`,
    config.cliOverride && `## Additional Instructions\n${config.cliOverride}`,
  ].filter(Boolean).join('\n\n');
}
```

### 6. Slash Commands

Built-in commands that start with `/`:

| Command | Description |
|---------|-------------|
| `/model` | Show model selector menu |
| `/model <name>` | Switch to specific model |
| `/agent` | Show agent/persona selector |
| `/agent <name>` | Switch to specific agent |
| `/clear` | Clear conversation history |
| `/help` | Show available commands |
| `/config` | Show current configuration |
| `/trust` | Toggle trust mode on/off |
| `/rules` | Show active system prompt rules |
| `/exit` | Exit the application |

#### Model Selector UI
```
┌─ Select Model ──────────────────────────────────────────────┐
│                                                             │
│  > ● meta-llama/llama-4-scout-17b-16e-instruct (current)   │
│    ○ meta-llama/llama-4-maverick-17b-128e-instruct         │
│    ○ deepseek/deepseek-r1-0528                              │
│    ○ llama-3.1-8b-instant                                   │
│                                                             │
│  [↑/↓] Navigate  [Enter] Select  [Esc] Cancel              │
└─────────────────────────────────────────────────────────────┘
```

---

## API Integration

### Contract to Validate (Production Blocker)
- Exact endpoint paths and request/response schema (including tool call format)
- Streaming transport and event types (SSE vs chunked JSON) and termination sentinel
- Error model (HTTP codes, error payloads) and rate limit headers
- Model capabilities and tool-calling support per model
- Idempotency/retry guidance and request/trace IDs for correlation

### CoreThink API Client

```typescript
// src/api/client.ts
interface CoreThinkConfig {
  baseUrl: string;  // https://api.corethink.ai/v1
  apiKey: string;
  model?: ModelType;
}

type ModelType =
  | 'meta-llama/llama-4-scout-17b-16e-instruct'      // default
  | 'meta-llama/llama-4-maverick-17b-128e-instruct'
  | 'deepseek/deepseek-r1-0528'
  | 'llama-3.1-8b-instant';

interface ChatCompletionRequest {
  model?: ModelType;
  messages: Message[];
  tools?: ToolDefinition[];
  stream?: boolean;
  temperature?: number;
  max_tokens?: number;
}

interface ChatCompletionResponse {
  id: string;
  choices: Choice[];
  usage: Usage;
}
```

### Streaming Support

```typescript
// Handle SSE streaming for real-time responses
async function* streamCompletion(
  request: ChatCompletionRequest
): AsyncGenerator<StreamChunk> {
  const response = await fetch(`${baseUrl}/chat/completion`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ...request, stream: true }),
  });

  // Parse SSE events
  for await (const chunk of parseSSE(response.body)) {
    yield chunk;
  }
}
```

---

## Implementation Phases

### Phase 1: Foundation (Core Infrastructure)
- [ ] Project setup (package.json, tsconfig, tsup build config)
- [ ] Basic CLI entry point with Commander.js
- [ ] Configuration system (env vars + config file)
- [ ] CoreThink API client with streaming support
- [ ] Basic Ink app shell with layout

### Phase 2: Tool System
- [ ] Tool interface and registry
- [ ] Tool executor with error handling
- [ ] File system tools (read, write, edit, glob, grep)
- [ ] Shell execution (bash) with sandboxing
- [ ] Git tools (status, diff, commit)
- [ ] Web tools (search, fetch)

### Phase 3: Agent Loop
- [ ] Message types and conversation state
- [ ] Agent execution loop (call API → stream → execute tools → repeat)
- [ ] Tool call parsing and execution
- [ ] Error handling and recovery
- [ ] Cancellation support (Esc key)

### Phase 4: UI Components
- [ ] Header with model info and status
- [ ] Message list with streaming support
- [ ] Tool call and result display
- [ ] Thinking panel (collapsible, Ctrl+T)
- [ ] Input box with history (↑/↓)
- [ ] Truncated output with "Show more"
- [ ] Status bar
- [ ] Model selector overlay (for /model command)

### Phase 5: System Prompts & Agents
- [ ] Core system prompt (~3000 tokens)
- [ ] Tool description templates for all tools
- [ ] CORETHINK.md loader (project-level rules)
- [ ] Global rules loader (~/.corethink/rules.md)
- [ ] Agent/persona loader (YAML files)
- [ ] System prompt builder (layer composition)
- [ ] CLI flags (--system-prompt, --agent, --no-project-rules)
- [ ] Built-in agents: default, planner, reviewer

### Phase 6: Slash Commands
- [ ] Command parser (detect `/` prefix)
- [ ] Command registry
- [ ] `/model` - model selector with arrow key navigation
- [ ] `/clear` - clear conversation
- [ ] `/help` - show all commands
- [ ] `/config` - display current settings
- [ ] `/trust` - toggle trust mode
- [ ] `/rules` - show active system prompt rules
- [ ] `/agent` - switch agent/persona
- [ ] `/exit` - clean exit

### Phase 7: Styling & Polish
- [ ] Dark theme colors
- [ ] Markdown rendering in responses
- [ ] Syntax highlighting for code blocks
- [ ] Diff display for file edits
- [ ] Spinner/loading states
- [ ] Keyboard shortcuts

### Phase 8: Permission System
- [ ] Permission manager
- [ ] Trust mode flag (--trust)
- [ ] Auto-approve rules for safe operations
- [ ] Permission prompt UI
- [ ] Blocked command handling

### Phase 9: Testing & Packaging
- [ ] Unit tests for tools
- [ ] Integration tests for API client
- [ ] E2E tests for agent loop
- [ ] npm package configuration
- [ ] Global install support (npx corethink)

## Production Readiness Requirements

### Security & Permissions
- Default workspace boundary for filesystem tools; explicit opt-in for home/outside paths
- Command allowlist/denylist with explicit parsing; block shell metacharacters in restricted mode
- Output size, file size, and runtime limits per tool; truncate with user-visible notice
- Environment scrubbing for subprocesses; explicit `cwd`; no inherited secrets by default
- Review/confirm UI for writes and commits with diff previews
- Redaction of secrets in logs and UI (API keys, tokens, env)

### Reliability & Observability
- AbortController support for API calls and tool execution; safe cancellation cleanup
- Retry/backoff on transient network errors; honor rate limits and `Retry-After`
- Streaming parser handles partial chunks, reconnects, and tool-call assembly
- Structured logs with levels, `--debug`, and correlation IDs from API
- Clear, user-facing error messages with recovery guidance

### Compatibility & UX
- Supported platforms and shells documented; TTY detection with non-interactive fallback
- Resize handling and minimum terminal size guards
- Keyboard shortcut map validated across OS/terminal variants
- Explicit handling for non-UTF8 terminals and monospace alignment

### Release & QA
- CI matrix for macOS/Linux/Windows (WSL) and Node versions
- Unit tests for tools and permissions; integration tests with mocked API
- E2E TUI tests via pty/expect-style harness
- `bin` entry, `engines` field, and optional standalone binaries
- Versioning, changelog, and release checklist

---

## Configuration

### Environment Variables
```bash
# .env
CORETHINK_API_KEY=your_api_key_here
CORETHINK_MODEL=meta-llama/llama-4-scout-17b-16e-instruct
CORETHINK_BASE_URL=https://api.corethink.ai/v1
```

### Config File (~/.corethink/config.json)
```json
{
  "model": "meta-llama/llama-4-scout-17b-16e-instruct",
  "theme": "dark",
  "showThinking": true,
  "showPipeline": true,
  "trustMode": false,
  "maxTokens": 4096,
  "temperature": 0.7
}
```

### Config Precedence
1. CLI flags
2. Environment variables
3. Config file
4. Defaults

### Config Locations
- `$XDG_CONFIG_HOME/corethink/config.json` (or `~/.corethink/config.json`)
- Override with `CORETHINK_CONFIG_PATH`

### Secrets Handling
- Prefer API key via environment variables; avoid storing in config files
- If stored, restrict file permissions (0600) and redact in logs

---

## CLI Commands

```bash
# Start interactive session
corethink

# Start with trust mode (auto-approve all operations)
corethink --trust

# Start in read-only mode (no writes/exec)
corethink --read-only

# Use specific model
corethink --model deepseek/deepseek-r1-0528

# Use specific agent/persona
corethink --agent reviewer

# Append custom system prompt
corethink --system-prompt "Focus on security vulnerabilities"

# Use custom system prompt file
corethink --system-prompt-file ./my-rules.md

# Disable project rules (CORETHINK.md)
corethink --no-project-rules

# Disable global rules (~/.corethink/rules.md)
corethink --no-global-rules

# Non-interactive mode (single prompt)
corethink "Explain this codebase"

# Start in specific directory
corethink --cwd /path/to/project

# Show version
corethink --version

# Show help
corethink --help
```

---

## Future Considerations (MCP Support)

The architecture is designed to support MCP (Model Context Protocol) in the future:

```typescript
// Future: src/mcp/
interface MCPServer {
  name: string;
  transport: 'stdio' | 'http';
  command?: string;
  url?: string;
}

interface MCPTool extends Tool {
  server: MCPServer;
  // Tools loaded dynamically from MCP servers
}
```

---

## Dependencies

### Production
```json
{
  "ink": "^5.0.0",
  "ink-text-input": "^6.0.0",
  "ink-spinner": "^5.0.0",
  "react": "^18.3.0",
  "commander": "^12.0.0",
  "chalk": "^5.3.0",
  "zod": "^3.23.0",
  "execa": "^9.0.0",
  "globby": "^14.0.0",
  "marked": "^14.0.0",
  "marked-terminal": "^7.0.0",
  "cli-highlight": "^2.1.11"
}
```

### Development
```json
{
  "typescript": "^5.5.0",
  "tsup": "^8.0.0",
  "@types/react": "^18.3.0",
  "vitest": "^2.0.0"
}
```

---

## Success Metrics

1. **Usability**: Users can start coding assistance within 30 seconds
2. **Reliability**: 99% uptime for tool execution
3. **Performance**: Response streaming starts within 500ms
4. **Clarity**: Pipeline stages clearly show reasoning process
5. **Safety**: No accidental file destruction in default mode

---

## Decisions Made

| Question | Decision |
|----------|----------|
| Language | TypeScript/Node.js with Ink |
| API | CoreThink API (all reasoning server-side) |
| Session persistence | No (fresh each session) |
| Thinking panel | Collapsible (Ctrl+T), starts visible |
| Default theme | Dark |
| Long output handling | Truncate with "Show more" |
| CLI command name | `corethink` |
| Permission model | Trust mode flag (--trust) |
| MCP support | Design for it, implement later |
| Slash commands | Yes (/model, /agent, /clear, /help, /config, /trust, /rules, /exit) |
| System prompts | Layered: Core → Tools → Global Rules → Project Rules → CLI Override |
| Project rules file | `CORETHINK.md` (like Claude's CLAUDE.md) |
| Global rules file | `~/.corethink/rules.md` |
| Custom agents | YAML files in `~/.corethink/agents/` or `.corethink/agents/` |

## Open Questions

- Confirm CoreThink API contract: endpoint path, streaming format, and tool-call schema
- Target platform support: macOS, Linux, Windows native vs WSL2
- Preferred distribution: npm-only vs prebuilt binaries (and supported architectures)
- Default security boundary: allowed filesystem roots and network policy for web tools
- Telemetry/logging policy: local-only logs vs optional opt-in analytics

## Future Enhancements (Post-MVP)

1. **Session persistence** - SQLite or JSON file storage
2. **MCP support** - External tool servers
3. **Custom themes** - User-configurable colors
4. **Project context** - .corethink config files per project
5. **Multi-file editing** - Batch file operations
6. **Image support** - If API supports vision models
7. **Custom slash commands** - User-defined commands via config

---

*This plan will be used as input for Claude Code to implement the CoreThink TUI.*

## Quick Start (After Implementation)

```bash
# Install globally
npm install -g corethink

# Set API key
export CORETHINK_API_KEY=your_key_here

# Run
corethink

# Run with trust mode (auto-approve all operations)
corethink --trust

# Run with specific model
corethink --model deepseek/deepseek-r1-0528
```
