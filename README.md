# Lyze Viewer

An AI-powered document analyzer with a reactive UI that connects to a local [Ollama](https://ollama.com) instance for intelligent document analysis, search, and diagnostics. 100% local, fully private, standalone web app designed to integrate into peronal or business dashboards.

### One-command Quick Start

```bash
# Clone the repo
git clone https://github.com/your-username/lyze-viewer.git
cd lyze-viewer

# Start everything (installs deps, builds shared package, starts both servers)
bash start.sh
```
Leave terminal running..

Then open **http://localhost:5173** in your browser.

## Supported File Types

| Type | Extensions | Notes |
|------|-----------|-------|
| PDF | `.pdf` | Native text extraction + OCR fallback for scanned documents |
| Images | `.png`, `.jpg`, `.jpeg` | Phone photos of manuals, diagrams, whiteboards — OCR via Tesseract.js |
| Text | `.txt` | Plain text documents |
| Word | `.doc`, `.docx` | Microsoft Word documents |

Files are uploaded to project root\Docs\uploads

## Features (MVP)

1. **Chat Analysis** - Full AI analysis of uploaded documents via Ollama
2. **Model Selector** - Choose from available Ollama models
3. **PDF Viewer** - View and navigate uploaded documents
4. **Smart Search** - LLM-powered search with results linked to PDF pages
5. **Scratchpad** - Saveable notes with machine context (model, serial, issue, findings)
6. **Chat Compression** - Toggleable context compression for long conversations
7. **Resizable UI** - Fully customizable three-panel layout
8. **Memory System** - Chat history and context persistence

## Project Structure

```
packages/
├── frontend/          # React 18 + TypeScript SPA
├── backend/           # Express.js API server
└── shared/            # Shared types & constants
```

### Prerequisites

- **Node.js 18+** — [nodejs.org](https://nodejs.org)
- **Ollama** — [ollama.com/download](https://ollama.com/download) (start with `ollama serve`)
- A model pulled in Ollama, e.g. `ollama pull llama3.2`

> pnpm is installed automatically by the start script if not present.

### Quick links

| Server | URL |
|--------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3232 |

### Production build

```bash
bash start.sh --prod
# Frontend served at http://localhost:4173
```

### Manual start (alternative)

```bash
pnpm install
pnpm run dev
```

### Environment Configuration

Copy `.env.example` to `.env.local` and adjust as needed:

```bash
cp .env.example .env.local
```

| Variable | Default | Description |
|----------|---------|-------------|
| `BACKEND_PORT` | `3232` | Backend API port |
| `OLLAMA_HOST` | `http://localhost:11434` | Ollama server URL |
| `DATABASE_PATH` | `./data/lyze-viewer.db` | SQLite database path |

### Drop documents in the Docs folder

Place any supported files in the `Docs/` folder at the project root, then use the **📁 Open Directory** button in the app to browse and load them. The folder browser lets you click through directories — no manual path typing needed.

## Development

```bash
# Type check all packages
pnpm run type-check

# Format code
pnpm run format

# Build all packages
pnpm run build
```

## Architecture

### Frontend

- **React 18** with TypeScript
- **Zustand** for state management
- **React Query** for server state
- **Tailwind CSS** + **Shadcn/ui** for styling
- **react-resizable-panels** for layout
- **react-pdf** for document viewing

### Backend

- **Express.js** with TypeScript
- **Better SQLite3** for document/chat persistence
- **Ollama client** for LLM streaming
- **Server-Sent Events (SSE)** for real-time chat

### Shared

- TypeScript interfaces for type safety
- API endpoint constants
- Validation schemas

## Key Design Decisions

- **Monorepo** for tight integration and shared types
- **SSE streaming** for simplicity (no WebSocket complexity)
- **SQLite for MVP** (migrate to PostgreSQL in production)
- **Ollama defaults to localhost:11434** (persisted to localStorage)
- **Chat compression** prevents context window overflow
- **Search results linked to PDF pages** for diagnostic workflow

## Roadmap

### Phase 2: Core Implementation
[x] Backend: Ollama service, document parsing, SQLite persistence
[x] Frontend: Resizable layout, Zustand stores, API integration

### Phase 3: MVP Completion
[x] Full PDF viewer with page navigation
[x] Chat compression & machine info panel
[x] Search with page linking
[x] Scratchpad with auto-save

### Phase 4: Advanced Features
[ ] Snipping tool (screenshot → scratchpad)
[ ] Multi-format export with images
[ ] Dark mode & keyboard shortcuts
[ ] Electron desktop app packaging
[ ] Storage organization/file history + document selection for analysis

## Credits

Built by **Tyler McKinney** — [effxs.com](https://effxs.com)

## License

MIT
